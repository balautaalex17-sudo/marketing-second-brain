import { redirect } from "next/navigation";

export default function Page() {
  redirect("/workspace/execution?view=experiments");
}
