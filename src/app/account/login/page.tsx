import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { shoppingReturnPath } from "@/lib/shopping-login";
import Form from "./Form";
import CrmLoginPage from "@/components/account/CrmLoginPage";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const returnPath = shoppingReturnPath((await searchParams).next);
  if (process.env.DATABASE_URL) {
    const user = await currentUser();
    if (user) redirect(user.role === "ADMIN" ? "/admin" : returnPath ?? "/account");
    return <Form returnPath={returnPath} />;
  }
  return <CrmLoginPage />;
}
