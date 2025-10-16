import { cookies } from "next/headers"
import { verifyToken } from "@/lib/auth"
import EmployeeDashboard from "@/components/employee-dashboard"
import { redirect } from "next/navigation"

export default async function EmployeePage() {
  const c = await cookies()
  const token = c.get("token")?.value
  if (!token) redirect("/login")
  try {
    const user = await verifyToken(token)
    if (user.role !== "employee") redirect("/login")
  } catch {
    redirect("/login")
  }
  return <EmployeeDashboard />
}

function RedirectToLogin() {
  if (typeof window === "undefined") return null
  return null
}
