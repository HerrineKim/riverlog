import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { imageSize } from "image-size";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAllWorks } from "./portfolio";

describe("portfolio covers", () => {
  it("shouldCarryTheRealSizeOfEachCoverFile", () => {
    const covers = getAllWorks().flatMap((w) => (w.cover ? [w.cover] : []));
    expect(covers.length).toBeGreaterThan(0);
    for (const { src, width, height } of covers) {
      const file = imageSize(fs.readFileSync(path.join(process.cwd(), "content", decodeURIComponent(src))));
      expect({ src, width, height }).toEqual({ src, width: file.width, height: file.height });
    }
  });
});

describe("portfolio cover files", () => {
  const PNG_3X2 = Buffer.from("89504e470d0a1a0a0000000d49484452000000030000000208060000009d74661a", "hex");
  const vaults: string[] = [];

  /** Reads the works of a vault holding one portfolio note and, unless `bytes` is missing, its cover file. */
  async function worksWithCover(cover: string, bytes?: Buffer) {
    const vault = fs.mkdtempSync(path.join(os.tmpdir(), "riverlog-vault-"));
    vaults.push(vault);
    fs.mkdirSync(path.join(vault, "content/portfolio"), { recursive: true });
    fs.mkdirSync(path.join(vault, "content/attachments"));
    fs.writeFileSync(path.join(vault, "content/portfolio/acme.md"), `---\ncompany: Acme\ncover: "${cover}"\n---\n`);
    if (bytes) fs.writeFileSync(path.join(vault, "content/attachments", cover), bytes);
    vi.spyOn(process, "cwd").mockReturnValue(vault);
    vi.resetModules();
    return (await import("./portfolio")).getAllWorks();
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    vaults.splice(0).forEach((vault) => fs.rmSync(vault, { recursive: true }));
  });

  it.each(["a&b.png", "a#b?.png", "100%.png", "커버 1.png"])("shouldReadTheSizeOfACoverNamed %s", async (name) => {
    const [work] = await worksWithCover(name, PNG_3X2);
    expect(work?.cover).toEqual({ src: `/attachments/${encodeURIComponent(name)}`, width: 3, height: 2 });
  });

  it.each([
    ["broken.png", PNG_3X2.subarray(0, 8)],
    ["sizeless.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
  ])("shouldFailNamingTheNoteAndFileWhenTheSizeOf %s CannotBeRead", async (name, bytes) => {
    await expect(worksWithCover(name, bytes)).rejects.toThrow(new RegExp(`portfolio/acme\\.md.*${name}`));
  });

  it("shouldLeaveOutACoverWhoseFileIsMissing", async () => {
    const [work] = await worksWithCover("missing.png");
    expect(work?.company).toBe("Acme");
    expect(work?.cover).toBeUndefined();
  });
});
