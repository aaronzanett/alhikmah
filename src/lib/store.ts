import { useSyncExternalStore } from "react";
import { api, ApiError } from "@/lib/api";
import { getCollectionRule, idKeyOf, type CollectionRule } from "@/lib/collections";
import { toast } from "@/hooks/use-toast";

/**
 * Module data store, backed by the API (`/api/collections/:key`) and PostgreSQL.
 *
 * Pages keep the same simple contract as before — `useStore(store)` to read, `store.set(...)` to change —
 * and the store takes care of the server:
 *  - it loads the collection the first time something reads it (only the rows the user may see);
 *  - every `set` updates the screen at once, then sends just the changed records;
 *  - if the server refuses a change, the user is told and the data is reloaded from the server;
 *  - what is on screen is re-read quietly every minute and when the tab comes back into view, so changes made by
 *    other people (a payment arriving, a teacher entering grades) show up without reloading the page.
 *
 * Keys without an entry in `src/lib/collections.ts` stay in memory only.
 */
export interface Store<T> {
  key: string;
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  /** Reloads from the server (or returns to the default when there is no server rule). */
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
  /** Where the data stands: "loading" until the server answered, "error" if it could not be reached. */
  getStatus: () => Status;
  /** Starting data bundled with the app; used for public placeholders and `npm run db:seed:data`. */
  initial: T;
}

export type Status = "idle" | "loading" | "ready" | "denied" | "error";
interface Internal {
  status: () => Status;
  unload: () => void;
  emit: () => void;
  hasListeners: () => boolean;
  load: () => void;
  refresh: () => void;
}

const registry = new Map<string, Store<unknown>>();
const internals = new Map<string, Internal>();
/** Listeners for the overall load state (any store loading or failed). */
const healthListeners = new Set<() => void>();
let healthVersion = 0;
const emitHealth = () => {
  healthVersion++;
  healthListeners.forEach((l) => l());
};

/** No network in unit tests or when modules are loaded outside a browser (e.g. the seed script). */
const REMOTE = typeof window !== "undefined" && import.meta.env.MODE !== "test";

type Json = Record<string, unknown>;

/** Loads wait until the app knows who is signed in, so nothing is fetched twice on start-up. */
let authReady = false;
/** Visitors without an account can only read public collections: don't ask the server for the rest. */
let signedIn = false;

function diffList(rule: CollectionRule, prev: Json[], next: Json[]) {
  const idKey = idKeyOf(rule);
  const idOf = (r: Json) => String(r[idKey] ?? "");
  const before = new Map(prev.map((r) => [idOf(r), JSON.stringify(r)]));
  const upsert = next.filter((r) => before.get(idOf(r)) !== JSON.stringify(r));
  const nextIds = new Set(next.map(idOf));
  const remove = rule.appendOnly ? [] : [...before.keys()].filter((id) => !nextIds.has(id));
  const prevOrder = prev.map(idOf).filter((id) => nextIds.has(id));
  const nextOrder = next.map(idOf).filter((id) => before.has(id));
  const reordered = prevOrder.join("\u0000") !== nextOrder.join("\u0000");
  return { upsert, remove, order: reordered ? next.map(idOf) : undefined };
}

