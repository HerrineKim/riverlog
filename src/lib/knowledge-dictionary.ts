import { isRecord, isStringArray } from "./guards";
import type { LiteNode } from "@/components/knowledge/types";

export type FlatNote = { node: LiteNode; trail: string[] };
export type DateKey = "created" | "updated";

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const BASE: Record<string, string> = { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" };

export function initialOf(title: string): string {
  const ch = title.trim().replace(/^[^\p{L}\p{N}]+/u, "")[0] ?? "#";
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const c = CHO[Math.floor((code - 0xac00) / 588)] ?? "#";
    return BASE[c] ?? c;
  }
  if (/[a-z]/i.test(ch)) return ch.toUpperCase();
  return "#";
}

export function flattenNotes(root: LiteNode): FlatNote[] {
  const out: FlatNote[] = [];
  const walk = (n: LiteNode, trail: string[]) => {
    if (n.isDoc && n.depth > 0) out.push({ node: n, trail });
    n.children.forEach((c) => walk(c, n.depth > 0 ? [...trail, n.name] : trail));
  };
  walk(root, []);
  return out;
}

const byName = (x: FlatNote, y: FlatNote) => x.node.name.localeCompare(y.node.name, "ko", { numeric: true });
const initialRank = (k: string) => (CHO.includes(k) ? 0 : /[A-Z]/.test(k) ? 1 : 2);

export function groupByInitial(notes: FlatNote[]): (readonly [string, FlatNote[]])[] {
  const groups = new Map<string, FlatNote[]>();
  for (const f of notes) {
    const k = initialOf(f.node.name);
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => initialRank(a) - initialRank(b) || a.localeCompare(b, "ko"))
    .map(([k, v]) => [k, v.sort(byName)] as const);
}

export function sortByDate(notes: FlatNote[], key: DateKey, newestFirst: boolean): FlatNote[] {
  const at = (f: FlatNote) => f.node[key] ?? "";
  return [...notes].sort((x, y) => {
    // Undated notes go last either way
    if (!at(x) !== !at(y)) return at(x) ? -1 : 1;
    const c = at(x).localeCompare(at(y));
    return (newestFirst ? -c : c) || byName(x, y);
  });
}

export const DICTIONARY_URL = "/knowledge/dictionary.json";

export function countMatchingNotes(node: LiteNode, matches: Set<string> | null): number {
  if (!matches) return node.docCount;
  const self = node.isDoc && node.depth > 0 && matches.has(node.id) ? 1 : 0;
  return node.children.reduce((sum, child) => sum + countMatchingNotes(child, matches), self);
}

export function withDetails(root: LiteNode, data: unknown): LiteNode {
  if (!isRecord(data)) throw new Error("Invalid dictionary");
  function attach(node: LiteNode): LiteNode {
    const children = node.children.map(attach);
    if (!node.isDoc || !node.depth) return { ...node, children };
    const detail = dataById[node.id];
    if (!isRecord(detail) || typeof detail.excerpt !== "string" || !isStringArray(detail.tags)) {
      return { ...node, children };
    }
    return { ...node, children, excerpt: detail.excerpt, tags: detail.tags };
  }
  const dataById = data;
  return attach(root);
}
