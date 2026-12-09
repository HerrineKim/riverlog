import { isBookStatus } from "@/lib/book-categories";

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
