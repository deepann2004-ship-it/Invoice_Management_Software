"use client"

import type React from "react"
import useSWR from "swr"
import { useState, useMemo, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Check, X, Search, Trash2 } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DownloadReceiptButton, PreviewReceiptButton } from "@/components/ReceiptPDF"
import { DownloadInvoiceButton, PreviewInvoiceButton } from "@/components/InvoicePDF"
import { DownloadQuotationButton, PreviewQuotationButton } from "@/components/QuotationPDF"

const fetcher = (u: string) => fetch(u).then((r) => r.json())

// Currency symbol helper function
const getCurrencySymbol = (currency: string = "USD"): string => {
  const symbols: { [key: string]: string } = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    INR: "₹",
    AED: "د.إ",
    SAR: "﷼",
    QAR: "ر.ق",
    KWD: "د.ك",
    OMR: "ر.ع.",
    BHD: "د.ب"
  }
  return symbols[currency] || "$"
}

// Client-side only wrapper to prevent hydration issues
function ClientOnly({ children }: { children: React.ReactNode }) {
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  if (!hasMounted) {
    return null
  }

  return <>{children}</>
}

export default function AdminDashboard() {
  return (
    <main className="p-6 grid gap-6">
      <Tabs defaultValue="users" className="space-y-4">
        <TabsList>
          <TabsTrigger value="users">User Management</TabsTrigger>
          <TabsTrigger value="teams">Team Management</TabsTrigger>
          <TabsTrigger value="quotations">Quotations</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="receipts">Payment Receipts</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <ClientOnly>
            <UserManagement />
          </ClientOnly>
        </TabsContent>

        <TabsContent value="teams">
          <ClientOnly>
            <TeamManagement />
          </ClientOnly>
        </TabsContent>

        <TabsContent value="quotations">
          <QuotationsSection />
        </TabsContent>

        <TabsContent value="invoices">
          <InvoicesSection />
        </TabsContent>

        <TabsContent value="receipts">
          <ReceiptsSection />
        </TabsContent>
      </Tabs>
    </main>
  )
}

