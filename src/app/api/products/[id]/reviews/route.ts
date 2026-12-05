import { getSessionFromRequest } from "@/lib/adapters/auth";
import { getReviewAdapter, ReviewProductNotFoundError, ReviewValidationError } from "@/lib/adapters/reviews";
import { apiResponse, invalidInput, notFound, readJsonObject } from "@/lib/api/http";

type Context = { params: Promise<{ id: string }> };

async function withReviewErrors<T>(handle: () => Promise<T>): Promise<T> {
  try {
    return await handle();
  } catch (error) {
    if (error instanceof ReviewProductNotFoundError) throw notFound(error.message);
    if (error instanceof ReviewValidationError) throw invalidInput(error.message);
    throw error;
  }
}

export function GET(request: Request, { params }: Context) {
  void request;
  return apiResponse(async () => withReviewErrors(async () =>
    Response.json(await getReviewAdapter().listReviews((await params).id))
  ));
}

export function POST(request: Request, { params }: Context) {
  return apiResponse(async () => withReviewErrors(async () => {
    const body = await readJsonObject(request);
    const actor = await getSessionFromRequest(request);
    if (typeof body.authorName !== "string" || typeof body.rating !== "number" || typeof body.comment !== "string") {
      throw invalidInput("Vui lòng nhập tên, điểm và nội dung đánh giá.");
    }
    const review = await getReviewAdapter().submitReview((await params).id, {
      authorId: actor?.userId,
      authorName: actor?.name ?? body.authorName,
      rating: body.rating,
      comment: body.comment,
    });
    return Response.json(review, { status: 201 });
  }));
}
