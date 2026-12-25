import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";

/** Intrinsic size of an image under `root`, read at build time; undefined for remote, missing or unreadable files. */
export function localImageSize(src: string, root: "public" | "content" = "public") {
  if (!src.startsWith("/") || src.startsWith("//")) return;
  try {
    const [file = ""] = src.split(/[?#]/);
    // Each folder is spelled out: a variable here makes the bundler trace the whole project into every server function
    const dir = root === "content" ? path.join(process.cwd(), "content") : path.join(process.cwd(), "public");
    const { width, height } = imageSize(fs.readFileSync(path.join(dir, decodeURIComponent(file))));
    return width && height ? { width, height } : undefined;
  } catch {
    return;
  }
}
