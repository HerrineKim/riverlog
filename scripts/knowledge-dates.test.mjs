import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onTestFinished, test } from "vitest";

const script = fileURLToPath(new URL("./knowledge-dates.mjs", import.meta.url));
const canonical = "https://github.com/HerrineKim/riverlog.git";
const date1 = "2026-01-01T09:00:00+09:00";
const date2 = "2026-01-02T09:00:00+09:00";

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "knowledge-dates-"));
  onTestFinished(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  fs.mkdirSync(path.join(source, "content/knowledge"), { recursive: true });
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: "pipe" }).toString().trim();
  const commit = (cwd, message, date = "2026-01-02T00:00:00Z") => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", message], {
    cwd, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }, stdio: "pipe",
  });
  git(source, "init", "-q");
  fs.writeFileSync(path.join(source, "content/knowledge/note.md"), "first\n");
  fs.writeFileSync(path.join(source, "content/.knowledge-dates.json"), '{"original":true}\n');
  git(source, "add", ".");
  commit(source, "first", "2026-01-01T00:00:00Z");
  fs.writeFileSync(path.join(source, "content/knowledge/note.md"), "second\n");
  git(source, "add", ".");
  commit(source, "second");
  const run = (cwd, env = {}) => {
    const result = spawnSync(process.execPath, [script], { cwd, env: { ...process.env, ...env }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(fs.readFileSync(path.join(cwd, "content/.knowledge-dates.json"), "utf8"));
  };
  const rewrite = (target) => ({ GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.file://${target}.insteadOf`, GIT_CONFIG_VALUE_0: canonical });
  const clone = (branch) => {
    const cwd = path.join(root, "shallow");
    git(root, "clone", "-q", "--depth=1", ...(branch ? ["--branch", branch] : []), `file://${source}`, cwd);
    git(cwd, "remote", "remove", "origin");
    return cwd;
  };
  return { root, source, git, commit, run, rewrite, clone };
}

const expected = { "note.md": { created: date1, updated: date2 } };

test("rejects a real successful remote-less fetch if canonical fetch fails", () => {
  const { root, git, run, rewrite, clone } = fixture();
  const cwd = clone();
  const index = path.join(cwd, "content/.knowledge-dates.json");
  const before = fs.readFileSync(index, "utf8");
  assert.equal(git(cwd, "fetch", "--unshallow"), "");
  assert.equal(git(cwd, "rev-parse", "--is-shallow-repository"), "true");
  assert.throws(() => run(cwd, rewrite(path.join(root, "missing"))));
  assert.equal(fs.readFileSync(index, "utf8"), before);
});

test("fetches canonical history after a remote-less fetch leaves it shallow", () => {
  const { source, git, run, rewrite, clone } = fixture();
  const cwd = clone();
  assert.deepEqual(run(cwd, rewrite(source)), expected);
  assert.equal(git(cwd, "rev-parse", "--is-shallow-repository"), "false");
});

test("fetches the shallow HEAD when it is not on the canonical default branch", () => {
  const { source, git, commit, run, rewrite, clone } = fixture();
  git(source, "checkout", "-qb", "long-branch");
  for (let i = 0; i < 12; i++) {
    fs.writeFileSync(path.join(source, "other"), String(i));
    git(source, "add", "other");
    commit(source, `branch ${i}`);
  }
  git(source, "checkout", "-q", "-");
  const cwd = clone("long-branch");
  const head = git(cwd, "rev-parse", "HEAD");
  const trace = path.join(source, "trace");
  assert.deepEqual(run(cwd, { ...rewrite(source), GIT_TRACE: trace }), expected);
  assert.match(fs.readFileSync(trace, "utf8"), new RegExp(`fetch --unshallow --quiet ${canonical.replaceAll(".", "\\.")} ${head}`));
  assert.equal(git(cwd, "rev-parse", "--is-shallow-repository"), "false");
});

test("rejects missing note history without replacing the date file", () => {
  const { root, source, run } = fixture();
  const index = path.join(source, "content/.knowledge-dates.json");
  const before = fs.readFileSync(index, "utf8");
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  const gitPath = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ncase "$*" in *log*) exit 0;; esac\nexec "${gitPath}" "$@"\n`, { mode: 0o755 });
  assert.throws(() => run(source, { PATH: `${bin}:${process.env.PATH}` }));
  assert.equal(fs.readFileSync(index, "utf8"), before);
});

test("keeps committed dates when an existing note is modified", () => {
  const { source, run } = fixture();
  fs.appendFileSync(path.join(source, "content/knowledge/note.md"), "uncommitted\n");
  assert.deepEqual(run(source), expected);
});

test("omits untracked and staged new notes without using filesystem dates", () => {
  const { source, git, run } = fixture();
  const dir = path.join(source, "content/knowledge");
  fs.writeFileSync(path.join(dir, "한글 노트.md".normalize("NFD")), "new");
  fs.writeFileSync(path.join(dir, "staged.md"), "new");
  git(source, "add", path.join("content/knowledge", "staged.md"));
  assert.deepEqual(run(source), expected);
});

test("retains committed dates for a staged rename", () => {
  const { source, git, run } = fixture();
  git(source, "mv", "content/knowledge/note.md", "content/knowledge/renamed.md");
  assert.deepEqual(run(source), { "renamed.md": expected["note.md"] });
});

test("omits an unstaged rename without inventing dates", () => {
  const { source, run } = fixture();
  fs.renameSync(path.join(source, "content/knowledge/note.md"), path.join(source, "content/knowledge/renamed.md"));
  assert.deepEqual(run(source), {});
});

test("retains a staged rename when its old path is recreated untracked", () => {
  const { source, git, run } = fixture();
  git(source, "mv", "content/knowledge/note.md", "content/knowledge/moved.md");
  fs.writeFileSync(path.join(source, "content/knowledge/note.md"), "new note\n");
  assert.deepEqual(run(source), { "moved.md": expected["note.md"] });
});

test("omits intent-to-add notes", () => {
  const { source, git, run } = fixture();
  fs.writeFileSync(path.join(source, "content/knowledge/new.md"), "new note\n");
  git(source, "add", "-N", "content/knowledge/new.md");
  assert.deepEqual(run(source), expected);
});

test("reads committed note paths containing double quotes", () => {
  const { source, git, commit, run } = fixture();
  git(source, "mv", "content/knowledge/note.md", 'content/knowledge/quoted "note".md');
  commit(source, "rename");
  assert.deepEqual(run(source), { 'quoted "note".md': expected["note.md"] });
});

test("omits ignored draft notes", () => {
  const { source, run } = fixture();
  fs.writeFileSync(path.join(source, ".git/info/exclude"), "content/knowledge/draft.md\n");
  fs.writeFileSync(path.join(source, "content/knowledge/draft.md"), "draft\n");
  assert.deepEqual(run(source), expected);
});

test("uses the resulting commit date after squash", () => {
  const { source, git, commit, run } = fixture();
  git(source, "reset", "--soft", "HEAD^");
  commit(source, "squashed", "2026-01-03T00:00:00Z");
  assert.deepEqual(run(source), { "note.md": { created: date1, updated: "2026-01-03T09:00:00+09:00" } });
});
