import { redirect } from "next/navigation";
export default function ProtectedAppPage() {
  redirect("/app/businesses");
}
