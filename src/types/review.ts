export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  authorId?: string | null;
  rating: number;
  comment: string;
  isVerifiedPurchase?: boolean;
  createdAt: string;
}

export interface CreateReviewInput {
  authorName: string;
  rating: number;
  comment: string;
  authorId?: string | null;
}

export interface ReviewAdapter {
  listReviews(productId: string): Promise<ProductReview[]>;
  submitReview(productId: string, input: CreateReviewInput): Promise<ProductReview>;
}

export interface ReviewSectionProps {
  productId: string;
  productName?: string;
  adapter?: ReviewAdapter;
}
