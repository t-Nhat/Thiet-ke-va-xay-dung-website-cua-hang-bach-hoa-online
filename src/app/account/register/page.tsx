import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import Form from "./Form";
import CrmRegisterPage from "@/components/account/CrmRegisterPage";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (process.env.DATABASE_URL) {
    const user = await currentUser();
    if (user) redirect("/account");
    return <Form />;
  }
  return <CrmRegisterPage />;
}
