import { cookies } from "next/headers"
import { verifyToken } from "@/lib/auth"
import TlDashboard from "@/components/tl-dashboard"
import { redirect } from "next/navigation"

export default async function TlPage() {
  const c = await cookies()
  const token = c.get("token")?.value
  if (!token) redirect("/login")
  try {
    const user = await verifyToken(token)
    if (user.role !== "tl") redirect("/login")
  } catch {
    redirect("/login")
  }
  return <TlDashboard />
}

function RedirectToLogin() {
  if (typeof window === "undefined") return null
  return null
}
