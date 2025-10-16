import { cookies } from "next/headers"
import { verifyToken } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function Home() {
  const c = await cookies()
  const token = c.get("token")?.value
  if (!token) redirect("/login")

  try {
    const user = await verifyToken(token)
    if (user.role === "admin") redirect("/admin")
    if (user.role === "tl") redirect("/tl")
    if (user.role === "employee") redirect("/employee")
  } catch {
    redirect("/login")
  }
  redirect("/login")
}
