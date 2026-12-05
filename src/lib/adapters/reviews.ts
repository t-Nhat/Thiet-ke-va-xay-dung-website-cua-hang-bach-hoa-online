import { getDbExecutor } from "@/lib/db/client";
import { ensureSchema } from "@/lib/db/schema";
import type {
  CreateReviewInput,
  ProductReview,
  ReviewAdapter,
} from "@/types/review";

export class ReviewValidationError extends Error {
  readonly statusCode = 400;
  readonly code = "REVIEW_VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "ReviewValidationError";
    Object.setPrototypeOf(this, ReviewValidationError.prototype);
  }
}

export class ReviewProductNotFoundError extends Error {
  readonly statusCode = 404;
  readonly code = "PRODUCT_NOT_FOUND";

  constructor(productId: string) {
    super(`Không tìm thấy sản phẩm "${productId}" để đánh giá.`);
    this.name = "ReviewProductNotFoundError";
    Object.setPrototypeOf(this, ReviewProductNotFoundError.prototype);
  }
}

interface ReviewRow {
  id: string;
  product_id: string;
  author_name: string;
  author_id: string | null;
  rating: number | string;
  comment: string;
  created_at: Date | string;
}

function mapReviewRow(row: ReviewRow): ProductReview {
  const createdAt =
    row.created_at instanceof Date
      ? row.created_at.toISOString()
      : new Date(row.created_at).toISOString();

  return {
    id: row.id,
    productId: row.product_id,
    authorName: row.author_name,
    authorId: row.author_id,
    rating: Number(row.rating),
    comment: row.comment,
    createdAt,
  };
}

function validateReviewInput(input: CreateReviewInput): {
  authorName: string;
  rating: number;
  comment: string;
  authorId: string | null;
} {
  const authorName =
    typeof input.authorName === "string" ? input.authorName.trim() : "";
  if (authorName.length < 1 || authorName.length > 100) {
    throw new ReviewValidationError(
      "Tên người đánh giá phải có độ dài từ 1 đến 100 ký tự."
    );
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ReviewValidationError(
      "Số sao đánh giá phải là số nguyên từ 1 đến 5."
    );
  }

  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (comment.length < 1 || comment.length > 2000) {
    throw new ReviewValidationError(
      "Nội dung đánh giá phải có độ dài từ 1 đến 2000 ký tự."
    );
  }

  const authorId =
    typeof input.authorId === "string" && input.authorId.trim().length > 0
      ? input.authorId.trim()
      : null;

  return { authorName, rating, comment, authorId };
}

export class PostgresReviewAdapter implements ReviewAdapter {
  private async resolveProductId(productIdOrSlug: string): Promise<string> {
    const key = productIdOrSlug.trim();
    if (!key) {
      throw new ReviewProductNotFoundError(productIdOrSlug);
    }

    const db = getDbExecutor();
    await ensureSchema(db);

    const found = await db.query<{ id: string }>(
      `SELECT id FROM products WHERE id = $1 OR slug = $1 LIMIT 1`,
      [key]
    );
    const row = found.rows[0];
    if (!row) {
      throw new ReviewProductNotFoundError(productIdOrSlug);
    }
    return row.id;
  }

  async listReviews(productId: string): Promise<ProductReview[]> {
    const resolvedProductId = await this.resolveProductId(productId);
    const db = getDbExecutor();
    await ensureSchema(db);

    const result = await db.query<ReviewRow>(
      `SELECT id, product_id, author_name, author_id, rating, comment, created_at
       FROM product_reviews
       WHERE product_id = $1
       ORDER BY created_at DESC`,
      [resolvedProductId]
    );
    return result.rows.map(mapReviewRow);
  }

  async submitReview(
    productId: string,
    input: CreateReviewInput
  ): Promise<ProductReview> {
    const validated = validateReviewInput(input);
    const resolvedProductId = await this.resolveProductId(productId);
    const db = getDbExecutor();
    await ensureSchema(db);

    const id = crypto.randomUUID();
    const result = await db.query<ReviewRow>(
      `INSERT INTO product_reviews (
        id, product_id, author_name, author_id, rating, comment
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, product_id, author_name, author_id, rating, comment, created_at`,
      [
        id,
        resolvedProductId,
        validated.authorName,
        validated.authorId,
        validated.rating,
        validated.comment,
      ]
    );

    const inserted = result.rows[0];
    if (!inserted) {
      throw new Error("Failed to persist product review.");
    }
    return mapReviewRow(inserted);
  }
}

interface ReviewGlobalState {
  adapter: ReviewAdapter;
}

const REVIEW_GLOBAL_SYMBOL = Symbol.for("__bachhoanhungoc_review_adapter__");

function getReviewState(): ReviewGlobalState {
  const globalStore = globalThis as Record<
    symbol,
    ReviewGlobalState | undefined
  >;
  let state = globalStore[REVIEW_GLOBAL_SYMBOL];
  if (!state) {
    state = { adapter: new PostgresReviewAdapter() };
    globalStore[REVIEW_GLOBAL_SYMBOL] = state;
  }
  return state;
}

export function getReviewAdapter(): ReviewAdapter {
  return getReviewState().adapter;
}

export function setReviewAdapter(adapter: ReviewAdapter): void {
  getReviewState().adapter = adapter;
}

export function setReviewAdapterForTest(adapter: ReviewAdapter): void {
  getReviewState().adapter = adapter;
}

export function resetReviewAdapterForTest(): void {
  getReviewState().adapter = new PostgresReviewAdapter();
}
