import fs from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";
import { imageSize } from "image-size";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as Schema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import type { Element, ElementContent, Parents, Root as HastRoot } from "hast";
import { unified } from "unified";
import { SKIP, visit } from "unist-util-visit";
import { numberRepeatedLabels } from "./scroll-regions";
import { remarkObsidian } from "./wikilinks";

/** [[target|alias]] in plain-text contexts (TOC, excerpts); group 1 is the target, group 2 the alias. */
const WIKILINK_TEXT = /\[\[([^\]|\n]+?)(?:\\?\|([^\]\n]+))?\]\]/g;

/** Visible text of a [[wikilink]]: its alias, else the note name without folders or heading. */
const wikilinkLabel = (_: string, target: string, alias?: string) => {
  const [note = ""] = target.split("#");
  return alias ?? note.split("/").pop()!;
};

export type TocItem = { id: string; text: string; depth: 2 | 3 };

// GitHub's schema, minus the `user-content-` id prefix (rehype-slug adds heading ids afterwards anyway),
// plus free `class` on every element: per-element rules override "*", so it is added to each list
const sanitizeSchema: Schema = {
  ...defaultSchema,
  clobberPrefix: "",
  attributes: Object.fromEntries(
    Object.entries({ "*": [], ...defaultSchema.attributes }).map(([tag, attrs]) => [
      tag,
      [...attrs.filter((a) => (Array.isArray(a) ? a[0] : a) !== "className"), "className"],
    ]),
  ),
};

/** A paragraph holding only an image becomes <figure> with its alt text as the caption. */
function rehypeFigures() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "p") return;
      const kids = node.children.filter((c) => !(c.type === "text" && !c.value.trim()));
      const [img] = kids;
      if (kids.length !== 1 || img?.type !== "element" || img.tagName !== "img") return;
      const alt = String(img.properties.alt ?? "").trim();
      node.tagName = "figure";
      node.children = alt ? [img, { type: "element", tagName: "figcaption", properties: {}, children: [{ type: "text", value: alt }] }] : [img];
    });
  };
}

/** Intrinsic size of an image under public/, read at build time; undefined for remote or missing files. */
function localImageSize(src: string) {
  if (!src.startsWith("/") || src.startsWith("//")) return;
  try {
    const [file = ""] = src.split(/[?#]/);
    const { width, height } = imageSize(fs.readFileSync(path.join(process.cwd(), "public", decodeURI(file))));
    return width && height ? { width, height } : undefined;
  } catch {
    return;
  }
}

/**
 * Note images load as they scroll into view; some posts carry dozens of full-size photos.
 * Local images also get width/height, so the page doesn't jump as each one arrives.
 */
function rehypeLazyImages() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "img") return;
      node.properties.loading = "lazy";
      node.properties.decoding = "async";
      if (node.properties.width || node.properties.height) return;
      const size = localImageSize(String(node.properties.src ?? ""));
      if (size) Object.assign(node.properties, size);
    });
  };
}

// Rough rendered width in em: CJK and emoji take a full em, everything else about half
function emWidth(text: string) {
  let w = 0;
  for (const ch of text) w += /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]|\p{Extended_Pictographic}/u.test(ch) ? 1 : 0.55;
  return w;
}

function textOf(node: ElementContent): string {
  if (node.type === "text") return node.value;
  return node.type === "element" ? node.children.map(textOf).join("") : "";
}

/**
 * Gives each table column a content-based minimum width (`--col-min` on its header cell) so narrow screens
 * scroll the table instead of squeezing cells into a few characters per line. Aims for at most ~3 lines per
 * cell, never narrower than the longest word, and caps at 15em; the CSS applies it only on small screens.
 */
function rehypeTableWidths() {
  return (tree: HastRoot) => {
    visit(tree, "element", (table: Element) => {
      if (table.tagName !== "table") return;
      const widths: number[] = [];
      let header: Element | undefined;
      visit(table, "element", (row: Element) => {
        if (row.tagName !== "tr") return;
        const cells = row.children.filter((c): c is Element => c.type === "element" && (c.tagName === "th" || c.tagName === "td"));
        if (!header && cells.some((c) => c.tagName === "th")) header = row;
        cells.forEach((cell, i) => {
          const text = textOf(cell).trim();
          const longestWord = Math.max(0, ...text.split(/\s+/).map(emWidth));
          widths[i] = Math.max(widths[i] ?? 0, Math.min(Math.max(longestWord, emWidth(text) / 3), 15));
        });
      });
      const ths = header?.children.filter((c): c is Element => c.type === "element") ?? [];
      // +1.2em for the cell's horizontal padding (border-box)
      ths.forEach((th, i) => (th.properties.style = `--col-min:${(Math.max(widths[i] ?? 0, 3) + 1.2).toFixed(1)}em`));
    });
  };
}

const tableLabel = (headers: string, n?: number) => [n ? `표 ${n}` : "표", headers].filter(Boolean).join(": ");

/**
 * Wraps each table in a div that scrolls sideways, so the scrolling box is not the table and the table keeps its role.
 * `data-scroll-label` names the box after the header cells for when it overflows, numbering tables whose headers
 * match (see scroll-regions.ts).
 */
