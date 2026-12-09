import { isBookStatus } from "@/lib/book-categories";
import { isRecord } from "@/lib/guards";

/** The editor's fields as the form holds them: every value is a string, "" when unset. */
export type BookForm = {
  title: string;
  author: string;
  category: string;
  status: string;
  rating: string;
  finished: string;
  cover: string;
  review: string;
};

/** GET /api/admin/books/[slug]: the file's frontmatter and review, and the sha the next save must build on. */
export type StoredBook = Record<string, unknown> & { sha: string };

export function isStoredBook(data: unknown): data is StoredBook {
  return isRecord(data) && typeof data.sha === "string" && data.sha !== "";
}

/** POST /api/admin/books: the slug the new book was saved under. */
export function isCreatedBook(data: unknown): data is { slug: string } {
  return isRecord(data) && typeof data.slug === "string" && data.slug !== "";
}

const text = (value: unknown) => (value === undefined || value === null ? "" : String(value));

/** The form for a book as GET /api/admin/books/[slug] returns it: frontmatter fields plus the review. */
export function bookFormOf(book: Record<string, unknown>): BookForm {
  return {
    title: text(book.title),
    author: text(book.author),
    category: text(book.category) || "기타",
    status: isBookStatus(book.status) ? book.status : "want",
    rating: text(book.rating),
    finished: text(book.finished),
    cover: text(book.cover),
    review: text(book.review),
  };
}
