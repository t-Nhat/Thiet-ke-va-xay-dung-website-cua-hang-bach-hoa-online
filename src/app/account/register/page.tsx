import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import Form from "./Form";

export default async function Page() {
  if (await currentUser()) redirect("/account");
  return <Form />;
}
