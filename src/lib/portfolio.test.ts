import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import { describe, expect, it } from "vitest";
import { getAllWorks } from "./portfolio";

describe("portfolio covers", () => {
  it("shouldCarryTheRealSizeOfEachCoverFile", () => {
    const covers = getAllWorks().flatMap((w) => (w.cover ? [w.cover] : []));
    expect(covers.length).toBeGreaterThan(0);
    for (const { src, width, height } of covers) {
      const file = imageSize(fs.readFileSync(path.join(process.cwd(), "content", decodeURI(src))));
      expect({ src, width, height }).toEqual({ src, width: file.width, height: file.height });
    }
  });
});
