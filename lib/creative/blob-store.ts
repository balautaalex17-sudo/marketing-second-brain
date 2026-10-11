import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, realpath, lstat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { blobSchema, CreativeError, type BlobRef } from "./contracts";

export const bytesHash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
/** Private persistent volume, shared by app and worker. Never a public web directory. */
export class CreativeBlobStore {
  constructor(private root: string) {
    if (!path.isAbsolute(root))
      throw new CreativeError(
        "STORAGE_UNAVAILABLE",
        "Configure a private persistent creative storage directory.",
      );
  }
  private async directory(tenantId: string, businessId: string) {
    z.uuid().parse(tenantId);
    z.uuid().parse(businessId);
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const root = await realpath(this.root);
    let dir = root;
    for (const part of [tenantId, businessId]) {
      dir = path.join(dir, part);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      if ((await lstat(dir)).isSymbolicLink() || !(await realpath(dir)).startsWith(root + path.sep))
        throw new CreativeError("STORAGE_SCOPE", "Invalid creative storage scope.");
    }
    return dir;
  }
  async put(
    scope: { tenantId: string; businessId: string },
    bytes: Buffer,
    mime: BlobRef["mime"],
  ): Promise<BlobRef> {
    const ref = blobSchema.parse({ hash: bytesHash(bytes), mime, bytes: bytes.length });
    const file = path.join(await this.directory(scope.tenantId, scope.businessId), ref.hash);
    try {
      await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await this.get(scope, ref);
    }
    return ref;
  }
  async get(scope: { tenantId: string; businessId: string }, raw: BlobRef) {
    const ref = blobSchema.parse(raw);
    const file = path.join(await this.directory(scope.tenantId, scope.businessId), ref.hash);
    const stat = await lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== ref.bytes)
      throw new CreativeError("ASSET_CHANGED", "Stored asset size changed.");
    const bytes = await readFile(file);
    if (bytesHash(bytes) !== ref.hash)
      throw new CreativeError("ASSET_CHANGED", "Stored asset content changed.");
    return bytes;
  }
}
export function configuredBlobStore() {
  const root = process.env.CREATIVE_STORAGE_DIRECTORY;
  if (!root)
    throw new CreativeError(
      "STORAGE_UNAVAILABLE",
      "Private persistent asset storage is not configured.",
    );
  return new CreativeBlobStore(root);
}
