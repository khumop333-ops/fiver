import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { uploads } from "@/lib/db/schema";
import { uid } from "@/lib/utils";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([...IMAGE_TYPES, "application/pdf"]);

export type UploadKind = "ID_DOC" | "PROFILE_PHOTO" | "PROOF_PHOTO";

export function uploadDirectory(): string {
  return path.join(process.cwd(), "data", "private-uploads");
}

export async function saveUpload(args: {
  file: File;
  ownerId: string;
  kind: UploadKind;
  gigId?: string | null;
}): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  const { file, ownerId, kind, gigId } = args;
  if (!file || file.size <= 0) return { ok: false, reason: "Choose a file to upload." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "Files must be smaller than 5 MB." };
  const allowed = kind === "ID_DOC" ? DOCUMENT_TYPES : IMAGE_TYPES;
  if (!allowed.has(file.type)) {
    return { ok: false, reason: kind === "ID_DOC" ? "Use a JPG, PNG, WebP, or PDF." : "Use a JPG, PNG, or WebP image." };
  }
  const id = uid("file");
  const extension = file.type === "application/pdf"
    ? ".pdf"
    : file.type === "image/png"
      ? ".png"
      : file.type === "image/webp"
        ? ".webp"
        : ".jpg";
  const storageName = `${id}${extension}`;
  const directory = uploadDirectory();
  fs.mkdirSync(directory, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(directory, storageName), buffer, { flag: "wx" });
  try {
    db.insert(uploads)
      .values({
        id,
        ownerId,
        gigId: gigId || null,
        kind,
        mimeType: file.type,
        sizeBytes: file.size,
        storageName,
      })
      .run();
  } catch (error) {
    fs.rmSync(path.join(directory, storageName), { force: true });
    throw error;
  }
  return { ok: true, url: `/api/files/${id}` };
}

export function readUpload(storageName: string): { buffer: Buffer; mimeType: string } | null {
  // storageName is generated server-side; this guard prevents path traversal.
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|pdf)$/.test(storageName)) return null;
  const filePath = path.join(uploadDirectory(), storageName);
  if (!fs.existsSync(filePath)) return null;
  const upload = db.select().from(uploads).where(eq(uploads.storageName, storageName)).get();
  if (!upload) return null;
  return { buffer: fs.readFileSync(filePath), mimeType: upload.mimeType };
}

/** Validate that a private upload URL belongs to the expected owner and kind. */
export function isUploadOwned(
  url: string,
  ownerId: string,
  kind: UploadKind,
  gigId?: string,
): boolean {
  const match = /^\/api\/files\/([a-zA-Z0-9_-]+)$/.exec(url);
  if (!match) return false;
  const upload = db.select().from(uploads).where(eq(uploads.id, match[1])).get();
  return Boolean(
    upload &&
      upload.ownerId === ownerId &&
      upload.kind === kind &&
      (!gigId || upload.gigId === gigId),
  );
}
