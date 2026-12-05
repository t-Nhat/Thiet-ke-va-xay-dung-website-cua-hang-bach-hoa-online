import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import Form from "./Form";
import CrmLoginPage from "@/components/account/CrmLoginPage";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (process.env.DATABASE_URL) {
    const user = await currentUser();
    if (user) redirect("/account");
    return <Form />;
  }
  return <CrmLoginPage />;
}
