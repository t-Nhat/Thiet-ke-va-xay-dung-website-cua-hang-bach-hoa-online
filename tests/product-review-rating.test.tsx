import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReviewSection } from "@/components/reviews/ReviewSection";

const product = { id: "sp-test", slug: "san-pham-test", name: "Sản phẩm test" };

vi.mock("@/context/AuthContext", () => {
  const currentUser = { name: "Khách hàng", email: "review@example.com" };
  return { useAuth: () => ({ currentUser }) };
});

vi.mock("@/context/OrderContext", () => {
  const orders = [{
    code: "TAPHOA-1000",
    orderStatus: "pending",
    recipientInfo: { senderEmail: "review@example.com" },
    items: [{ product: { id: "sp-test" } }],
  }];
  return { useOrders: () => ({ orders }) };
});

afterEach(() => vi.unstubAllGlobals());

it("requires an explicit rating and submits the selected number of stars", async () => {
  const review = { id: "review-1", authorName: "Khách hàng", rating: 2, comment: "Sản phẩm đúng mô tả." };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ data: [] }))
    .mockResolvedValueOnce(Response.json({ success: true, data: review }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  render(<ReviewSection product={product} onSummaryChange={vi.fn()} />);

  const submit = await screen.findByRole("button", { name: "Gửi Đánh Giá" });
  const twoStars = screen.getByRole("button", { name: "Chọn 2 sao" });
  expect(twoStars).toHaveAttribute("aria-pressed", "false");
  fireEvent.change(screen.getByPlaceholderText(/Chất lượng sản phẩm/), { target: { value: review.comment } });
  fireEvent.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent("Vui lòng chọn số sao đánh giá.");
  expect(fetchMock).toHaveBeenCalledTimes(1);

  fireEvent.click(twoStars);
  expect(twoStars).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(submit);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("đăng thành công"));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ rating: 2 });
  expect(twoStars).toHaveAttribute("aria-pressed", "false");
});
