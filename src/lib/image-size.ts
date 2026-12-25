import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";

/** Intrinsic size of an image under `root`, read at build time; undefined for remote or missing files. */
export function localImageSize(src: string, root = "public") {
  if (!src.startsWith("/") || src.startsWith("//")) return;
  try {
    const [file = ""] = src.split(/[?#]/);
    const { width, height } = imageSize(fs.readFileSync(path.join(process.cwd(), root, decodeURI(file))));
    return width && height ? { width, height } : undefined;
  } catch {
    return;
  }
}
