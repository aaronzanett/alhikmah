import { api } from "@/lib/api";

/**
 * Downscales an image in the browser (longest side ≤ maxSide, JPEG unless it is a PNG with transparency) and
 * returns it as a data URL.
 */
export function imageToDataUrl(file: Blob, maxSide = 1600, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("invalid image"));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const png = file.type === "image/png";
        resolve(canvas.toDataURL(png ? "image/png" : "image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Stores an image on the server (`files` table) and returns its link, e.g. "/api/files/2b1f…". */
export async function uploadImage(file: Blob, maxSide = 1600): Promise<string> {
  const dataUrl = await imageToDataUrl(file, maxSide);
  return uploadDataUrl(dataUrl);
}

export async function uploadDataUrl(dataUrl: string): Promise<string> {
  const r = await api<{ url: string }>("/files", { body: { dataUrl } });
  return r.url;
}
