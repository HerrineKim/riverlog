// Records when each knowledge note was first added and last changed, from git history, in content/.knowledge-dates.json.
// Deploy builds require complete git history to generate dates.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "content/knowledge";
const OUT = "content/.knowledge-dates.json";
const env = { ...process.env, TZ: "Asia/Seoul" };
const git = (...args) => execFileSync("git", ["-c", "core.quotepath=off", ...args], { encoding: "utf8", env, maxBuffer: 64 << 20 });

function hasFullHistory() {
  const complete = () => git("rev-parse", "--is-shallow-repository").trim() === "false";
  try {
    if (complete()) return true;
    try { git("fetch", "--unshallow", "--quiet"); } catch { /* Try the canonical repository below. */ }
    if (complete()) return true;
    const head = git("rev-parse", "HEAD").trim();
    git("fetch", "--unshallow", "--quiet", "https://github.com/HerrineKim/riverlog.git", head);
    return complete();
  } catch {
    return false;
  }
}

function current(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.posix.join(dir, e.name);
    if (e.isDirectory()) current(full, out);
    else if (e.name.endsWith(".md")) out.push(full);
  }
  return out;
}

if (!hasFullHistory()) {
  console.error(`knowledge-dates: no full git history; refusing to overwrite ${OUT}`);
  process.exit(1);
}

// Git keys use NFC, but a filesystem may require the exact spelling returned by readdir.
const diskPaths = new Map(current().map((file) => [file.normalize("NFC"), file]));
const files = [...diskPaths.keys()];
const dates = Object.fromEntries(files.map((f) => [f, {}]));
const alias = new Map(files.map((f) => [f, f])); // path at some point in history → path today

const changes = git("status", "--porcelain=v1", "-z", "-uall", "--", ROOT).split("\0");
for (let i = 0; i < changes.length; i++) {
  const entry = changes[i];
  if (!entry) continue;
  const status = entry.slice(0, 2);
  const file = entry.slice(3).normalize("NFC");
  if (status.includes("R")) {
    const original = changes[++i].normalize("NFC");
    if (alias.has(file)) {
      alias.delete(file);
      alias.set(original, file);
    }
  } else if (status.includes("C")) {
    i++;
    delete dates[file];
    alias.delete(file);
  } else if (status === "??" || status[0] === "A") {
    delete dates[file];
    alias.delete(file);
  }
}

// Newest commit first. A rename carries the note's identity back to its old path; a pure move is not an edit.
const log = git("log", "-M", "--name-status", "--date=iso-strict-local", "--format=%x00%ad", "--", ROOT);
for (const chunk of log.split("\0").slice(1)) {
  const [when, ...lines] = chunk.trim().split("\n");
  for (const line of lines) {
    const [status, a, b] = line.split("\t").map((s) => s?.normalize("NFC"));
    const now = status.startsWith("R") ? b : a;
    const id = alias.get(now);
    if (!id) continue;
    const d = dates[id];
    if (status === "D") {
      alias.delete(now); // an older file at this path is a different note
      continue;
    }
    if (status !== "R100") d.updated ??= when;
    if (status === "A") d.created = when;
    if (status.startsWith("R")) {
      alias.delete(now);
      alias.set(a, id);
    } else if (status === "A") alias.delete(now);
  }
}

const out = {};
for (const f of files.sort()) {
  const d = dates[f];
  if (!d) continue;
  if (!d.created || !d.updated) {
    console.error(`knowledge-dates: incomplete history for ${f}; refusing to overwrite ${OUT}`);
    process.exit(1);
  }
  out[path.posix.relative(ROOT, f)] = { created: d.created, updated: d.updated };
}
const json = `${JSON.stringify(out, null, 1)}\n`;
if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== json) fs.writeFileSync(OUT, json);
console.log(`knowledge-dates: ${Object.keys(out).length} notes`);
