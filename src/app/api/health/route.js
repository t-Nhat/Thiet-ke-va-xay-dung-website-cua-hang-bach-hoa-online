import { NextResponse } from "next/server";
import {
  getPostgresDisplayHost,
  getPostgresPool,
  hasPostgresConfig,
} from "@/lib/postgres";

export async function GET() {
  if (!hasPostgresConfig()) {
    return NextResponse.json(
      {
        status: "error",
        database: "PostgreSQL",
        readyState: 0,
        stateDescription: "Chưa cấu hình (Unconfigured)",
        message: "Chưa cấu hình biến môi trường DATABASE_URL",
        hint: "Tạo file .env từ .env.example với DATABASE_URL của PostgreSQL.",
      },
      { status: 500 }
    );
  }

  try {
    const pool = getPostgresPool();
    await pool.query("SELECT 1");

    return NextResponse.json({
      status: "success",
      database: "PostgreSQL",
      readyState: 1,
      stateDescription: "Đã kết nối thành công (PostgreSQL)",
      cluster: getPostgresDisplayHost(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        database: "PostgreSQL",
        readyState: 0,
        message: error.message,
        hint: "Vui lòng kiểm tra lại DATABASE_URL hoặc dịch vụ PostgreSQL.",
      },
      { status: 500 }
    );
  }
}
