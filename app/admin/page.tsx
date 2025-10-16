import { cookies } from "next/headers"
import { verifyToken } from "@/lib/auth"
import AdminDashboard from "@/components/admin/admin-dashboard"
import { redirect } from "next/navigation"

export default async function AdminPage() {
  const c = await cookies()
  const token = c.get("token")?.value
  if (!token) redirect("/login")
  try {
    const user = await verifyToken(token)
    if (user.role !== "admin") redirect("/login")
  } catch {
    redirect("/login")
  }
  return <AdminDashboard />
}

function RedirectToLogin() {
  if (typeof window === "undefined") return null
  return null
}