function rehypeTableScroll() {
  return (tree: HastRoot) => {
    const tables: { node: Element; parent: Parents; index: number }[] = [];
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "table" || !parent || index === undefined) return;
      tables.push({ node, parent, index });
      return SKIP;
    });
    const labels = numberRepeatedLabels(
      tables.map(({ node }) => {
        const headers: string[] = [];
        visit(node, "element", (cell: Element) => {
          if (cell.tagName === "th") headers.push(textOf(cell).trim());
        });
        return headers.filter(Boolean).join(", ");
      }),
      tableLabel,
    );
    tables.forEach(({ node, parent, index }, i) => {
      parent.children[index] = { type: "element", tagName: "div", properties: { className: ["table-scroll"], dataScrollLabel: labels[i] }, children: [node] };
    });
  };
}

const PLAIN_LANGUAGES = new Set(["plaintext", "text", "txt"]);

/**
 * Names every code block after its language for when it overflows, numbering blocks that share one (see scroll-regions.ts).
 * Runs after rehype-pretty-code sets `data-language`.
 */
function rehypeCodeScrollLabels() {
  return (tree: HastRoot) => {
    const blocks: Element[] = [];
    visit(tree, "element", (node: Element) => {
      if (node.tagName === "pre") blocks.push(node);
    });
    const labels = numberRepeatedLabels(
      blocks.map((node) => {
        const classes = node.properties.className;
        const mermaid = Array.isArray(classes) && classes.includes("mermaid-source");
        // Shiki keys its properties by attribute name, not hast's camelCase
        const language = mermaid ? "mermaid" : String(node.properties["data-language"] ?? "");
        return !language || PLAIN_LANGUAGES.has(language) ? "코드" : `${language} 코드`;
      }),
    );
    blocks.forEach((node, i) => (node.properties.dataScrollLabel = labels[i]));
  };
}

/**
 * ```mermaid blocks become a figure holding the source; MermaidDiagrams draws the SVG in the browser.
 * Without JS the source stays readable as a plain code block. Runs before rehype-pretty-code would highlight it.
 */
function rehypeMermaid() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      const code = node.tagName === "pre" ? node.children.find((c): c is Element => c.type === "element" && c.tagName === "code") : undefined;
      const classes = code?.properties.className;
      if (!code || !Array.isArray(classes) || !classes.includes("language-mermaid")) return;
      node.tagName = "figure";
      node.properties = { className: ["mermaid-diagram"] };
      node.children = [{ type: "element", tagName: "pre", properties: { className: ["mermaid-source"] }, children: [{ type: "text", value: textOf(code).trim() }] }];
    });
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  // CommonMark drops **bold** when a Korean particle follows punctuation inside the markers (e.g. **「A」**는)
  .use(remarkCjkFriendly)
  .use(remarkObsidian)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  // Notes come from imported TIL/Notion pages; raw HTML keeps its markup but loses scripts, handlers and js: URLs
  .use(rehypeSanitize, sanitizeSchema)
  .use(rehypeLazyImages)
  // After sanitize, which would strip the style attribute it adds
  .use(rehypeTableWidths)
  .use(rehypeTableScroll)
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, { behavior: "wrap" })
  .use(rehypeMermaid)
  .use(rehypePrettyCode, {
    // github-light's comment/string/orange tokens fall below 4.5:1; the high-contrast variant passes
    theme: { dark: "github-dark-dimmed", light: "github-light-high-contrast" },
    keepBackground: false,
    defaultLang: { block: "plaintext" },
  })
  .use(rehypeCodeScrollLabels)
  .use(rehypeStringify);

// Same pipeline plus captions; runs after sanitize, so the figure markup is our own
const figureProcessor = processor().use(rehypeFigures);

export async function renderMarkdown(markdown: string, { figures = false }: { figures?: boolean } = {}): Promise<string> {
  return String(await (figures ? figureProcessor : processor).process(markdown));
}

/**
 * Splits off the blockquote(s) a note opens with (source and context lines), unquoted,
 * so the page can tuck them away. `lead` is empty when the body doesn't start with a quote.
 */
export function splitLeadingQuote(markdown: string): { lead: string; rest: string } {
  const m = markdown.match(/^\s*((?:>.*(?:\n|$))+(?:\n*>.*(?:\n|$))*)/);
  if (!m) return { lead: "", rest: markdown };
  const [quoted, inner = ""] = m;
  const lead = inner.replace(/^> ?/gm, "").trim();
  return { lead, rest: markdown.slice(quoted.length) };
}

/** h2/h3 headings with the same ids rehype-slug generates. */
export function extractToc(markdown: string): TocItem[] {
  const slugger = new GithubSlugger();
  const toc: TocItem[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const [, hashes = "", heading = ""] = m;
    const text = stripInline(heading);
    const id = slugger.slug(text);
    const depth = hashes.length;
    if (depth === 2 || depth === 3) toc.push({ id, text, depth });
  }
  return toc;
}

function stripInline(s: string) {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(WIKILINK_TEXT, wikilinkLabel)
    .replace(/[`*_~]/g, "")
    .trim();
}

export function excerptOf(markdown: string, length = 140): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/!\[\[[^\]]*\]\]/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(WIKILINK_TEXT, wikilinkLabel)
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.|\|)\s?/gm, "")
    .replace(/[`*_~|]/g, "")
    .replace(/-{3,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}
