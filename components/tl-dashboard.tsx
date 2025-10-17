"use client"

import useSWR from "swr"
import { useState, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DownloadQuotationButton, PreviewQuotationButton } from "@/components/QuotationPDF"
import { DownloadInvoiceButton, PreviewInvoiceButton } from "@/components/InvoicePDF"
import { PreviewReceiptButton, DownloadReceiptButton } from "@/components/ReceiptPDF"
const fetcher = (u: string) => fetch(u).then((r) => r.json())

const normalizeId = (value: any): string | undefined => {
  if (!value) return undefined
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    if ('_id' in value) return normalizeId((value as any)._id)
    if (typeof (value as any).toString === 'function') {
      const result = (value as any).toString()
      if (result && result !== '[object Object]') return result
    }
  }
  return String(value)
}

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

export default function TlDashboard() {
  const { data: qData, mutate: mQ } = useSWR("/api/quotations", fetcher)
  const { data: iData, mutate: mI } = useSWR("/api/invoices", fetcher)
  const { data: meData } = useSWR("/api/auth/me", fetcher)
  const [searchQuotations, setSearchQuotations] = useState("")
  const [searchInvoices, setSearchInvoices] = useState("")
  const [searchReceipts, setSearchReceipts] = useState("")
  const [selectedQuotation, setSelectedQuotation] = useState<any>(null)
  const [showLineItemsModal, setShowLineItemsModal] = useState(false)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<{id: string, type: 'quotation' | 'invoice', status: 'accepted' | 'rejected', clientName?: string} | null>(null)

  const currentUserId = normalizeId(meData?.user?._id)

  // Filtered quotations based on search
  const filteredQuotations = useMemo(() => {
    if (!qData?.quotations) return []
    if (!searchQuotations.trim()) return qData.quotations
    
    const search = searchQuotations.toLowerCase()
    return qData.quotations.filter((q: any) => {
      // Generate fallback quotation number if not present
      const quotationNumber = q.quotationNumber || `QUO${q._id?.slice(-6).toUpperCase()}`
      return (
        quotationNumber?.toLowerCase().includes(search) ||
        q.clientName?.toLowerCase().includes(search) ||
        q.subject?.toLowerCase().includes(search) ||
        q._id?.toLowerCase().includes(search)
      )
    })
  }, [qData, searchQuotations])

  // Filtered invoices based on search
  const filteredInvoices = useMemo(() => {
    if (!iData?.invoices) return []
    if (!searchInvoices.trim()) return iData.invoices
    
    const search = searchInvoices.toLowerCase()
    return iData.invoices.filter((inv: any) => {
      // Generate fallback invoice number if not present
      const invoiceNumber = inv.invoiceNumber || `INV${inv._id?.slice(-6).toUpperCase()}`
      return (
        invoiceNumber?.toLowerCase().includes(search) ||
        inv.clientName?.toLowerCase().includes(search) ||
        inv._id?.toLowerCase().includes(search)
      )
    })
  }, [iData, searchInvoices])

  const openConfirmDialog = (id: string, type: 'quotation' | 'invoice', status: 'accepted' | 'rejected', clientName?: string) => {
    setPendingAction({ id, type, status, clientName })
    setShowConfirmDialog(true)
  }

  async function confirmStatusChange() {
    if (!pendingAction) return
    
    const { id, type, status } = pendingAction
    setShowConfirmDialog(false)
    
    try {
      if (type === 'quotation') {
        await fetch(`/api/quotations/${id}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        })
        mQ()
      } else {
        await fetch(`/api/invoices/${id}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        })
        mI()
      }
    } catch (error) {
      console.error("Failed to update status:", error)
    } finally {
      setPendingAction(null)
    }
  }

  async function setQStatus(id: string, status: "accepted" | "rejected", clientName?: string) {
    openConfirmDialog(id, 'quotation', status, clientName)
  }
  async function setIStatus(id: string, status: "accepted" | "rejected", clientName?: string) {
    openConfirmDialog(id, 'invoice', status, clientName)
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
    <main className="p-6 grid gap-6">
      <Tabs defaultValue="quotations" className="space-y-4">
        <TabsList>
          <TabsTrigger value="quotations">Team Quotations</TabsTrigger>
          <TabsTrigger value="invoices">Team Invoices</TabsTrigger>
          <TabsTrigger value="receipts">Payment Receipts</TabsTrigger>
        </TabsList>

        <TabsContent value="quotations">
          <QuotationsSection 
            qData={{quotations: filteredQuotations}} 
            setQStatus={setQStatus} 
            handleViewTerms={handleViewTerms} 
            handleViewLineItems={handleViewLineItems}
            searchValue={searchQuotations}
            onSearchChange={setSearchQuotations}
            currentUserId={currentUserId}
          />
        </TabsContent>

        <TabsContent value="invoices">
          <InvoicesSection 
            iData={{invoices: filteredInvoices}} 
            setIStatus={setIStatus}
            searchValue={searchInvoices}
            onSearchChange={setSearchInvoices}
            currentUserId={currentUserId}
          />
        </TabsContent>

        <TabsContent value="receipts">
          <ReceiptsSection 
            searchValue={searchReceipts}
            onSearchChange={setSearchReceipts}
            currentUserId={currentUserId}
          />
        </TabsContent>
      </Tabs>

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

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.status === 'accepted' ? 'Approve' : 'Reject'} {pendingAction?.type === 'quotation' ? 'Quotation' : 'Invoice'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to {pendingAction?.status === 'accepted' ? 'approve' : 'reject'} this {pendingAction?.type}
              {pendingAction?.clientName ? (
                <> for <strong>{pendingAction.clientName}</strong>?</>
              ) : (
                '?' as any
              )}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This action will be recorded and cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-2">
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
    </main>
  )
}

