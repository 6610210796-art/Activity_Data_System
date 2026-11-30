import { getStore } from "@netlify/blobs";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const STORE_NAME = "activity-system-uploads";
const UPLOAD_PREFIX = "storage/uploads/";
const STORED_UPLOAD_PATH =
  /^storage\/uploads\/(?:site\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

function resolveUploadPath(storedPath: string): {
  key: string;
  absolutePath: string;
} {
  if (!STORED_UPLOAD_PATH.test(storedPath)) {
    throw new Error("Invalid stored upload path");
  }

  const key = storedPath.slice(UPLOAD_PREFIX.length);
  const uploadDirectory = path.resolve(process.cwd(), "storage", "uploads");
  const absolutePath = path.resolve(uploadDirectory, ...key.split("/"));
  if (!absolutePath.startsWith(`${uploadDirectory}${path.sep}`)) {
    throw new Error("Stored upload path escaped its directory");
  }

  return { key, absolutePath };
}

function usesNetlifyBlobs(): boolean {
  return process.env.NETLIFY === "true";
}

function uploadStore() {
  return getStore(STORE_NAME);
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null &&
    "code" in error && error.code === "ENOENT";
}

export async function writeUpload(
  storedPath: string,
  bytes: Uint8Array,
): Promise<void> {
  const { key, absolutePath } = resolveUploadPath(storedPath);
  if (usesNetlifyBlobs()) {
    const data = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(data).set(bytes);
    const result = await uploadStore().set(key, data, { onlyIfNew: true });
    if (!result.modified) {
      throw new Error("Upload already exists in Netlify Blobs");
    }
    return;
  }

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, bytes, { flag: "wx" });
}

export async function readUpload(storedPath: string): Promise<Uint8Array | null> {
  const { key, absolutePath } = resolveUploadPath(storedPath);
  if (usesNetlifyBlobs()) {
    const store = uploadStore();
    const metadata = await store.getMetadata(key, { consistency: "strong" });
    if (!metadata) return null;
    return new Uint8Array(
      await store.get(key, { type: "arrayBuffer", consistency: "strong" }),
    );
  }

  try {
    return new Uint8Array(await readFile(absolutePath));
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}

export async function hasUpload(storedPath: string): Promise<boolean> {
  const { key, absolutePath } = resolveUploadPath(storedPath);
  if (usesNetlifyBlobs()) {
    return (await uploadStore().getMetadata(key, { consistency: "strong" })) !== null;
  }

  try {
    await access(absolutePath);
    return true;
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}

export async function deleteUpload(storedPath: string): Promise<boolean> {
  const { key, absolutePath } = resolveUploadPath(storedPath);
  if (usesNetlifyBlobs()) {
    const store = uploadStore();
    const metadata = await store.getMetadata(key, { consistency: "strong" });
    if (!metadata) return false;
    await store.delete(key);
    return true;
  }

  try {
    await unlink(absolutePath);
    return true;
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}
