import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GitHubError, readFile } from "./github";

const respond = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

beforeEach(() => {
  vi.stubEnv("GITHUB_TOKEN", "test-token");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("readFile", () => {
  it("shouldDecodeTheFileAndKeepItsSha", async () => {
    // The contents API wraps base64 at 60 characters
    const content = Buffer.from("---\ntitle: \"리팩터링\"\n---\n", "utf8").toString("base64").replace(/(.{60})/g, "$1\n");
    respond(200, { type: "file", encoding: "base64", content, sha: "abc" });
    await expect(readFile("content/books/x.md")).resolves.toEqual({ text: '---\ntitle: "리팩터링"\n---\n', sha: "abc" });
  });

  it("shouldReturnUndefinedForAMissingFile", async () => {
    respond(404, { message: "Not Found" });
    await expect(readFile("content/books/x.md")).resolves.toBeUndefined();
  });

  it("shouldRejectAReplyThatIsNotABase64File", async () => {
    for (const body of [[{ type: "file", name: "x.md" }], { type: "file", encoding: "none", content: "", sha: "abc" }, { encoding: "base64", content: "eA==" }]) {
      respond(200, body);
      const error = await readFile("content/books/x.md").catch((e: unknown) => e);
      expect(error).toBeInstanceOf(GitHubError);
      expect(error).toMatchObject({ status: 502 });
    }
  });
});