function QuotationsSection({ qData, setQStatus, handleViewTerms, handleViewLineItems, searchValue, onSearchChange, currentUserId }: any) {
  return (
    <section className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Team Quotations</h2>
        <div className="relative w-64">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search quotations..."
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>
      {qData?.quotations?.length > 0 ? (
        qData.quotations.map((q: any) => (
          <div key={q._id} className="border rounded-lg overflow-hidden">
            <div className="bg-muted/50 p-3 border-b">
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
                      </span>
                    )}
                    <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                      <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Business TL</span>
                      <span className="font-medium text-foreground">{q.businessTl?.name ?? "Not assigned"}</span>
                      {q.businessTl?.department ? (
                        <span className="text-muted-foreground/80">({q.businessTl.department})</span>
                      ) : null}
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1">
                      <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Technical TL</span>
                      <span className="font-medium text-foreground">{q.technicalTl?.name ?? "Not assigned"}</span>
                      {q.technicalTl?.department ? (
                        <span className="text-muted-foreground/80">({q.technicalTl.department})</span>
                      ) : null}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(() => {
                    const businessTlId = normalizeId(q.businessTl?._id ?? q.businessTlId)
                    const technicalTlId = normalizeId(q.technicalTl?._id ?? q.technicalTlId)

                    const renderBadge = (label: string, decision: string | undefined) => {
                      if (decision === 'accepted' || decision === 'rejected') {
                        return (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            decision === 'accepted' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {label}: {decision === 'accepted' ? 'Approved' : 'Rejected'}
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
                        {businessTlId ? renderBadge('Business TL', q.businessTlDecision) : null}
                        {technicalTlId ? renderBadge('Technical TL', q.technicalTlDecision) : null}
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
                
                <div className="flex gap-2">
                  {(() => {
                    const businessTlId = normalizeId(q.businessTl?._id ?? q.businessTlId)
                    const technicalTlId = normalizeId(q.technicalTl?._id ?? q.technicalTlId)
                    const isBusinessTl = currentUserId && businessTlId === currentUserId
                    const isTechnicalTl = currentUserId && technicalTlId === currentUserId
                    const userDecision = isBusinessTl ? q.businessTlDecision : isTechnicalTl ? q.technicalTlDecision : undefined

                    if (!isBusinessTl && !isTechnicalTl) {
                      return null
                    }

                    if (userDecision === 'accepted' || userDecision === 'rejected') {
                      return (
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                          userDecision === 'accepted' 
                            ? 'text-green-700 bg-green-100 border border-green-200' 
                            : 'text-red-700 bg-red-100 border border-red-200'
                        }`}>
                          {userDecision === 'accepted' ? '✓ Approved' : '✗ Rejected'}
                        </span>
                      )
                    }

                    return (
                      <>
                        <Button onClick={() => setQStatus(q._id, "accepted", q.clientName)} className="bg-primary text-primary-foreground">
                          Accept
                        </Button>
                        <Button variant="outline" onClick={() => setQStatus(q._id, "rejected", q.clientName)}>
                          Reject
                        </Button>
                      </>
                    )
                  })()}
                  {q.adminAccepted && (
                    <>
                      <PreviewQuotationButton quotation={q} />
                      <DownloadQuotationButton quotation={q} />
                    </>
                  )}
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
    </section>
  )
}

function InvoicesSection({ iData, setIStatus, searchValue, onSearchChange, currentUserId }: any) {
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

  return (
    <section className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Team Invoices</h2>
        <div className="relative w-64">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search invoices..."
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>
      {iData?.invoices?.length > 0 ? (
        iData.invoices.map((inv: any) => (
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
                    const businessTlId = normalizeId(inv.businessTl?._id ?? inv.businessTlId)
                    const technicalTlId = normalizeId(inv.technicalTl?._id ?? inv.technicalTlId)

                    const renderBadge = (label: string, decision: string | undefined) => {
                      if (decision === 'accepted' || decision === 'rejected') {
                        return (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            decision === 'accepted' 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {label}: {decision === 'accepted' ? '✓ Approved' : '✗ Rejected'}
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
                        {businessTlId ? renderBadge('Business TL', inv.businessTlDecision) : null}
                        {technicalTlId ? renderBadge('Technical TL', inv.technicalTlDecision) : null}
                      </div>
                    )
                  })()}

                  {/* Admin Status */}
                  {(() => {
                    const adminLog = Array.isArray(inv.statusLog)
                      ? inv.statusLog.findLast((log: any) => log.byRole === 'admin')
                      : null;
                    
                    return (
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        adminLog?.status === 'accepted' 
                          ? 'bg-green-100 text-green-800' 
                          : adminLog?.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }`}>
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
                  Quotation: ${Number(inv.originalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Final: ${Number(inv.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Negotiation: {((inv.negotiatedAmount || 0) < 0 ? '-' : (inv.negotiatedAmount || 0) > 0 ? '+' : '')}${Math.abs(inv.negotiatedAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                    const businessTlId = normalizeId(inv.businessTl?._id ?? inv.businessTlId)
                    const technicalTlId = normalizeId(inv.technicalTl?._id ?? inv.technicalTlId)
                    const isBusinessTl = currentUserId && businessTlId === currentUserId
                    const isTechnicalTl = currentUserId && technicalTlId === currentUserId
                    const userDecision = isBusinessTl ? inv.businessTlDecision : isTechnicalTl ? inv.technicalTlDecision : undefined

                    if (!isBusinessTl && !isTechnicalTl) {
                      return null
                    }

                    const isAdminApproved = Array.isArray(inv.statusLog) &&
                      inv.statusLog.some((log: any) => log.byRole === 'admin' && log.status === 'accepted')

                    if (userDecision === 'accepted' || userDecision === 'rejected') {
                      return (
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                            userDecision === 'accepted'
                              ? 'text-green-700 bg-green-100 border border-green-200'
                              : 'text-red-700 bg-red-100 border border-red-200'
                          }`}>
                            {userDecision === 'accepted' ? '✓ Approved' : '✗ Rejected'}
                          </span>
                          {userDecision === 'accepted' && isAdminApproved && (
                            <>
                              <PreviewInvoiceButton invoice={inv} />
                              <DownloadInvoiceButton invoice={inv} />
                            </>
                          )}
                        </div>
                      )
                    }

                    return (
                      <div className="flex items-center gap-2">
                        <Button 
                          onClick={() => setIStatus(inv._id, "accepted", inv.clientName)} 
                          className="bg-primary text-primary-foreground"
                        >
                          Accept
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={() => setIStatus(inv._id, "rejected", inv.clientName)}
                        >
                          Reject
                        </Button>
                        {isAdminApproved && (
                          <>
                            <PreviewInvoiceButton invoice={inv} />
                            <DownloadInvoiceButton invoice={inv} />
                          </>
                        )}
                      </div>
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
          <h3 className="text-lg font-medium">No invoices found</h3>
          <p className="text-sm text-muted-foreground">No invoices have been created yet</p>
        </div>
      )}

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
    </section>
  )
}

function ReceiptsSection({ searchValue, onSearchChange, currentUserId }: any) {
  const { data: rData, mutate: mR } = useSWR("/api/receipts", fetcher)
  const [selectedTab, setSelectedTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null)
  const [showItemsDialog, setShowItemsDialog] = useState(false)
  const [showPaymentHistoryDialog, setShowPaymentHistoryDialog] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<{id: string, status: 'approved' | 'rejected', clientName?: string} | null>(null)

  // Filter receipts by status and search (receipts API already filters by team for TL)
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
      // Skip if invoice data is missing
      if (!r.invoiceId) return false
      
      // Apply status filter based on TL's perspective
      let statusMatch = false
      if (selectedTab === 'all') {
        statusMatch = true
      } else if (selectedTab === 'pending') {
        // Pending: TL hasn't approved yet
        statusMatch = !r.tlApproved && r.status !== 'rejected'
      } else if (selectedTab === 'approved') {
        // Approved: TL has approved (regardless of admin status)
        statusMatch = r.tlApproved
      } else if (selectedTab === 'rejected') {
        // Rejected: Receipt is rejected
        statusMatch = r.status === 'rejected'
      }
      
      // Apply search filter
      if (!searchValue?.trim()) return statusMatch
      
      const search = searchValue.toLowerCase()
      // Generate fallback numbers if not present
      const receiptNumber = r.receiptNumber || `REC${r._id?.slice(-6).toUpperCase()}`
      const invoice = r.invoiceId || {}
      const invoiceNumber = invoice.invoiceNumber || `INV${invoice._id?.slice(-6).toUpperCase()}`
      const searchMatch = 
        receiptNumber?.toLowerCase().includes(search) ||
        invoiceNumber?.toLowerCase().includes(search) ||
        invoice.clientName?.toLowerCase().includes(search) ||
        r._id?.toLowerCase().includes(search)
      
      return statusMatch && searchMatch
    })
  }, [rData, selectedTab, searchValue])

  function handleReceiptAction(id: string, status: 'approved' | 'rejected', clientName?: string) {
    setPendingAction({ id, status, clientName })
    setShowConfirmDialog(true)
  }

  async function confirmReceiptAction() {
    if (!pendingAction) return
    
    try {
      console.log('TL Updating receipt:', pendingAction)
      const response = await fetch(`/api/receipts/${pendingAction.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: pendingAction.status }),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error('API Error:', errorData)
        throw new Error(errorData.error || 'Failed to update receipt status')
      }
      
      const result = await response.json()
      console.log('Receipt updated successfully:', result)
      console.log('Full receipt object:', result.receipt)
      console.log('Updated receipt data:', {
        tlApproved: result.receipt?.tlApproved,
        adminApproved: result.receipt?.adminApproved,
        status: result.receipt?.status,
        currentStatus: result.receipt?.currentStatus
      })
      
      setShowConfirmDialog(false)
      setPendingAction(null)
      
      // Refresh data
      await mR()
      console.log('Data refreshed')
    } catch (error) {
      console.error('Error updating receipt status:', error)
      alert(`Failed to update receipt: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  if (!rData) {
    return (
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Team Receipts</h2>
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Team Payment Receipts</h2>
        <div className="flex items-center space-x-2">
          <div className="relative w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search receipts..."
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {filteredReceipts.length} receipt(s)
          </div>
          <div className="flex space-x-1">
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
      
      <div className="space-y-4">
        {filteredReceipts.length > 0 ? (
          filteredReceipts.map((r: any) => {
            const invoice = r.invoiceId
            if (!invoice) return null // Skip if invoice not populated
            
            // Debug: Log receipt data
            console.log('Receipt:', r.receiptNumber, {
              tlApproved: r.tlApproved,
              adminApproved: r.adminApproved,
              status: r.status
            })
            
            const issuedByName = r.issuedBy?.name || invoice.employeeId?.name || 'Team Member'
            
            // Console log currency information
            // Always use invoice currency first, then receipt, then quotation, then default to USD
            const finalCurrency = invoice.currency || r.currency || invoice.quotationId?.currency || 'USD'
            console.log('TL Receipt Currency Info:', {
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
            
            const issuedDate = new Date(r.issuedAt)
            const formattedDate = issuedDate.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
            
            return (
              <div key={r._id} className="border rounded-lg overflow-hidden shadow-sm hover:shadow transition-shadow">
                <div className="p-6">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="space-y-2 flex-1">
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
                        <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1 text-xs">
                          <span className="uppercase tracking-wide text-[10px] text-muted-foreground/70">Business TL</span>
                          <span className="font-medium text-foreground">{(r.businessTl?.name ?? invoice.businessTl?.name) ?? "Not assigned"}</span>
                          {((r.businessTl?.department ?? invoice.businessTl?.department)) ? (
                            <span className="text-muted-foreground/80">({(r.businessTl?.department ?? invoice.businessTl?.department)})</span>
                          ) : null}
                        </span>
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
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Issued Date</p>
                          <p className="font-medium">{formattedDate}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Issued By</p>
                          <p className="font-medium">{issuedByName}</p>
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
                      {/* Show approve/reject buttons only for assigned Business TL */}
                      {(() => {
                        const businessTlId = normalizeId(r.businessTl?._id ?? invoice.businessTl?._id ?? invoice.businessTlId)
                        const technicalTlId = normalizeId(r.technicalTl?._id ?? invoice.technicalTl?._id ?? invoice.technicalTlId)
                        const isBusinessTl = currentUserId && businessTlId && currentUserId === businessTlId
                        const isTechnicalTl = currentUserId && technicalTlId && currentUserId === technicalTlId

                        if (!isBusinessTl) {
                          return null
                        }

                        if (!r.tlApproved && r.status !== 'rejected') {
                          return (
                            <div className="flex gap-2">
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
                                Approve
                              </Button>
                            </div>
                          )
                        }

                        return null
                      })()}

                      {/* Additional context for non-business TLs */}
                      {(() => {
                        const businessTlId = normalizeId(r.businessTl?._id ?? invoice.businessTl?._id ?? invoice.businessTlId)
                        const technicalTlId = normalizeId(r.technicalTl?._id ?? invoice.technicalTl?._id ?? invoice.technicalTlId)
                        const isBusinessTl = currentUserId && businessTlId && currentUserId === businessTlId
                        const isTechnicalTl = currentUserId && technicalTlId && currentUserId === technicalTlId

                        if (isTechnicalTl && !isBusinessTl) {
                          if (!r.tlApproved && r.status !== 'rejected') {
                            return (
                              <span className="text-sm text-muted-foreground">
                                Awaiting business TL approval.
                              </span>
                            )
                          }
                        }

                        return null
                      })()}

                      {/* Status badges */}
                      {r.tlApproved && !r.adminApproved && (
                        <span className="text-sm text-blue-600">⏳ Awaiting Admin Approval</span>
                      )}

                      {r.tlApproved && r.adminApproved && (
                        <>
                          <span className="text-sm text-green-600 font-medium">✓ Fully Approved</span>
                          <div className="flex gap-2 mt-2">
                            <PreviewReceiptButton 
                              invoice={{
                                ...invoice,
                                paymentMethod: r.paymentMethod,
                                paymentAmount: r.paymentAmount,
                                paymentAt: r.issuedAt
                              }}
                              receipt={r}
                            />
                          </div>
                        </>
                      )}

                      {r.status === 'rejected' && (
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
          <div className="text-center py-12 border-2 border-dashed rounded-lg">
            <div className="mx-auto w-16 h-16 flex items-center justify-center rounded-full bg-muted mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
                <path d="M21 11V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"></path>
                <path d="m12 12 4 4 6-6"></path>
                <path d="m16 8 2-2 2 2"></path>
              </svg>
            </div>
            <h3 className="text-lg font-medium mb-1">No payment receipts found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {selectedTab === 'pending' 
                ? 'No pending receipts awaiting approval from your team.'
                : 'No receipts match the selected filter.'}
            </p>
          </div>
        )}
      </div>

      {/* Line Items Dialog */}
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
                        This will mark the receipt as approved by TL.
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
    </section>
  )
}
