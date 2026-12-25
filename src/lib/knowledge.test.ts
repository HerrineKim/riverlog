import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const vault = vi.hoisted(() => ({ files: new Map<string, string>() }));

// Serves the notes in `vault.files` (absolute path → markdown) to knowledge.ts, so the tests read real frontmatter.
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const childrenOf = (dir: string) => {
    const prefix = `${dir}${path.sep}`;
    const names = new Map<string, boolean>();
    for (const file of vault.files.keys()) {
      if (!file.startsWith(prefix)) continue;
      const [name = "", ...rest] = file.slice(prefix.length).split(path.sep);
      names.set(name, names.get(name) === true || rest.length > 0);
    }
    return names;
  };
  const fake = {
    ...actual,
    existsSync: (p: string) => vault.files.has(p) || childrenOf(p).size > 0,
    readdirSync: (dir: string) => [...childrenOf(dir)].map(([name, isDirectory]) => ({ name, isDirectory: () => isDirectory })),
    readFileSync: (p: string) => {
      const text = vault.files.get(p);
      if (text === undefined) throw Object.assign(new Error(`ENOENT: ${p}`), { code: "ENOENT" });
      return text;
    },
  };
  return { ...actual, default: fake };
});

// Each test rebuilds the tree, so a cached read from an earlier test must not be reused.
vi.mock("./vault", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./vault")>()),
  cachedRead: <T>(read: () => T) => read,
}));

const { getNode, parseNoteDates } = await import("./knowledge");

const ROOT = path.join(process.cwd(), "content/knowledge");
const note = (frontmatter: string) => `---\n${frontmatter}\n---\n본문\n`;

beforeEach(() => {
  vault.files.clear();
});

describe("parseNoteDates", () => {
  it("shouldKeepEveryNoteWithBothDates", () => {
    const dates = { "AI-Data.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" } };
    expect(parseNoteDates(dates)).toEqual(dates);
  });

  it("shouldDropEntriesThatAreNotNoteDates", () => {
    expect(
      parseNoteDates({
        "a.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" },
        "b.md": { created: "2026-10-11T22:24:49+09:00" },
        "c.md": { created: 1, updated: 2 },
        "d.md": "2026-10-11",
        "e.md": null,
      }),
    ).toEqual({ "a.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" } });
  });

  it("shouldReadAnythingButAnObjectAsNoDates", () => {
    expect([null, [], "x", 1].map(parseNoteDates)).toEqual([{}, {}, {}, {}]);
  });
});

describe("getNode doc", () => {
  it("shouldReadAnUnquotedFrontmatterDateAsItsCalendarDay", () => {
    vault.files.set(path.join(ROOT, "Backend/Note.md"), note("title: 노트\ndate: 2026-01-02"));

    expect(getNode(["backend", "note"])?.doc?.date).toBe("2026-01-02");
  });

  it("shouldKeepAQuotedFrontmatterDateAsWritten", () => {
    vault.files.set(path.join(ROOT, "Backend/Note.md"), note('title: 노트\ndate: "2026-01-02"'));

    expect(getNode(["backend", "note"])?.doc?.date).toBe("2026-01-02");
  });

  it("shouldLeaveTheDateUndefinedWhenFrontmatterHasNone", () => {
    vault.files.set(path.join(ROOT, "Backend/Note.md"), note("title: 노트"));

    expect(getNode(["backend", "note"])?.doc?.date).toBeUndefined();
  });

  it("shouldHideANoteMarkedPublishFalse", () => {
    vault.files.set(path.join(ROOT, "Backend/Draft.md"), note("title: 초안\npublish: false"));

    expect(getNode(["backend", "draft"])).toBeUndefined();
  });
});

describe("getNode tree", () => {
  it("shouldAttachAFolderIndexNoteToItsFolderWithoutListingItAsAChild", () => {
    vault.files.set(path.join(ROOT, "Backend/Django.md"), note("title: Django 개요"));
    vault.files.set(path.join(ROOT, "Backend/Django/admin.md"), note("title: 관리자"));

    const folder = getNode(["backend", "django"]);

    expect(folder?.doc?.title).toBe("Django 개요");
    expect(folder?.children.map((c) => c.name)).toEqual(["관리자"]);
  });

  it("shouldOmitAFolderWhoseNotesAreAllUnpublished", () => {
    vault.files.set(path.join(ROOT, "Backend/Empty/Draft.md"), note("title: 초안\npublish: false"));

    expect(getNode(["backend", "empty"])).toBeUndefined();
  });

  it("shouldListSubfoldersBeforeNotesWithinAFolder", () => {
    vault.files.set(path.join(ROOT, "Backend/Zeta.md"), note("title: Zeta"));
    vault.files.set(path.join(ROOT, "Backend/Alpha/Inner.md"), note("title: Inner"));

    expect(getNode(["backend"])?.children.map((c) => c.name)).toEqual(["Alpha", "Zeta"]);
  });
});