export function createStore<T>(key: string, initial: T, options: { normalize?: (value: T) => T } = {}): Store<T> {
  const rule = getCollectionRule(key);
  const remote = REMOTE && !!rule;
  const isList = Array.isArray(initial);
  // Private lists start empty so bundled demo rows never flash before real data; public content and settings
  // start from their defaults.
  const placeholder = (): T => (remote && isList && rule!.read !== "public" ? ([] as unknown as T) : initial);

  let state: T = placeholder();
  let status: Status = remote ? "idle" : "ready";
  let generation = 0;
  let queue: Promise<unknown> = Promise.resolve();
  /** Saves not yet answered, and a counter bumped on every local change: a quiet refresh never overwrites them. */
  let pendingSaves = 0;
  let localVersion = 0;
  const listeners = new Set<() => void>();
  const emit = () => {
    listeners.forEach((l) => l());
    emitHealth();
  };

  const load = () => {
    if (!remote || status === "loading" || !authReady) return;
    if (!signedIn && rule!.read !== "public") {
      status = "denied";
      return;
    }
    status = "loading";
    emitHealth();
    const gen = ++generation;
    api<{ items?: T; doc?: T | null }>(`/collections/${encodeURIComponent(key)}`)
      .then((r) => {
        if (gen !== generation) return;
        const loaded = rule!.kind === "doc" ? ({ ...(initial as object), ...((r.doc ?? {}) as object) } as T) : ((r.items ?? []) as T);
        // Fill in fields that rows saved by an older version of the app lack.
        state = options.normalize ? options.normalize(loaded) : loaded;
        status = "ready";
        emit();
      })
      .catch((e: unknown) => {
        if (gen !== generation) return;
        status = e instanceof ApiError && (e.status === 401 || e.status === 403) ? "denied" : "error";
        emit();
      });
  };

  /** Quiet re-read: only for loaded data, never while a change is being saved, and only replaces what differs. */
  const refresh = () => {
    if (!remote || status !== "ready" || pendingSaves > 0 || docTimer !== undefined) return;
    const gen = generation;
    const startedAt = localVersion;
    api<{ items?: T; doc?: T | null }>(`/collections/${encodeURIComponent(key)}`)
      .then((r) => {
        if (gen !== generation || startedAt !== localVersion || pendingSaves > 0 || status !== "ready") return;
        const loaded = rule!.kind === "doc" ? ({ ...(initial as object), ...((r.doc ?? {}) as object) } as T) : ((r.items ?? []) as T);
        const next = options.normalize ? options.normalize(loaded) : loaded;
        if (JSON.stringify(next) === JSON.stringify(state)) return;
        state = next;
        emit();
      })
      .catch(() => {
        // A failed quiet refresh changes nothing; the next one or a page action will try again.
      });
  };

  let docTimer: ReturnType<typeof setTimeout> | undefined;
  const save = (prev: T, next: T) => {
    if (!remote) return;
    if (rule!.kind === "doc") {
      // Settings are often edited keystroke by keystroke: send only the latest version after a short pause.
      clearTimeout(docTimer);
      docTimer = setTimeout(() => {
        docTimer = undefined;
        enqueue(() => api(`/collections/${encodeURIComponent(key)}/doc`, { method: "PUT", body: { doc: state } }));
      }, 400);
      return;
    }
    enqueue(() => {
      const d = diffList(rule!, prev as Json[], next as Json[]);
      if (!d.upsert.length && !d.remove.length && !(d.order && status === "ready")) return Promise.resolve();
      return api(`/collections/${encodeURIComponent(key)}/sync`, {
              body: { upsert: d.upsert, delete: d.remove, order: status === "ready" ? d.order : undefined },
            });
    });
  };

  const enqueue = (request: () => Promise<unknown>) => {
    // Send one change at a time, in order.
    pendingSaves++;
    queue = queue
      .then(request)
      .finally(() => {
        pendingSaves--;
      })
      .then(() => {
        // Accounts and branches get server-side ids/fields (and passwords must not linger): re-read them.
        if (rule!.table) {
          status = "idle";
          load();
        }
      })
      .catch((e: unknown) => {
      toast({
        variant: "destructive",
        title: "Perubahan tidak tersimpan",
        description: e instanceof Error ? e.message : "Terjadi kesalahan saat menyimpan.",
      });
      status = "idle";
      load();
    });
  };

  const store: Store<T> = {
    key,
    initial,
    get: () => {
      if (status === "idle") queueMicrotask(load);
      return state;
    },
    set: (next) => {
      const prev = state;
      state = typeof next === "function" ? (next as (p: T) => T)(state) : next;
      localVersion++;
      emit();
      save(prev, state);
    },
    getStatus: () => status,
    reset: () => {
      if (remote) {
        status = "idle";
        load();
      } else {
        state = initial;
        emit();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      if (status === "idle") load();
      return () => listeners.delete(listener);
    },
  };

  registry.set(key, store as Store<unknown>);
  internals.set(key, {
    status: () => status,
    unload: () => {
      generation++;
      state = placeholder();
      status = remote ? "idle" : "ready";
    },
    emit,
    hasListeners: () => listeners.size > 0,
    load,
    refresh,
  });
  return store;
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** The load state of one store, e.g. to tell "not loaded yet" from "doesn't exist". */
export function useStoreStatus<T>(store: Store<T>): Status {
  return useSyncExternalStore(store.subscribe, store.getStatus, store.getStatus);
}

/** Overall state of the data on screen: whether something is still loading, and which modules failed to load. */
export function dataHealth() {
  const loading: string[] = [];
  const failed: string[] = [];
  internals.forEach((i, key) => {
    if (!i.hasListeners()) return;
    const st = i.status();
    if (st === "loading" || st === "idle") loading.push(key);
    else if (st === "error") failed.push(key);
  });
  return { loading, failed };
}

const subscribeHealth = (l: () => void) => {
  healthListeners.add(l);
  return () => healthListeners.delete(l);
};
let healthCache = { version: -1, value: { loading: [] as string[], failed: [] as string[] } };
const healthSnapshot = () => {
  if (healthCache.version !== healthVersion) healthCache = { version: healthVersion, value: dataHealth() };
  return healthCache.value;
};

export function useDataHealth() {
  return useSyncExternalStore(subscribeHealth, healthSnapshot, healthSnapshot);
}

/** Tries again to load every store that failed (e.g. after the connection came back). */
export function retryFailedStores() {
  internals.forEach((i) => {
    if (i.status() === "error") {
      i.unload();
      if (i.hasListeners()) i.load();
      i.emit();
    }
  });
}

/**
 * Call when the signed-in user changes: drops everything loaded for the previous user and
 * reloads what is on screen with the new user's access. `isSignedIn` is omitted when only the data changed.
 */
export function reloadAllStores(isSignedIn?: boolean) {
  authReady = true;
  if (isSignedIn !== undefined) signedIn = isSignedIn;
  internals.forEach((i) => {
    i.unload();
    if (i.hasListeners()) i.load();
    i.emit();
  });
}

/** Quietly re-reads every store that is on screen (see `refresh` in createStore). */
export function refreshVisibleStores() {
  if (!authReady) return;
  internals.forEach((i) => {
    if (i.hasListeners()) i.refresh();
  });
}

const REFRESH_EVERY_MS = 60_000;
const MIN_GAP_MS = 15_000;
if (REMOTE) {
  let last = 0;
  const maybeRefresh = () => {
    if (document.visibilityState !== "visible" || Date.now() - last < MIN_GAP_MS) return;
    last = Date.now();
    refreshVisibleStores();
  };
  document.addEventListener("visibilitychange", maybeRefresh);
  window.addEventListener("focus", maybeRefresh);
  window.addEventListener("online", () => {
    retryFailedStores();
    maybeRefresh();
  });
  setInterval(maybeRefresh, REFRESH_EVERY_MS);
}

/** The bundled starting data of every store (used by `npm run db:seed:data`). Backups are made on the server (server/backup.ts). */
export function defaultSnapshot(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  registry.forEach((s, key) => {
    out[key] = s.initial;
  });
  return out;
}

let idCounter = 0;
/** Short unique id for new records. */
export function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}`.toUpperCase();
}
