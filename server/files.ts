import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { requireAuth, type AuthEnv } from "./auth";
import type { Db } from "./db/client";
import { files } from "./db/schema";

/**
 * /api/files
 *   POST /        staff: upload one image (≤ 5 MB) or PDF/DOCX template (≤ 10 MB) as a data URL → { url: "/api/files/<id>" }
 *   GET  /:id     anyone: the file (public content such as news photos uses these links; ids are unguessable uuids)
 *
 * Files are stored in the `files` table so they are part of the database (and of backups), while records hold
 * only a short link instead of the whole file.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const IMAGES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const DATA_URL = /^data:([a-z]+\/[a-z0-9+.-]+)?(?:;[^,;]*)*;base64,([A-Za-z0-9+/=\s]+)$/i;
const FAMILY = new Set(["guardian", "student"]);

export class FileError extends Error {
  constructor(message: string, public status: 400 | 413 | 415 = 400) {
    super(message);
  }
}

/** Decodes and checks an uploaded data URL. The type is taken from the file's own bytes, not the label. */
export function parseDataUrl(dataUrl: string): { mime: string; bytes: Buffer } {
  const m = DATA_URL.exec(dataUrl.trim());
  if (!m) throw new FileError("Format file tidak dikenali.");
  const bytes = Buffer.from(m[2].replace(/\s/g, ""), "base64");
  const mime = sniff(bytes, (m[1] ?? "").toLowerCase());
  if (!mime) throw new FileError("Hanya gambar (JPG, PNG, WebP, GIF) atau template PDF/DOCX yang dapat diunggah.", 415);
  const max = IMAGES.has(mime) ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (bytes.length > max) throw new FileError(`File terlalu besar (maks. ${max / 1024 / 1024} MB).`, 413);
  return { mime, bytes };
}

function sniff(b: Buffer, declared: string): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (b.length > 6 && b.toString("ascii", 0, 3) === "GIF") return "image/gif";
  if (b.length > 5 && b.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  // DOCX is a ZIP archive; accept a ZIP only when it was declared as a Word document.
  if (b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return declared === DOCX_MIME ? DOCX_MIME : null;
  return null;
}

type Conn = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

export async function storeFile(db: Conn, dataUrl: string, userId: string | null) {
  const { mime, bytes } = parseDataUrl(dataUrl);
  const [row] = await db.insert(files).values({ mime, size: bytes.length, bytes, createdBy: userId }).returning({ id: files.id });
  return `/api/files/${row.id}`;
}

export function fileRoutes() {
  const app = new Hono<AuthEnv>();

  app.post("/", requireAuth, async (c) => {
    if (FAMILY.has(c.var.user.role)) return c.json({ error: "Anda tidak dapat mengunggah file." }, 403);
    const parsed = z.object({ dataUrl: z.string().min(20) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Kirim file sebagai data URL." }, 400);
    try {
      return c.json({ url: await storeFile(c.var.db, parsed.data.dataUrl, c.var.user.id) }, 201);
    } catch (e) {
      if (e instanceof FileError) return c.json({ error: e.message }, e.status);
      throw e;
    }
  });

  app.get("/:id", async (c) => {
    const id = c.req.param("id");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return c.json({ error: "Tidak ditemukan." }, 404);
    const [row] = await c.var.db.select().from(files).where(eq(files.id, id)).limit(1);
    if (!row) return c.json({ error: "Tidak ditemukan." }, 404);
    const headers: Record<string, string> = {
      "Content-Type": row.mime,
      "Content-Length": String(row.size),
      // The id never points to different bytes, so browsers may keep it for a year.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    };
    if (row.mime === "application/pdf") headers["Content-Disposition"] = "inline";
    if (row.mime === DOCX_MIME) headers["Content-Disposition"] = "attachment";
    return c.body(new Uint8Array(row.bytes), 200, headers);
  });

  return app;
}
