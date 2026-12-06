import { currentUser, endSession } from "@/lib/auth";

export async function GET() {
  const user = await currentUser();
  return Response.json(
    { user: user && { id: user.id, email: user.email, name: user.name, role: user.role } },
    {
      headers: { "Cache-Control": "private, no-store" },
    }
  );
}

export async function DELETE() {
  await endSession();
  return new Response(null, { status: 204 });
}
