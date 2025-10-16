"use client"

import type React from "react"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Only check auth status if there's no explicit logout action
  useSWR("/api/auth/me", fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
    onSuccess(data) {
      // Only redirect if we have a valid user and we're not coming from a logout
      const isLogout = window.location.search.includes('logout=true');
      if (!isLogout && data?.user?.role) {
        if (data.user.role === "admin") window.location.href = "/admin";
        else if (data.user.role === "tl") window.location.href = "/tl";
        else if (data.user.role === "employee") window.location.href = "/employee";
      }
    },
  })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
    setLoading(false)
    if (!res.ok) {
      const j = await res.json()
      setError(j.error || "Login failed")
      return
    }
    const j = await res.json()
    if (j.user?.role === "admin") window.location.href = "/admin"
    else if (j.user?.role === "tl") window.location.href = "/tl"
    else window.location.href = "/employee"
  }
  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md bg-card/90 backdrop-blur-sm border-border/40 shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl text-center text-foreground">Sign in</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-6">
            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground/80">
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-background border-border/50 focus-visible:ring-2 focus-visible:ring-primary/50"
                required
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-foreground/80">
                  Password
                </label>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-background border-border/50 focus-visible:ring-2 focus-visible:ring-primary/50"
                required
              />
            </div>
            {error && <p className="text-sm text-destructive-foreground">{error}</p>}
            <CardFooter className="flex flex-col gap-4">
              <Button 
                type="submit" 
                className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground transition-colors" 
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </CardFooter>
          </form>
        </CardContent>
        
      </Card>
    </main>
  )
}
