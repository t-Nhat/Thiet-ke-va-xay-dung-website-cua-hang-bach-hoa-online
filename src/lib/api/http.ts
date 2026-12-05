import { getSessionFromRequest } from "@/lib/adapters/auth";
import { isDatabaseNotConfiguredError } from "@/lib/db/client";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function invalidInput(message: string): ApiError {
  return new ApiError(400, "INVALID_INPUT", message);
}

export function notFound(message: string): ApiError {
  return new ApiError(404, "NOT_FOUND", message);
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw invalidInput("Dữ liệu JSON không hợp lệ.");
  }
  return body as Record<string, unknown>;
}

export async function requireSession(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    throw new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập.");
  }
  return session;
}

export async function requireStaff(request: Request) {
  const session = await requireSession(request);
  if (session.role !== "admin" && session.role !== "staff") {
    throw new ApiError(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
  }
  return session;
}

export async function apiResponse(handle: () => Promise<Response>): Promise<Response> {
  try {
    return await handle();
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    if (isDatabaseNotConfiguredError(error)) {
      return Response.json(
        { error: { code: "DATABASE_UNCONFIGURED", message: "Chưa cấu hình kết nối PostgreSQL." } },
        { status: 503 }
      );
    }
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return Response.json(
        { error: { code: "CONFLICT", message: "Mã định danh hoặc đường dẫn đã tồn tại." } },
        { status: 409 }
      );
    }
    console.error("API request failed", error);
    return Response.json(
      { error: { code: "INTERNAL_ERROR", message: "Máy chủ gặp lỗi khi xử lý yêu cầu." } },
      { status: 500 }
    );
  }
}
