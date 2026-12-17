import { redirect } from "next/navigation";

/** Старый адрес админ-панели: теперь она находится на /admin. */
export default function OrtAdminRedirect() {
  redirect("/admin?tab=content");
}
