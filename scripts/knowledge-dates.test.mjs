import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onTestFinished, test } from "vitest";

const script = fileURLToPath(new URL("./knowledge-dates.mjs", import.meta.url));

test("refuses to replace committed dates when a successful fetch leaves history shallow", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "knowledge-dates-shallow-"));
  onTestFinished(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  fs.mkdirSync(path.join(source, "content/knowledge"), { recursive: true });
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  git(source, "init", "-q");
  fs.writeFileSync(path.join(source, "content/knowledge/note.md"), "note");
  fs.writeFileSync(path.join(source, "content/.knowledge-dates.json"), '{"note.md":{"created":"original","updated":"original"}}\n');
  git(source, "add", ".");
  git(source, "-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", "initial");
  fs.writeFileSync(path.join(source, "other"), "another commit");
  git(source, "add", ".");
  git(source, "-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", "second");
  const cwd = path.join(root, "shallow");
  git(root, "clone", "-q", "--depth=1", `file://${source}`, cwd);
  git(cwd, "remote", "remove", "origin");
  const index = path.join(cwd, "content/.knowledge-dates.json");
  const before = fs.readFileSync(index, "utf8");
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  const gitPath = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ncase "$*" in *fetch*) exit 0;; esac\nexec "${gitPath}" "$@"\n`, { mode: 0o755 });
  assert.throws(() => execFileSync(process.execPath, [script], {
    cwd, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: "pipe",
  }));
  assert.equal(git(cwd, "rev-parse", "--is-shallow-repository").toString().trim(), "true");
  assert.equal(fs.readFileSync(index, "utf8"), before);
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ncase "$*" in *https://github.com/HerrineKim/riverlog.git*) exec "${gitPath}" fetch --unshallow "file://${source}";; *fetch*) exit 0;; esac\nexec "${gitPath}" "$@"\n`, { mode: 0o755 });
  execFileSync(process.execPath, [script], {
    cwd, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: "pipe",
  });
  assert.equal(git(cwd, "rev-parse", "--is-shallow-repository").toString().trim(), "false");
  const firstDate = git(source, "-c", "log.date=iso-strict", "log", "--format=%aI", "--reverse", "--", "content/knowledge/note.md").toString().trim();
  assert.equal(new Date(JSON.parse(fs.readFileSync(index, "utf8"))["note.md"].created).toISOString(), new Date(firstDate).toISOString());
  const completeIndex = fs.readFileSync(index, "utf8");
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ncase "$*" in *log*) exit 0;; esac\nexec "${gitPath}" "$@"\n`, { mode: 0o755 });
  assert.throws(() => execFileSync(process.execPath, [script], {
    cwd, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: "pipe",
  }));
  assert.equal(fs.readFileSync(index, "utf8"), completeIndex);
});

test("uses the resulting commit date after squash and omits uncommitted changes", () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "knowledge-dates-squash-"));
  onTestFinished(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  const commit = (message, date) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", message], {
    cwd, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }, stdio: "pipe",
  });
  fs.mkdirSync(path.join(cwd, "content/knowledge"), { recursive: true });
  const note = path.join(cwd, "content/knowledge/note.md");
  fs.writeFileSync(note, "first");
  git("init", "-q");
  git("add", ".");
  commit("first", "2026-01-01T00:00:00Z");
  fs.writeFileSync(note, "second");
  git("add", ".");
  commit("second", "2026-01-02T00:00:00Z");
  git("reset", "--soft", "HEAD^");
  commit("squashed", "2026-01-03T00:00:00Z");
  const run = () => {
    execFileSync(process.execPath, [script], { cwd });
    return JSON.parse(fs.readFileSync(path.join(cwd, "content/.knowledge-dates.json"), "utf8"));
  };
  assert.deepEqual(run(), { "note.md": { created: "2026-01-01T09:00:00+09:00", updated: "2026-01-03T09:00:00+09:00" } });
  fs.writeFileSync(note, "uncommitted");
  assert.deepEqual(run(), {});
});

test("does not assign filesystem dates to an uncommitted Hangul note", () => {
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

  execFileSync(process.execPath, [script], { cwd });
  const dates = JSON.parse(fs.readFileSync(path.join(cwd, "content/.knowledge-dates.json"), "utf8"));
  assert.deepEqual(dates, {});
});
