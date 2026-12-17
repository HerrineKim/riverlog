import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { onTestFinished, test, vi } from "vitest";

test("a new Hangul note keeps its disk spelling for stat and its NFC key in the index", async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "knowledge-dates-"));
  onTestFinished(() => fs.rmSync(cwd, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q"], { cwd });
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "--allow-empty", "-qm", "init"], { cwd });
  const dir = path.join(cwd, "content/knowledge");
  fs.mkdirSync(dir, { recursive: true });
  const name = "한글 노트.md";
  const file = path.join(dir, name.normalize("NFD"));
  fs.writeFileSync(file, "test");
  const modified = new Date("2026-01-01T16:00:00Z");
  fs.utimesSync(file, modified, modified);

  const statted = [];
  const realStatSync = fs.statSync;
  vi.spyOn(fs, "statSync").mockImplementation((p, ...rest) => {
    statted.push(String(p));
    return realStatSync(p, ...rest);
  });
  const cwdBefore = process.cwd();
  onTestFinished(() => {
    process.chdir(cwdBefore);
    vi.restoreAllMocks();
  });
  process.chdir(cwd);
  const script = new URL(`./knowledge-dates.mjs?run=${Date.now()}`, import.meta.url).href;
  await import(/* @vite-ignore */ script);

  const dates = JSON.parse(fs.readFileSync(path.join(cwd, "content/.knowledge-dates.json"), "utf8"));
  const time = "2026-01-02T01:00:00+09:00";
  assert.deepEqual(dates, { [name]: { created: time, updated: time } });
  assert.deepEqual(
    statted.filter((p) => p.endsWith(".md")),
    [path.posix.join("content/knowledge", name.normalize("NFD"))],
  );
});
