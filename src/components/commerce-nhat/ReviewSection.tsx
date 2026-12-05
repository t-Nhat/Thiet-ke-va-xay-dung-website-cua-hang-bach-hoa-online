"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { ProductReview, ReviewAdapter, ReviewSectionProps } from "@/types/review";

async function reviewRequest<T>(productId: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/products/${encodeURIComponent(productId)}/reviews`, {
    cache: "no-store",
    ...options,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error?.message || "Không thể xử lý đánh giá.");
  return body;
}

const httpReviews: ReviewAdapter = {
  listReviews: (productId) => reviewRequest(productId),
  submitReview: (productId, input) => reviewRequest(productId, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }),
};

export function ReviewSection({ productId, adapter = httpReviews }: ReviewSectionProps) {
  const [reviews, setReviews] = useState<ProductReview[]>();
  const [loadError, setLoadError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState(false);

  useEffect(() => {
    let active = true;
    adapter.listReviews(productId).then(
      (data) => { if (active) setReviews(data); },
      (error: Error) => { if (active) setLoadError(error.message); }
    );
    return () => { active = false; };
  }, [adapter, productId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setFormMessage("");
    try {
      const review = await adapter.submitReview(productId, {
        authorName: String(data.get("authorName") ?? "").trim(),
        rating: Number(data.get("rating")),
        comment: String(data.get("comment") ?? "").trim(),
      });
      setReviews((current) => [review, ...(current ?? []).filter((entry) => entry.id !== review.id)]);
      setFormError(false);
      setFormMessage("Đã gửi đánh giá.");
      form.reset();
    } catch (error) {
      setFormError(true);
      setFormMessage(error instanceof Error ? error.message : "Không thể gửi đánh giá.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="mt-8 space-y-4 rounded-2xl border border-gray-100 bg-white p-5" aria-label="Đánh giá sản phẩm">
      <h2 className="text-lg font-bold">Đánh giá sản phẩm</h2>
      {loadError ? <p role="alert">{loadError}</p> : !reviews ? <p role="status">Đang tải đánh giá…</p>
        : !reviews.length ? <p>Chưa có đánh giá.</p> : (
          <ul className="divide-y divide-gray-100">
            {reviews.map((review) => (
              <li key={review.id} className="py-3">
                <span className="font-semibold">{review.authorName}</span>
                <span className="ml-2 text-sm text-amber-700">{review.rating}/5 sao</span>
                <p className="mt-1 whitespace-pre-wrap text-sm">{review.comment}</p>
              </li>
            ))}
          </ul>
        )}
      <form onSubmit={submit} className="space-y-3 border-t border-gray-100 pt-4">
        <div className="flex flex-wrap gap-3">
          <label className="block text-sm">
            Tên hiển thị
            <input required name="authorName" maxLength={100} className="mt-1 block rounded-lg border px-2 py-1" />
          </label>
          <label className="block text-sm">
            Điểm
            <select name="rating" defaultValue="5" className="mt-1 block rounded-lg border px-2 py-1">
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} sao</option>)}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Nội dung đánh giá
          <textarea required name="comment" maxLength={2000} rows={3} className="mt-1 block w-full rounded-lg border p-2" />
        </label>
        {formMessage && <p role={formError ? "alert" : "status"}>{formMessage}</p>}
        <button type="submit" disabled={sending || !reviews} className="rounded-lg bg-[#1b7dae] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {sending ? "Đang gửi…" : "Gửi đánh giá"}
        </button>
      </form>
    </section>
  );
}
