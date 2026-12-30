import fs from "node:fs/promises";
import path from "node:path";
import type { HostId, StoredSnapshot } from "./contract";

export type ReadHostResult =
  | { status: "ok"; record: StoredSnapshot }
  | { status: "missing" }
  | { status: "error"; message: string };

export interface OpsStore {
  readHost(host: HostId): Promise<ReadHostResult>;
  writeHost(host: HostId, record: StoredSnapshot): Promise<void>;
}

const BLOB_PATHS: Record<HostId, string> = {
  macbook: "ops/macbook.json",
  "mac-mini": "ops/mac-mini.json",
};

function logStoreError(op: "read" | "write", host: HostId, err: unknown): void {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  const errorKind =
    typeof code === "string" && code.length > 0
      ? code
      : err instanceof Error
        ? err.name
        : "UnknownError";
  console.error(`[ops-store] ${op} failed host=${host} error=${errorKind}`);
}

export function createMemoryOpsStore(
  initial?: Partial<Record<HostId, StoredSnapshot>>,
): OpsStore {
  const map = new Map<HostId, StoredSnapshot>();
  if (initial?.macbook) map.set("macbook", initial.macbook);
  if (initial?.["mac-mini"]) map.set("mac-mini", initial["mac-mini"]);

  return {
    async readHost(host) {
      const found = map.get(host);
      return found ? { status: "ok", record: found } : { status: "missing" };
    },
    async writeHost(host, record) {
      map.set(host, record);
    },
  };
}

export function createFileOpsStore(dir: string): OpsStore {
  return {
    async readHost(host) {
      const filePath = path.join(dir, `${host}.json`);
      try {
        const raw = await fs.readFile(filePath, "utf8");
        const parsed = JSON.parse(raw) as StoredSnapshot;
        return { status: "ok", record: parsed };
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
          return { status: "missing" };
        }
        logStoreError("read", host, err);
        return { status: "error", message: "Failed to read local ops store" };
      }
    },
    async writeHost(host, record) {
      try {
        await fs.mkdir(dir, { recursive: true });
        const filePath = path.join(dir, `${host}.json`);
        await fs.writeFile(filePath, JSON.stringify(record), "utf8");
      } catch (err) {
        logStoreError("write", host, err);
        throw err;
      }
    },
  };
}

export function createVercelBlobOpsStore(): OpsStore {
  return {
    async readHost(host) {
      try {
        const { get } = await import("@vercel/blob");
        const res = await get(BLOB_PATHS[host], { access: "private", useCache: false });
        if (!res || !res.stream) {
          return { status: "missing" };
        }
        const text = await new Response(res.stream).text();
        const parsed = JSON.parse(text) as StoredSnapshot;
        return { status: "ok", record: parsed };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("BlobNotFoundError") || msg.includes("not found")) {
          return { status: "missing" };
        }
        logStoreError("read", host, err);
        return { status: "error", message: "Failed to read Vercel Blob ops store" };
      }
    },
    async writeHost(host, record) {
      try {
        const { put } = await import("@vercel/blob");
        await put(BLOB_PATHS[host], JSON.stringify(record), {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: "application/json",
        });
      } catch (err) {
        logStoreError("write", host, err);
        throw err;
      }
    },
  };
}

export function createErrorOpsStore(message: string): OpsStore {
  return {
    async readHost() {
      return { status: "error", message };
    },
    async writeHost() {
      throw new Error(message);
    },
  };
}

export function getOpsStore(): OpsStore {
  const localDir = process.env.OPS_LOCAL_STORE_DIR;
  if (localDir) {
    return createFileOpsStore(localDir);
  }
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return createVercelBlobOpsStore();
  }
  return createErrorOpsStore("Ops storage is not configured");
}
