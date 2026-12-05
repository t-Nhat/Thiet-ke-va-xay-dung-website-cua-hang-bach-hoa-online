import { currentUser } from "@/lib/auth";

export async function GET() {
  const user = await currentUser();
  return Response.json({ user: user && { id: user.id, name: user.name, role: user.role } }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