function UserManagement() {
  const { data, mutate } = useSWR("/api/users", fetcher)
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "employee", department: "Software developer" })
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)

  async function createUser(e: React.FormEvent) {
    e.preventDefault()
    await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    })
    setForm({ name: "", email: "", password: "", role: "employee", department: "Software developer" })
    mutate()
  }

  async function removeUser(id: string) {
    await fetch(`/api/users/${id}`, { method: "DELETE" })
    mutate()
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    await removeUser(pendingDelete.id)
    setDeleteDialogOpen(false)
    setPendingDelete(null)
  }

  return (
    <Card className="bg-card text-card-foreground">
      <CardHeader>
        <CardTitle>User Management</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        <form onSubmit={createUser} className="grid gap-3 md:grid-cols-5">
          <Input
            placeholder="Name"
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
            required
          />
          <Input
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
            required
          />
          <Input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
            required
          />
          <Select value={form.role} onValueChange={(v) => setForm((s) => ({ ...s, role: v }))}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="employee">Employee</SelectItem>
              <SelectItem value="tl">Team Leader</SelectItem>
            </SelectContent>
          </Select>
          <Select value={form.department} onValueChange={(v) => setForm((s) => ({ ...s, department: v }))}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Software developer">Software Developer</SelectItem>
              <SelectItem value="Web developer">Web Developer</SelectItem>
              <SelectItem value="Business">Business</SelectItem>
            </SelectContent>
          </Select>
          <div className="md:col-span-5">
            <Button className="bg-primary text-primary-foreground">Create User</Button>
          </div>
        </form>

        <div className="grid gap-2">
          {(data?.users || []).map((u: any) => {
            const roleLabel = u.role === "tl" ? "Team Leader" : u.role === "employee" ? "Employee" : String(u.role)
            const departmentLabel = u.department ? u.department : "Not assigned"
            return (
              <div key={u._id} className="flex items-center justify-between border rounded-md p-3">
                <div className="grid">
                  <span className="text-sm">
                    <strong>{u.name}</strong> ({roleLabel} • {departmentLabel})
                  </span>
                  <span className="text-xs text-muted-foreground">{u.email}</span>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setPendingDelete({ id: u._id, name: u.name })
                    setDeleteDialogOpen(true)
                  }}
                >
                  Delete
                </Button>
              </div>
            )
          })}
        </div>
      </CardContent>
      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open) setPendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm deletion</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete ? `Are you sure you want to delete ${pendingDelete.name}?` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function TeamManagement() {
  const { data: users } = useSWR("/api/users", fetcher)
  const { data: teams, mutate } = useSWR("/api/teams", fetcher)
  const [name, setName] = useState("")
  const [businessTlId, setBusinessTlId] = useState<string | undefined>(undefined)
  const [technicalTlId, setTechnicalTlId] = useState<string | undefined>(undefined)
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; teamId: string | null; teamName: string | null }>(
    { open: false, teamId: null, teamName: null },
  )
  const userLookup = useMemo(() => {
    const map = new Map<string, any>()
    for (const user of users?.users || []) {
      map.set(String(user._id), user)
    }
    return map
  }, [users?.users])

  async function deleteTeam(teamId: string) {
    await fetch("/api/teams", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId }),
    })
    setDeleteDialog({ open: false, teamId: null, teamName: null })
    mutate()
  }

  async function createTeam(e: React.FormEvent) {
    e.preventDefault()
    if (!businessTlId || !technicalTlId) {
      setError("Select both a Business TL and a Software/Web TL")
      return
    }

    if (businessTlId === technicalTlId) {
      setError("Business TL and Software/Web TL must be different users")
      return
    }

    setError(null)

    await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, businessTlId, technicalTlId, memberIds }),
    })
    setName("")
    setBusinessTlId(undefined)
    setTechnicalTlId(undefined)
    setMemberIds([])
    mutate()
  }

  return (
    <Card className="bg-card text-card-foreground">
      <CardHeader>
        <CardTitle>Team Management</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={createTeam} className="grid gap-2 md:grid-cols-[1.5fr,1fr,1fr,1fr]">
          <Input
            className="w-full"
            placeholder="Team Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Select value={businessTlId} onValueChange={setBusinessTlId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select Business TL" />
            </SelectTrigger>
            <SelectContent>
              {(users?.users || [])
                .filter((u: any) => u.role === "tl" && u.department === "Business")
                .map((u: any) => (
                  <SelectItem key={u._id} value={u._id}>
                    {u.name} ({u.department})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Select value={technicalTlId} onValueChange={setTechnicalTlId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select Software/Web TL" />
            </SelectTrigger>
            <SelectContent>
              {(users?.users || [])
                .filter(
                  (u: any) =>
                    u.role === "tl" && (u.department === "Software developer" || u.department === "Web developer"),
                )
                .map((u: any) => (
                  <SelectItem key={u._id} value={u._id}>
                    {u.name} ({u.department})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Select value="" onValueChange={(v) => setMemberIds((s) => Array.from(new Set([...s, v])))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Add team member" />
            </SelectTrigger>
            <SelectContent>
              {(users?.users || [])
                .filter((u: any) => u.role === "employee")
                .map((u: any) => (
                  <SelectItem key={u._id} value={u._id}>
                    {u.name} ({u.department})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          {(businessTlId || technicalTlId) && (
            <div className="md:col-span-4 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/5 px-3 py-2 text-sm text-card-foreground">
              <span className="font-semibold mr-2">Selected Leads:</span>
              <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                <span className="text-xs uppercase text-muted-foreground/70">Business TL</span>
                {(() => {
                  if (!businessTlId) return <span>Not selected</span>
                  const tl = userLookup.get(String(businessTlId))
                  return <span>{tl ? `${tl.name} (${tl.department})` : "Unavailable"}</span>
                })()}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                <span className="text-xs uppercase text-muted-foreground/70">Software/Web TL</span>
                {(() => {
                  if (!technicalTlId) return <span>Not selected</span>
                  const tl = userLookup.get(String(technicalTlId))
                  return <span>{tl ? `${tl.name} (${tl.department})` : "Unavailable"}</span>
                })()}
              </span>
            </div>
          )}
          {memberIds.length > 0 ? (
            <div className="md:col-span-4 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/5 px-3 py-2 text-sm text-card-foreground">
              <span className="font-semibold mr-2">Selected Members:</span>
              {memberIds.map((id) => {
                const user = userLookup.get(String(id))
                return (
                  <span key={id} className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                    <span>
                      {user?.name || "Unknown"}
                      {user?.department ? ` • ${user.department}` : ""}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive hover:text-destructive"
                      onClick={() => setMemberIds((prev) => prev.filter((memberId) => memberId !== id))}
                    >
                      ×
                    </Button>
                  </span>
                )
              })}
            </div>
          ) : (
            <div className="md:col-span-4 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              No members selected yet. Use the dropdown to add team members.
            </div>
          )}
          {error ? <div className="md:col-span-4 text-sm text-destructive">{error}</div> : null}
          <div className="md:col-span-4">
            <Button className="bg-primary text-primary-foreground">Create Team</Button>
          </div>
        </form>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(teams?.teams || []).map((t: any) => {
            const businessTl = userLookup.get(String(t.businessTlId))
            const technicalTl = userLookup.get(String(t.technicalTlId))
            const memberDetails: { id: string; label: string }[] = Array.isArray(t.memberIds)
              ? t.memberIds.reduce((acc: { id: string; label: string }[], id: any) => {
                  const user = userLookup.get(String(id))
                  acc.push({
                    id: String(id),
                    label: user ? `${user.name} (${user.department})` : String(id),
                  })
                  return acc
                }, [])
              : []

            return (
              <div
                key={t._id}
                className="rounded-xl border bg-muted/5 p-4 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold text-card-foreground">{t.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {memberDetails.length} member{memberDetails.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-3 py-1 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                        Business TL
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100/80 px-3 py-1 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
                        Technical TL
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() =>
                        setDeleteDialog({ open: true, teamId: String(t._id), teamName: t.name })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground/70">Business TL</p>
                    <p className="font-medium text-card-foreground">
                      {businessTl ? `${businessTl.name} (${businessTl.department})` : String(t.businessTlId)}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground/70">Software/Web TL</p>
                    <p className="font-medium text-card-foreground">
                      {technicalTl ? `${technicalTl.name} (${technicalTl.department})` : String(t.technicalTlId)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 border-t pt-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground/70">Team Members</p>
                  {memberDetails.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {memberDetails.map((member) => (
                        <span key={member.id} className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                          {member.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No members added yet</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <AlertDialog
          open={deleteDialog.open}
          onOpenChange={(open) => setDeleteDialog((prev) => ({ ...prev, open }))}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete team?</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteDialog.teamName
                  ? `This will remove ${deleteDialog.teamName} and detach all members.`
                  : "This will remove the selected team."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeleteDialog({ open: false, teamId: null, teamName: null })}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (deleteDialog.teamId) deleteTeam(deleteDialog.teamId)
                }}
              >
                Delete Team
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  )
}

function QuotationsSection() {
  const { data: qData, mutate: mQ } = useSWR("/api/quotations", fetcher)
  const [selectedQuotation, setSelectedQuotation] = useState<any>(null)
  const [showLineItemsModal, setShowLineItemsModal] = useState(false)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<{id: string, status: 'accepted' | 'rejected', quotation?: any} | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const filteredQuotations = useMemo(() => {
    if (!qData?.quotations) return []
    const term = searchTerm.trim().toLowerCase()
    if (!term) return qData.quotations
    return qData.quotations.filter((q: any) => {
      // Generate fallback quotation number if not present
      const quotationNumber = q.quotationNumber || `QUO${q._id?.slice(-6).toUpperCase()}`
      return [quotationNumber, q.clientName, q.clientEmail, q.clientPhone]
        .filter(Boolean)
        .some((value: any) => String(value).toLowerCase().includes(term))
    })
  }, [qData?.quotations, searchTerm])

  async function setQStatus(id: string, status: "accepted" | "rejected", quotation?: any) {
    setPendingAction({ id, status, quotation });
    setShowConfirmDialog(true);
  }

  async function confirmStatusChange() {
    if (!pendingAction) return;
    
    const { id, status } = pendingAction;
    setShowConfirmDialog(false);
    
    try {
      await fetch(`/api/quotations/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      mQ();
    } catch (error) {
      console.error("Failed to update status:", error);
    } finally {
      setPendingAction(null);
    }
  }

  function handleViewLineItems(quotation: any) {
    setSelectedQuotation(quotation)
    setShowLineItemsModal(true)
  }

  function handleViewTerms(quotation: any) {
    setSelectedQuotation(quotation)
    setShowTermsModal(true)
  }

  return (
    <Card className="bg-card text-card-foreground">
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Quotations</h3>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search quotations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          {filteredQuotations.length > 0 ? (
            filteredQuotations.map((q: any) => (
              <div key={q._id} className="border rounded-lg overflow-hidden">
                <div className="bg-muted/50 p-4 border-b">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-baseline gap-3 flex-wrap">
                        <h3 className="font-semibold text-lg">{q.clientName}</h3>
                        {(() => {
                          const quotationTag = q.quotationNumber || (q._id ? `QUO${q._id.slice(-6).toUpperCase()}` : null)
                          return quotationTag ? (
                            <span className="text-xs font-medium tracking-wide uppercase bg-primary/10 text-primary px-2 py-0.5 rounded">
                              {quotationTag}
                            </span>
                          ) : null
                        })()}
                        {q.clientPhone && (
                          <span className="text-sm text-muted-foreground">• {q.clientPhone}</span>
                        )}
                        {q.clientEmail && (
                          <span className="text-sm text-muted-foreground">• {q.clientEmail}</span>
                        )}
                      </div>
                      {q.clientAddress && (
                        <p className="text-sm text-muted-foreground mt-1">{q.clientAddress}</p>
                      )}
                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(q.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        {q.employeeName && (
                          <span className="text-muted-foreground">
                            Raised by: <span className="font-medium text-foreground">{q.employeeName}</span>
                            {q.businessTl && (
                              <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1 ml-2">
                                <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Business TL</span>
                                <span className="font-medium text-foreground">{q.businessTl.name}</span>
                                {q.businessTl.department ? (
                                  <span className="text-muted-foreground/80">({q.businessTl.department})</span>
                                ) : null}
                              </span>
                            )}
                            {q.technicalTl && (
                              <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1 ml-2">
                                <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Technical TL</span>
                                <span className="font-medium text-foreground">{q.technicalTl.name}</span>
                                {q.technicalTl.department ? (
                                  <span className="text-muted-foreground/80">({q.technicalTl.department})</span>
                                ) : null}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {(() => {
                        const businessLog = Array.isArray(q.statusLog)
                          ? q.statusLog
                              .filter((log: any) => log.byRole === 'tl' && log.byUser?.toString() === q.businessTl?._id)
                              .pop()
                          : null

                        const technicalLog = Array.isArray(q.statusLog)
                          ? q.statusLog
                              .filter((log: any) => log.byRole === 'tl' && log.byUser?.toString() === q.technicalTl?._id)
                              .pop()
                          : null

                        const renderBadge = (label: string, log: any) => {
                          const status = log?.status
                          if (status === 'accepted' || status === 'rejected') {
                            return (
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                status === 'accepted' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {label}: {status === 'accepted' ? 'Approved' : 'Rejected'}
                              </span>
                            )
                          }
                          return (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              {label}: Pending
                            </span>
                          )
                        }

                        return (
                          <div className="flex flex-wrap gap-2">
                            {renderBadge('Business TL', businessLog)}
                            {renderBadge('Technical TL', technicalLog)}
                          </div>
                        )
                      })()}
                      {(() => {
                        const adminDecision = (q as any).adminDecision || (q.adminAccepted === true ? 'accepted' : 'pending')
                        if (adminDecision === 'accepted') {
                          return (
                            <span className={`px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800`}>
                              Approved by Admin
                            </span>
                          )
                        }
                        if (adminDecision === 'rejected') {
                          return (
                            <span className={`px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800`}>
                              Rejected by Admin
                            </span>
                          )
                        }
                        return (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800`}>
                            Awaiting Admin Approval
                          </span>
                        )
                      })()}
                    </div>
                  </div>
                </div>
                
                <div className="p-3 grid gap-3 md:grid-cols-3">
                  <div className="space-y-3">
                    <h4 className="font-medium">Client Details</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-sm text-muted-foreground">Subject</p>
                        <p className="text-sm font-medium">{q.subject || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Due Date</p>
                        <p className="text-sm font-medium">{q.dueDate ? new Date(q.dueDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium">Products/Services</h4>
                    <div className="flex flex-wrap gap-2">
                      {Array.isArray(q.lineItems) && q.lineItems.length > 0 ? (
                        q.lineItems.map((item: any, idx: number) => (
                          <span 
                            key={idx} 
                            className="text-xs bg-muted px-2 py-1 rounded-md text-muted-foreground"
                          >
                            {item.name || item.description}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">No items</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="font-medium">Financial Details</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-sm text-muted-foreground">Currency</p>
                        <p className="text-sm font-medium">{q.currency || 'USD'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Amount</p>
                        <p className="text-sm font-medium">{getCurrencySymbol(q.currency)}{((q.total ?? q.amount ?? 0) + (q.discount ?? 0))?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      </div>
                      {q.discount > 0 && (
                        <div>
                          <p className="text-sm text-muted-foreground">Discount</p>
                          <p className="text-sm font-medium">-{getCurrencySymbol(q.currency)}{q.discount?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        </div>
                      )}
                      {q.taxRate > 0 && (
                        <div>
                          <p className="text-sm text-muted-foreground">Tax ({q.taxRate}%)</p>
                          <p className="text-sm font-medium">{getCurrencySymbol(q.currency)}{(q.taxAmount || 0)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-sm text-muted-foreground">Total</p>
                        <p className="text-sm font-semibold">{getCurrencySymbol(q.currency)}{(q.total || q.amount)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      </div>
                    </div>
                  </div>
                  
                  {q.notes && (
                    <div className="md:col-span-3 space-y-2">
                      <h4 className="font-medium">Notes</h4>
                      <p className="text-sm text-muted-foreground whitespace-pre-line">{q.notes}</p>
                    </div>
                  )}
                  
                  <div className="md:col-span-3 pt-4 border-t flex justify-between items-center">
                    <div className="space-x-2">
                      {q.terms && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="text-xs"
                          onClick={() => handleViewTerms(q)}
                        >
                          View Terms
                        </Button>
                      )}
                      {q.lineItems?.length > 0 && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="text-xs"
                          onClick={() => handleViewLineItems(q)}
                        >
                          View Line Items ({q.lineItems.length})
                        </Button>
                      )}
                    </div>
                    
                    <div className="flex gap-2 items-center">
                      {(() => {
                        const adminLog = (q.statusLog || [])
                          .filter((l: any) => l.byRole === 'admin' && (l.status === 'accepted' || l.status === 'rejected'))
                          .slice(-1)[0]
                        const adminFinalized = Boolean(adminLog)
                        if (adminFinalized) {
                          if (adminLog.status === 'accepted') {
                            return (
                              <>
                                <span className="inline-flex items-center gap-1 text-green-700 bg-green-100 border border-green-200 px-2 py-1 rounded text-xs font-medium">
                                  <Check className="h-4 w-4" /> Approved
                                </span>
                                <PreviewQuotationButton quotation={q} />
                                <DownloadQuotationButton quotation={q} />
                              </>
                            )
                          }
                          return (
                            <span className="inline-flex items-center gap-1 text-red-700 bg-red-100 border border-red-200 px-2 py-1 rounded text-xs font-medium">
                              <X className="h-4 w-4" /> Rejected
                            </span>
                          )
                        }
                        // No admin decision yet → allow admin to act regardless of TL status
                        return (
                          <>
                            <Button onClick={() => setQStatus(q._id, "accepted", q)} className="bg-primary text-primary-foreground">
                              Accept
                            </Button>
                            <Button variant="outline" onClick={() => setQStatus(q._id, "rejected", q)}>
                              Reject
                            </Button>
                          </>
                        )
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 border rounded-lg">
              <div className="text-muted-foreground mb-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto h-12 w-12">
                  <path d="M21 15V6"></path>
                  <path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"></path>
                  <path d="M12 12H3"></path>
                  <path d="M16 6H3"></path>
                  <path d="M12 18H3"></path>
                </svg>
              </div>
              <h3 className="text-lg font-medium">No quotations found</h3>
              <p className="text-sm text-muted-foreground">No quotations have been created yet</p>
            </div>
          )}
        </div>
      </CardContent>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Action</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to {pendingAction?.status === 'accepted' ? 'approve' : 'reject'} the quotation for <strong>{pendingAction?.quotation?.clientName}</strong>?
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This action will be recorded and cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant={pendingAction?.status === 'accepted' ? 'default' : 'destructive'}
              onClick={confirmStatusChange}
            >
              {pendingAction?.status === 'accepted' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Line Items Modal */}
      <Dialog open={showLineItemsModal} onOpenChange={setShowLineItemsModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Line Items - {selectedQuotation?.clientName}
            </DialogTitle>
          </DialogHeader>
          
          {selectedQuotation?.lineItems && selectedQuotation.lineItems.length > 0 ? (
            <div className="space-y-4">
              <div className="grid gap-4">
                {selectedQuotation.lineItems.map((item: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-semibold text-base">{item.name || item.description}</h4>
                        {item.name && item.description && (
                          <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Quantity</h4>
                          <p className="text-sm">{item.quantity}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Unit Price</h4>
                          <p className="text-sm">{getCurrencySymbol(selectedQuotation.currency)}{item.unitPrice?.toFixed(2)}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Amount</h4>
                          <p className="text-sm font-semibold">{getCurrencySymbol(selectedQuotation.currency)}{item.amount?.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Summary */}
              <div className="border-t pt-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>{getCurrencySymbol(selectedQuotation.currency)}{selectedQuotation.lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0).toFixed(2)}</span>
                  </div>
                  {selectedQuotation.discount > 0 && (
                    <div className="flex justify-between">
                      <span>Discount:</span>
                      <span>-{getCurrencySymbol(selectedQuotation.currency)}{selectedQuotation.discount.toFixed(2)}</span>
                    </div>
                  )}
                  {selectedQuotation.taxRate > 0 && (
                    <div className="flex justify-between">
                      <span>Tax ({selectedQuotation.taxRate}%):</span>
                      <span>{getCurrencySymbol(selectedQuotation.currency)}{((selectedQuotation.lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0) - (selectedQuotation.discount || 0)) * (selectedQuotation.taxRate / 100)).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold border-t pt-2">
                    <span>Total:</span>
                    <span>{getCurrencySymbol(selectedQuotation.currency)}{selectedQuotation.amount?.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No line items found for this quotation.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Terms Modal */}
      <Dialog open={showTermsModal} onOpenChange={setShowTermsModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Terms & Conditions - {selectedQuotation?.clientName}
            </DialogTitle>
          </DialogHeader>
          
          {selectedQuotation?.terms ? (
            <div className="space-y-4">
              <div className="border rounded-lg p-4">
                <div className="whitespace-pre-line text-sm leading-relaxed">
                  {selectedQuotation.terms}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No terms and conditions found for this quotation.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function InvoicesSection() {
  const { data: iData, mutate: mI } = useSWR("/api/invoices", fetcher)
  const [searchTerm, setSearchTerm] = useState("")
  const filteredInvoices = useMemo(() => {
    if (!iData?.invoices) return []
    const term = searchTerm.trim().toLowerCase()
    if (!term) return iData.invoices
    return iData.invoices.filter((inv: any) => {
      // Generate fallback invoice number if not present
      const invoiceNumber = inv.invoiceNumber || `INV${inv._id?.slice(-6).toUpperCase()}`
      return [invoiceNumber, inv.clientName, inv.clientEmail, inv.clientPhone]
        .filter(Boolean)
        .some((value: any) => String(value).toLowerCase().includes(term))
    })
  }, [iData?.invoices, searchTerm])
  const { data: qData } = useSWR("/api/quotations", fetcher)
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [showInvoiceLineItemsModal, setShowInvoiceLineItemsModal] = useState(false)
  const [showInvoiceTermsModal, setShowInvoiceTermsModal] = useState(false)
  const [invoiceTerms, setInvoiceTerms] = useState<string | null>(null)

  // Map quotations by id for quick lookup (used to backfill invoice details)
  const quotationById = useMemo(() => {
    const map: Record<string, any> = {}
    if (qData?.quotations) {
      for (const q of qData.quotations) {
        map[q._id] = q
      }
    }
    return map
  }, [qData])

  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingInvoiceAction, setPendingInvoiceAction] = useState<{ id: string, status: 'accepted' | 'rejected', clientName?: string } | null>(null)

  function openInvoiceConfirm(id: string, status: 'accepted' | 'rejected', clientName?: string) {
    setPendingInvoiceAction({ id, status, clientName })
    setShowConfirmDialog(true)
  }

  async function confirmInvoiceStatusChange() {
    if (!pendingInvoiceAction) return
    const { id, status } = pendingInvoiceAction
    setShowConfirmDialog(false)
    await fetch(`/api/invoices/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    setPendingInvoiceAction(null)
    mI()
  }

  return (
    <Card className="bg-card text-card-foreground">
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Invoices</h3>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search invoices..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          {filteredInvoices.length > 0 ? (
            filteredInvoices.map((inv: any) => (
              <div key={inv._id} className="border rounded-lg overflow-hidden">
                <div className="bg-muted/50 p-4 border-b">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-baseline gap-3 flex-wrap">
                        <h3 className="font-semibold text-lg">{inv.clientName || 'N/A'}</h3>
                        {(() => {
                          const invoiceTag = inv.invoiceNumber || (inv._id ? `INV${inv._id.slice(-6).toUpperCase()}` : null)
                          return invoiceTag ? (
                            <span className="text-xs font-medium tracking-wide uppercase bg-primary/10 text-primary px-2 py-0.5 rounded">
                              {invoiceTag}
                            </span>
                          ) : null
                        })()}
                        {(() => {
                          const quotation = quotationById[inv.quotationId] || null
                          const rawId = quotation ? quotation._id : inv.quotationId
                          const quotationTag = quotation?.quotationNumber || (rawId ? `QUO${String(rawId).slice(-6).toUpperCase()}` : null)
                          return quotationTag ? (
                            <span className="text-xs font-medium tracking-wide uppercase bg-muted text-muted-foreground px-2 py-0.5 rounded">
                              {quotationTag}
                            </span>
                          ) : null
                        })()}
                        {inv.clientPhone && (
                          <span className="text-sm text-muted-foreground">• {inv.clientPhone}</span>
                        )}
                        {inv.clientEmail && (
                          <span className="text-sm text-muted-foreground">• {inv.clientEmail}</span>
                        )}
                      </div>
                      {inv.clientAddress && (
                        <p className="text-sm text-muted-foreground mt-1">{inv.clientAddress}</p>
                      )}
                      <p className="text-sm text-muted-foreground mt-1">
                        {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : '—'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        {inv.employeeName && (
                          <span className="text-muted-foreground">
                            Raised by: <span className="font-medium text-foreground">{inv.employeeName}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                          <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Business TL</span>
                          <span className="font-medium text-foreground">{inv.businessTl?.name ?? "Not assigned"}</span>
                          {inv.businessTl?.department ? (
                            <span className="text-muted-foreground/80">({inv.businessTl.department})</span>
                          ) : null}
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                          <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Technical TL</span>
                          <span className="font-medium text-foreground">{inv.technicalTl?.name ?? "Not assigned"}</span>
                          {inv.technicalTl?.department ? (
                            <span className="text-muted-foreground/80">({inv.technicalTl.department})</span>
                          ) : null}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {/* TL Status */}
                      {(() => {
                        const businessLog = Array.isArray(inv.statusLog)
                          ? inv.statusLog.findLast((log: any) => log.byRole === 'tl' && log.byUser?.toString() === inv.businessTl?._id)
                          : null

                        const technicalLog = Array.isArray(inv.statusLog)
                          ? inv.statusLog.findLast((log: any) => log.byRole === 'tl' && log.byUser?.toString() === inv.technicalTl?._id)
                          : null

                        const renderBadge = (label: string, log: any) => {
                          const status = log?.status
                          if (status === 'accepted' || status === 'rejected') {
                            return (
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                status === 'accepted'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {label}: {status === 'accepted' ? '✓ Approved' : '✗ Rejected'}
                              </span>
                            )
                          }
                          return (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              {label}: Pending
                            </span>
                          )
                        }

                        return (
                          <>
                            <div className="flex flex-wrap gap-2">
                              {renderBadge('Business TL', businessLog)}
                              {renderBadge('Technical TL', technicalLog)}
                            </div>
                          </>
                        )
                      })()}

                      {/* Admin Status */}
                      {(() => {
                        const adminLog = Array.isArray(inv.statusLog)
                          ? inv.statusLog.findLast((log: any) => log.byRole === 'admin')
                          : null;
                        
                        return (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium inline-flex items-center ${
                            adminLog?.status === 'accepted' 
                              ? 'bg-green-100 text-green-800' 
                              : adminLog?.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            <span className={`w-2 h-2 rounded-full mr-1.5 ${
                              adminLog?.status === 'accepted' 
                                ? 'bg-green-500' 
                                : adminLog?.status === 'rejected'
                                  ? 'bg-red-500'
                                  : 'bg-yellow-500'
                            }`}></span>
                            Admin: {adminLog?.status === 'accepted' ? '✓ Approved' : adminLog?.status === 'rejected' ? '✗ Rejected' : 'Pending'}
                          </span>
                        );
                      })()}

                      {/* Payment Status Removed */}
                    </div>
                  </div>
                </div>

                <div className="p-3 grid gap-3 md:grid-cols-3">
                  <div className="space-y-3">
                    <h4 className="font-medium">Client Details</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-sm text-muted-foreground">Subject</p>
                        <p className="text-sm font-medium">{inv.subject || quotationById[inv.quotationId]?.subject || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Due Date</p>
                        <p className="text-sm font-medium">{(inv.dueDate || quotationById[inv.quotationId]?.dueDate) ? new Date(inv.dueDate || quotationById[inv.quotationId]?.dueDate).toLocaleDateString() : 'N/A'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-medium">Products/Services</h4>
                    <div className="flex flex-wrap gap-2">
                      {Array.isArray(inv.lineItems) && inv.lineItems.length > 0 ? (
                        inv.lineItems.map((item: any, idx: number) => (
                          <span 
                            key={idx} 
                            className="text-xs bg-muted px-2 py-1 rounded-md text-muted-foreground"
                          >
                            {item.name || item.description}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">No items</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-medium">Financial Details</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-sm text-muted-foreground">Currency</p>
                        <p className="text-sm font-medium">{inv.currency || 'USD'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Quoted Total</p>
                        <p className="text-sm font-medium">{getCurrencySymbol(inv.currency)}{(inv.originalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Negotiation</p>
                        <p
                          className={`text-sm font-medium ${
                            (inv.negotiatedAmount || 0) < 0
                              ? 'text-red-600'
                              : (inv.negotiatedAmount || 0) > 0
                                ? 'text-green-600'
                                : 'text-muted-foreground'
                          }`}
                        >
                          {((inv.negotiatedAmount || 0) < 0 ? '-' : (inv.negotiatedAmount || 0) > 0 ? '+' : '')}{getCurrencySymbol(inv.currency)}{Math.abs(inv.negotiatedAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Final Total</p>
                        <p className="text-sm font-semibold">
                          {getCurrencySymbol(inv.currency)}{(inv.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-3 pt-4 border-t flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      Quotation: {getCurrencySymbol(inv.currency)}{Number(inv.originalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Final: {getCurrencySymbol(inv.currency)}{Number(inv.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Negotiation: {((inv.negotiatedAmount || 0) < 0 ? '-' : (inv.negotiatedAmount || 0) > 0 ? '+' : '')}{getCurrencySymbol(inv.currency)}{Math.abs(inv.negotiatedAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="flex gap-2">
                      {(() => {
                        const q = quotationById[inv.quotationId] || {}
                        const count = (inv.lineItems?.length || 0) || (q.lineItems?.length || 0)
                        if (count > 0) {
                          return (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-xs"
                              onClick={() => {
                                const qRef: any = quotationById[inv.quotationId] || {}
                                let items: any[] = []
                                if (inv.lineItems && inv.lineItems.length > 0) {
                                  items = inv.lineItems
                                } else {
                                  // Fallback: derive negotiated amounts by scaling quoted items to final total
                                  const quotedItems = (qRef.lineItems || [])
                                  const quotedTotal = quotedItems.reduce((s: number, it: any) => s + (Number(it.amount) || 0), 0)
                                  const finalTotal = Number(inv.amount || 0)
                                  if (quotedTotal <= 0 || quotedItems.length === 0) {
                                    items = []
                                  } else {
                                    const factor = finalTotal / quotedTotal
                                    // First pass with rounding to 2 decimals
                                    items = quotedItems.map((it: any) => {
                                      const raw = (Number(it.amount) || 0) * factor
                                      const amount = Math.round(raw * 100) / 100
                                      const qty = Number(it.quantity || 1)
                                      const unitPrice = qty > 0 ? Math.round((amount / qty) * 100) / 100 : 0
                                      return {
                                        description: it.description,
                                        quantity: qty,
                                        unitPrice,
                                        amount,
                                      }
                                    })
                                    // Adjust last item to ensure exact sum equals finalTotal
                                    const sumNow = items.reduce((s: number, it: any) => s + (Number(it.amount) || 0), 0)
                                    const delta = Math.round((finalTotal - sumNow) * 100) / 100
                                    if (Math.abs(delta) >= 0.01 && items.length > 0) {
                                      const last = { ...items[items.length - 1] }
                                      last.amount = Math.round((Number(last.amount) + delta) * 100) / 100
                                      last.unitPrice = last.quantity > 0 ? Math.round((last.amount / last.quantity) * 100) / 100 : last.unitPrice
                                      items[items.length - 1] = last
                                    }
                                  }
                                }
                                setSelectedInvoice({ ...inv, lineItems: items })
                                setShowInvoiceLineItemsModal(true)
                              }}
                            >
                              View Line Items ({count})
                            </Button>
                          )
                        }
                        return null
                      })()}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-xs"
                        onClick={async () => {
                          setSelectedInvoice(inv)
                          // Fetch quotation to get terms
                          try {
                            const res = await fetch(`/api/quotations/${inv.quotationId}`)
                            if (res.ok) {
                              const data = await res.json()
                              setInvoiceTerms(data.quotation?.terms || null)
                            } else {
                              setInvoiceTerms(null)
                            }
                          } catch {
                            setInvoiceTerms(null)
                          }
                          setShowInvoiceTermsModal(true)
                        }}
                      >
                        View Terms
                      </Button>
                      {(() => {
                        // Check admin's decision from statusLog
                        const adminLog = Array.isArray(inv.statusLog)
                          ? inv.statusLog.findLast((log: any) => log.byRole === 'admin')
                          : null;
                        
                        if (adminLog?.status === 'accepted') {
                          return (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-green-700 bg-green-100 border border-green-200 px-2 py-1 rounded text-xs font-medium">
                                <Check className="h-4 w-4" /> Approved
                              </span>
                              <PreviewInvoiceButton invoice={inv} />
                              <DownloadInvoiceButton invoice={inv} />
                            </div>
                          );
                        } else if (adminLog?.status === 'rejected') {
                          return (
                            <span className="inline-flex items-center gap-1 text-red-700 bg-red-100 border border-red-200 px-2 py-1 rounded text-xs font-medium">
                              <X className="h-4 w-4" /> Rejected
                            </span>
                          );
                        } else {
                          // No admin decision yet, show Accept/Reject buttons
                          return (
                            <>
                              <Button onClick={() => openInvoiceConfirm(inv._id, "accepted", inv.clientName)} className="bg-primary text-primary-foreground">
                                Accept
                              </Button>
                              <Button variant="outline" onClick={() => openInvoiceConfirm(inv._id, "rejected", inv.clientName)}>
                                Reject
                              </Button>
                            </>
                          );
                        }
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 border rounded-lg">
              <div className="text-muted-foreground mb-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto h-12 w-12">
                  <path d="M21 15V6"></path>
                  <path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"></path>
                  <path d="M12 12H3"></path>
                  <path d="M16 6H3"></path>
                  <path d="M12 18H3"></path>
                </svg>
              </div>
              <h3 className="text-lg font-medium">No invoices found</h3>
              <p className="text-sm text-muted-foreground">No invoices have been created yet</p>
            </div>
          )}
        </div>
      </CardContent>

      {/* Invoice Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingInvoiceAction?.status === 'accepted' ? 'Approve' : 'Reject'} Invoice
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to {pendingInvoiceAction?.status === 'accepted' ? 'approve' : 'reject'} this invoice
              {pendingInvoiceAction?.clientName ? (
                <> for <strong>{pendingInvoiceAction.clientName}</strong>?</>
              ) : (
                '?' as any
              )}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This action will be recorded and cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant={pendingInvoiceAction?.status === 'accepted' ? 'default' : 'destructive'}
              onClick={confirmInvoiceStatusChange}
            >
              {pendingInvoiceAction?.status === 'accepted' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Invoice Line Items Modal */}
      <Dialog open={showInvoiceLineItemsModal} onOpenChange={setShowInvoiceLineItemsModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Invoice Line Items - {selectedInvoice?.clientName}
            </DialogTitle>
          </DialogHeader>
          <div className="text-right font-semibold mb-2">
            Final Invoice Amount: {getCurrencySymbol(selectedInvoice?.currency)}{(
              (selectedInvoice?.amount != null
                ? Number(selectedInvoice.amount)
                : (selectedInvoice?.lineItems || []).reduce((sum: number, it: any) => sum + (Number(it.amount) || 0), 0))
            ).toFixed(2)}
          </div>
          {selectedInvoice?.lineItems && selectedInvoice.lineItems.length > 0 ? (
            <div className="space-y-4">
              <div className="grid gap-4">
                {selectedInvoice.lineItems.map((item: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-semibold text-base">{item.name || item.description}</h4>
                        {item.name && item.description && (
                          <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Quantity</h4>
                          <p className="text-sm">{item.quantity}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Unit Price</h4>
                          <p className="text-sm">{getCurrencySymbol(selectedInvoice.currency)}{(item.unitPrice || 0).toFixed(2)}</p>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm text-muted-foreground">Amount</h4>
                          <p className="text-sm font-semibold">{getCurrencySymbol(selectedInvoice.currency)}{(item.amount || 0).toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t pt-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Total:</span>
                    <span>{getCurrencySymbol(selectedInvoice.currency)}{selectedInvoice.lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No line items found for this invoice.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Invoice Terms Modal */}
      <Dialog open={showInvoiceTermsModal} onOpenChange={setShowInvoiceTermsModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Terms & Conditions - {selectedInvoice?.clientName}
            </DialogTitle>
          </DialogHeader>
          {invoiceTerms ? (
            <div className="space-y-4">
              <div className="border rounded-lg p-4">
                <div className="whitespace-pre-line text-sm leading-relaxed">
                  {invoiceTerms}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No terms found for this invoice.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function ReceiptsSection() {
  const { data: rData, mutate: mR } = useSWR("/api/receipts", fetcher)
  const [selectedTab, setSelectedTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null)
  const [showItemsDialog, setShowItemsDialog] = useState(false)
  const [showPaymentHistoryDialog, setShowPaymentHistoryDialog] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<{id: string, status: 'approved' | 'rejected', clientName?: string} | null>(null)
  const [searchTerm, setSearchTerm] = useState("")

  const filteredReceipts = useMemo(() => {
    if (!rData?.receipts) return []
    
    // Group receipts by invoice ID and keep only the latest one per invoice
    const receiptsByInvoice = new Map()
    rData.receipts.forEach((r: any) => {
      const invoiceId = r.invoiceId?._id || r.invoiceId
      if (!receiptsByInvoice.has(invoiceId)) {
        receiptsByInvoice.set(invoiceId, r)
      } else {
        // Keep the receipt with the latest updatedAt or createdAt
        const existing = receiptsByInvoice.get(invoiceId)
        const existingDate = new Date(existing.updatedAt || existing.createdAt)
        const currentDate = new Date(r.updatedAt || r.createdAt)
        if (currentDate > existingDate) {
          receiptsByInvoice.set(invoiceId, r)
        }
      }
    })
    
    // Convert map back to array and apply filters
    return Array.from(receiptsByInvoice.values()).filter((r: any) => {
      if (!r.invoiceId) return false

      const matchesTab = selectedTab === 'all' || r.status === selectedTab
      if (!matchesTab) return false

      const term = searchTerm.trim().toLowerCase()
      if (!term) return true

      const invoice = r.invoiceId || {}
      // Generate fallback numbers if not present
      const receiptNumber = r.receiptNumber || `REC${r._id?.slice(-6).toUpperCase()}`
      const invoiceNumber = invoice.invoiceNumber || `INV${invoice._id?.slice(-6).toUpperCase()}`
      const searchable = [
        receiptNumber,
        invoiceNumber,
        invoice.clientName,
        invoice.clientEmail,
        invoice.clientPhone
      ].filter(Boolean)

      return searchable.some((value: any) => String(value).toLowerCase().includes(term))
    })
  }, [rData, selectedTab, searchTerm])

  function handleReceiptAction(id: string, status: 'approved' | 'rejected', clientName?: string) {
    setPendingAction({ id, status, clientName })
    setShowConfirmDialog(true)
  }

  async function confirmReceiptAction() {
    if (!pendingAction) return
    
    try {
      const response = await fetch(`/api/receipts/${pendingAction.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: pendingAction.status }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to update receipt status')
      }
      
      mR()
      setShowConfirmDialog(false)
      setPendingAction(null)
    } catch (error) {
      console.error('Error updating receipt status:', error)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>Payment Receipts</CardTitle>
            <div className="text-sm text-muted-foreground">
              {filteredReceipts.length} receipt(s) found
            </div>
          </div>
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3 w-full md:w-auto">
            <div className="relative w-full md:w-72">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search receipts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
            <div className="flex space-x-1 justify-end">
              <Button
                variant={selectedTab === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTab('all')}
              >
                All
              </Button>
              <Button
                variant={selectedTab === 'pending' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTab('pending')}
              >
                Pending
              </Button>
              <Button
                variant={selectedTab === 'approved' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTab('approved')}
              >
                Approved
              </Button>
              <Button
                variant={selectedTab === 'rejected' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTab('rejected')}
              >
                Rejected
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {filteredReceipts.length > 0 ? (
            filteredReceipts.map((r: any) => {
              const invoice = r.invoiceId
              if (!invoice) return null // Skip if invoice not found
              
              const issuedDate = new Date(r.issuedAt)
              const formattedDate = issuedDate.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
              
              const statusColors = {
                pending: { bg: 'bg-yellow-100', text: 'text-yellow-800' },
                approved: { bg: 'bg-green-100', text: 'text-green-800' },
                rejected: { bg: 'bg-red-100', text: 'text-red-800' }
              }
              
              const status = r.status || 'pending'
              const { bg, text } = statusColors[status as keyof typeof statusColors] || statusColors.pending
              
              // Get creator name (either from populated employeeId or fallback to issuedBy)
              const creatorName = invoice.employeeId?.name || r.issuedBy?.name || 'Unknown'
              
              // Console log currency information
              // Always use invoice currency first, then receipt, then quotation, then default to USD
  const finalCurrency = invoice.currency || r.currency || invoice.quotationId?.currency || 'USD'
              console.log('Receipt Currency Info:', {
                receiptId: r._id,
                receiptNumber: r.receiptNumber,
                clientName: invoice.clientName,
                receiptCurrency: r.currency,
                invoiceCurrency: invoice.currency,
                quotationCurrency: invoice.quotationId?.currency,
                finalCurrency: finalCurrency,
                fullInvoice: invoice,
                fullReceipt: r
              })
              
              return (
                <div key={r._id} className="border rounded-lg overflow-hidden shadow-sm hover:shadow transition-shadow">
                  <div className="p-6">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-xl font-semibold">{invoice.clientName}</h3>
                            {(() => {
                              const receiptTag = r.receiptNumber || (r._id ? `REC${r._id.slice(-6).toUpperCase()}` : null)
                              return receiptTag ? (
                                <span className="text-xs font-medium tracking-wide uppercase bg-primary/10 text-primary px-2 py-0.5 rounded">
                                  {receiptTag}
                                </span>
                              ) : null
                            })()}
                            {(() => {
                              const invoiceTag = invoice.invoiceNumber || (invoice._id ? `INV${invoice._id.slice(-6).toUpperCase()}` : null)
                              return invoiceTag ? (
                                <span className="text-xs font-medium tracking-wide uppercase bg-muted text-muted-foreground px-2 py-0.5 rounded">
                                  {invoiceTag}
                                </span>
                              ) : null
                            })()}
                          </div>
                          <div className="flex items-center gap-3 flex-wrap text-sm text-muted-foreground mt-1">
                            {invoice.clientPhone && (
                              <span>{invoice.clientPhone}</span>
                            )}
                            {invoice.clientEmail && (
                              <span>• {invoice.clientEmail}</span>
                            )}
                            {invoice.clientAddress && (
                              <span>• {invoice.clientAddress}</span>
                            )}
                          </div>
                          <div className="flex gap-2 mt-2">
                            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                              r.tlApproved ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-gray-100 text-gray-600'
                            }`}>
                              Business TL: {r.tlApproved ? 'Approved ✓' : 'Pending'}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                              r.adminApproved ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                            }`}>
                              Admin: {r.adminApproved ? 'Approved ✓' : 'Pending'}
                            </span>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                          <div>
                            <p className="text-sm text-muted-foreground">Issued Date</p>
                            <p className="font-medium">{formattedDate}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Issued By</p>
                            <p className="font-medium">{creatorName}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Payment Method</p>
                            <p className="font-medium">{r.paymentMethod || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Total Amount</p>
                            <p className="font-medium">
                              {getCurrencySymbol(finalCurrency)}{(invoice.amount || 0).toLocaleString('en-US', { 
                                minimumFractionDigits: 2, 
                                maximumFractionDigits: 2 
                              })}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Amount Paid</p>
                            <p className="font-medium text-green-600">
                              {getCurrencySymbol(finalCurrency)}{(r.paymentAmount || 0).toLocaleString('en-US', { 
                                minimumFractionDigits: 2, 
                                maximumFractionDigits: 2 
                              })}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Amount Pending</p>
                            <p className="font-medium text-orange-600">
                              {getCurrencySymbol(finalCurrency)}{((invoice.amount || 0) - (r.paymentAmount || 0)).toLocaleString('en-US', { 
                                minimumFractionDigits: 2, 
                                maximumFractionDigits: 2 
                              })}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Payment Status</p>
                            <div className="flex items-center gap-2">
                              {(invoice.amount || 0) - (r.paymentAmount || 0) === 0 ? (
                                <>
                                  <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                  <p className="font-medium text-green-600">Completed</p>
                                </>
                              ) : (
                                <>
                                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                  <p className="font-medium text-blue-600">Pending</p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <div className="mt-4 flex gap-2">
                          {Array.isArray(invoice.lineItems) && invoice.lineItems.length > 0 && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-sm"
                              onClick={() => {
                                setSelectedReceipt({ ...r, invoice })
                                setShowItemsDialog(true)
                              }}
                            >
                              View Items ({invoice.lineItems.length})
                            </Button>
                          )}
                          
                          {(r.paymentAmount && r.paymentAmount > 0) && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-sm"
                              onClick={() => {
                                setSelectedReceipt({ ...r, invoice })
                                setShowPaymentHistoryDialog(true)
                              }}
                            >
                              Payment History ({r.paymentHistory?.length || 1})
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end gap-2">
                        {/* Show preview and download buttons when both approved */}
                        {r.tlApproved && r.adminApproved && (
                          <div className="flex gap-2">
                            <PreviewReceiptButton 
                              invoice={{
                                ...invoice,
                                paymentMethod: r.paymentMethod,
                                paymentAmount: r.paymentAmount,
                                paymentAt: r.issuedAt
                              }}
                              receipt={r}
                            />
                            <DownloadReceiptButton 
                              invoice={{
                                ...invoice,
                                paymentMethod: r.paymentMethod,
                                paymentAmount: r.paymentAmount,
                                paymentAt: r.issuedAt
                              }}
                              receipt={r}
                            />
                          </div>
                        )}
                        
                        {/* Show approve/reject buttons if admin hasn't approved yet */}
                        {!r.adminApproved && status !== 'rejected' && (
                          <div className="flex gap-2 mt-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => handleReceiptAction(r._id, 'rejected', invoice.clientName)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              Reject
                            </Button>
                            <Button 
                              size="sm" 
                              onClick={() => handleReceiptAction(r._id, 'approved', invoice.clientName)}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              Approve (Admin)
                            </Button>
                          </div>
                        )}
                        
                        {/* Show status messages after admin action */}
                        {r.adminApproved && !r.tlApproved && (
                          <span className="text-sm text-blue-600">⏳ Awaiting TL Approval</span>
                        )}
                        
                        {r.adminApproved && r.tlApproved && (
                          <span className="text-sm text-green-600 font-medium">✓ Fully Approved</span>
                        )}
                        
                        {status === 'rejected' && (
                          <span className="text-sm text-red-600 font-medium">✗ Rejected</span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-muted/50 px-6 py-3 text-sm text-muted-foreground border-t">
                    <div className="flex justify-end items-center">
                      <span>Last updated: {new Date(r.updatedAt || r.issuedAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="text-center py-16 border-2 border-dashed rounded-lg">
              <div className="mx-auto w-16 h-16 flex items-center justify-center rounded-full bg-muted mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
                  <path d="M21 11V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" />
                  <path d="m12 12 4 4 6-6" />
                  <path d="m16 8 2-2 2 2" />
                </svg>
              </div>
              <h3 className="text-lg font-medium mb-1">No payment receipts found</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {selectedTab === 'pending' 
                  ? 'No pending receipts awaiting approval.'
                  : 'No receipts match the selected filter.'}
              </p>
            </div>
          )}
        </div>
      </CardContent>

      {/* Receipt Line Items Dialog */}
      <Dialog open={showItemsDialog} onOpenChange={setShowItemsDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Invoice Line Items - {selectedReceipt?.invoice?.clientName}
            </DialogTitle>
          </DialogHeader>
          
          {selectedReceipt?.invoice?.lineItems && selectedReceipt.invoice.lineItems.length > 0 ? (
            <div className="space-y-4">
              <div className="grid gap-4">
                {selectedReceipt.invoice.lineItems.map((item: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4">
                    {item.name && (
                      <h3 className="font-semibold text-base mb-2">{item.name}</h3>
                    )}
                    {item.description && (
                      <p className="text-sm text-muted-foreground mb-3">{item.description}</p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <h4 className="font-medium text-sm text-muted-foreground">Quantity</h4>
                        <p className="text-sm">{item.quantity}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-muted-foreground">Unit Price</h4>
                        <p className="text-sm">{getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}{item.unitPrice?.toFixed(2)}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-muted-foreground">Amount</h4>
                        <p className="text-sm font-semibold">{getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}{item.amount?.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="border-t pt-4">
                <div className="flex justify-between font-semibold">
                  <span>Total:</span>
                  <span>
                    {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}
                    {selectedReceipt.invoice.lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No line items found for this receipt.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment History Dialog */}
      <Dialog open={showPaymentHistoryDialog} onOpenChange={setShowPaymentHistoryDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Payment History - {selectedReceipt?.invoice?.clientName}
            </DialogTitle>
          </DialogHeader>
          
          {((selectedReceipt?.paymentHistory && selectedReceipt.paymentHistory.length > 0) || selectedReceipt?.paymentAmount > 0) ? (
            <div className="space-y-4">
              <div className="grid gap-3">
                {(selectedReceipt.paymentHistory && selectedReceipt.paymentHistory.length > 0 ? selectedReceipt.paymentHistory : [{
                  paymentMethod: selectedReceipt.paymentMethod || 'N/A',
                  paymentAmount: selectedReceipt.paymentAmount || 0,
                  paidAt: selectedReceipt.issuedAt || new Date()
                }]).map((payment: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4 bg-muted/30">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-semibold text-sm">Payment {index + 1}</h4>
                        <p className="text-xs text-muted-foreground">
                          {new Date(payment.paidAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-green-600">
                          {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}{payment.paymentAmount?.toLocaleString('en-US', { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Method:</span>
                      <span className="font-medium">{payment.paymentMethod}</span>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="border-t pt-4">
                <div className="flex justify-between items-center font-semibold text-lg">
                  <span>Total Paid:</span>
                  <span className="text-green-600">
                    {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}{(selectedReceipt.paymentHistory && selectedReceipt.paymentHistory.length > 0 
                      ? selectedReceipt.paymentHistory.reduce((sum: number, p: any) => sum + (p.paymentAmount || 0), 0)
                      : selectedReceipt.paymentAmount || 0
                    ).toLocaleString('en-US', { 
                      minimumFractionDigits: 2, 
                      maximumFractionDigits: 2 
                    })}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-2 text-sm text-muted-foreground">
                  <span>Invoice Total:</span>
                  <span>
                    {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}{selectedReceipt?.invoice?.amount?.toLocaleString('en-US', { 
                      minimumFractionDigits: 2, 
                      maximumFractionDigits: 2 
                    })}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No payment history found.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Approve/Reject */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.status === 'approved' ? 'Approve Payment Receipt?' : 'Reject Payment Receipt?'}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                {pendingAction?.status === 'approved' ? (
                  <>
                    <p>Are you sure you want to approve this payment receipt for <strong>{pendingAction?.clientName}</strong>?</p>
                    {pendingAction && (
                      <p className="mt-2 text-sm">
                        This will mark the receipt as approved by Admin.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p>Are you sure you want to reject this payment receipt for <strong>{pendingAction?.clientName}</strong>?</p>
                    {pendingAction && (
                      <p className="mt-2 text-sm text-red-600">
                        This action will reject the receipt immediately.
                      </p>
                    )}
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowConfirmDialog(false)
              setPendingAction(null)
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmReceiptAction}
              className={pendingAction?.status === 'approved' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
            >
              {pendingAction?.status === 'approved' ? 'Approve' : 'Reject'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
