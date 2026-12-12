import type { Context } from "hono";
import { getConnInfo } from "@hono/node-server/conninfo";
import { env } from "./env";

/**
 * The caller's IP address for rate limits. By default the TCP peer address, which a client cannot fake. Behind a
 * reverse proxy (nginx, Cloudflare) set TRUST_PROXY=true: the last X-Forwarded-For hop, the one the proxy itself
 * appended, is used. Earlier hops are written by the client and are never trusted.
 */
export function clientIp(c: Context): string {
  if (env.TRUST_PROXY) {
    const hops = (c.req.header("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  try {
    return getConnInfo(c).remote.address ?? "local";
  } catch {
    return "local"; // app.request() in tests has no socket
  }
}

/** Sliding-window counter per key, in memory. Old keys are swept so the map cannot grow without bound. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private lastSweep = Date.now();
  constructor(private readonly max: number, private readonly windowMs: number) {}

  /** Records one hit; false when the key is over its limit (the hit is not recorded then). */
  hit(key: string): boolean {
    const now = Date.now();
    this.sweep(now);
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) return false;
    list.push(now);
    this.hits.set(key, list);
    return true;
  }

  /** True when the key is already at its limit, without recording a hit. */
  blocked(key: string): boolean {
    const now = Date.now();
    return (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs).length >= this.max;
  }

  reset(key: string) {
    this.hits.delete(key);
  }

  private sweep(now: number) {
    if (now - this.lastSweep < this.windowMs && this.hits.size < 10_000) return;
    this.lastSweep = now;
    for (const [k, list] of this.hits) if (!list.some((t) => now - t < this.windowMs)) this.hits.delete(k);
  }
}
