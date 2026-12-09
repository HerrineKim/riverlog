import { BOOK_STATUSES, isBookStatus, type BookStatus } from "./book-categories";
import { cachedRead, readSection, resolveAttachment, stringList } from "./vault";

export type { BookStatus } from "./book-categories";
export { BOOK_STATUS_LABEL, CATEGORY_ORDER, bookIsIndexable, compareCategory, isShelfStatus } from "./book-categories";

export type Book = {
  slug: string;
  title: string;
  author: string;
  category: string;
  status: BookStatus;
  rating?: number;
  finished?: string;
  cover?: string;
  pdf?: string; // public URL of a PDF in content/attachments
  tags: string[];
  review: string; // markdown 독후감, may be empty
};

/**
 * Every published card in content/books, whatever its status.
 * Want-to-read stays in this folder so detail URLs, wikilinks, and the admin editor keep working.
 * /books and /books/want filter by status.
 */
export const getAllBooks = cachedRead((): Book[] => {
  const collator = new Intl.Collator("ko", { numeric: true });
  return readSection("books")
    .map(({ file, slug, data, content }): Book => {
      const status: BookStatus = isBookStatus(data.status) ? data.status : "want";
      const rating = Number(data.rating);
      return {
        slug,
        title: String(data.title ?? file),
        author: String(data.author ?? ""),
        category: String(data.category ?? "기타"),
        status,
        rating: rating >= 1 && rating <= 5 ? Math.round(rating) : undefined,
        finished: data.finished ? String(data.finished) : undefined,
        cover: typeof data.cover === "string" && data.cover.startsWith("https://") ? data.cover : undefined,
        pdf: typeof data.pdf === "string" ? resolveAttachment(data.pdf) : undefined, // "[[file.pdf]]" or "file.pdf"
        tags: stringList(data.tags),
        review: content.trim(),
      };
    })
    .sort(
      (a, b) =>
        BOOK_STATUSES.indexOf(a.status) - BOOK_STATUSES.indexOf(b.status) ||
        (b.finished ?? "").localeCompare(a.finished ?? "") ||
        collator.compare(a.title, b.title),
    );
});

export function getBook(slug: string): Book | undefined {
  return getAllBooks().find((b) => b.slug === decodeURIComponent(slug));
}
