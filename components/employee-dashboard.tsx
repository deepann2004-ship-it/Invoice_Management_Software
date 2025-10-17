"use client"

import type React from "react"

import useSWR from "swr"
import { useState, useMemo, useEffect } from "react"
import { format, addDays } from "date-fns"
import { Calendar as CalendarIcon, Plus, Trash2, X, Search } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { DownloadQuotationButton, PreviewQuotationButton, SendEmailQuotationButton } from "@/components/QuotationPDF"
import { DownloadReceiptButton, PreviewReceiptButton, SendEmailReceiptButton } from "@/components/ReceiptPDF"
import { DownloadInvoiceButton, PreviewInvoiceButton, SendEmailInvoiceButton } from "@/components/InvoicePDF"

const fetcher = (url: string) => fetch(url).then((r) => r.json())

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

const DEFAULT_TERMS = [
  "Delivery Timeline: Project deliverables will be provided within 4 business days from the date of receipt of the 50% advance payment.",
  "Terms & Conditions Access: For detailed Terms & Conditions, please scan the QR code provided in this quotation.",
  "Discount: The discount specified in this quotation shall be applicable only if all the products and/or services listed herein are billed together as a single order. Partial billing or selective purchase will render the discount void."
].join("\n\n");

export default function EmployeeDashboard() {
  const { data: qData, mutate: mutateQ } = useSWR("/api/quotations", fetcher, { revalidateOnFocus: false })
  const { data: iData, mutate: mutateI } = useSWR("/api/invoices", fetcher, { revalidateOnFocus: false })
  const { data: rData, mutate: mutateR } = useSWR("/api/receipts", fetcher, { revalidateOnFocus: false })
  const [activeTab, setActiveTab] = useState("raise")
  const [searchQuotations, setSearchQuotations] = useState("")
  const [searchInvoices, setSearchInvoices] = useState("")
  const [searchReceipts, setSearchReceipts] = useState("")
  const [quotationStatusFilter, setQuotationStatusFilter] = useState<'all' | 'tl-pending' | 'admin-pending' | 'email-sent' | 'email-not-sent' | 'invoice-created' | 'invoice-not-created'>('all')
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | 'tl-pending' | 'admin-pending' | 'email-sent' | 'email-not-sent' | 'payment-reported' | 'payment-not-reported'>('all')
  const [receiptStatusFilter, setReceiptStatusFilter] = useState<'all' | 'tl-pending' | 'admin-pending' | 'pending' | 'completed' | 'completed-email-sent' | 'completed-email-not-sent' | 'pending-email-sent' | 'pending-email-not-sent'>('all')
  const [form, setForm] = useState({
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    clientAddress: "",
    subject: "",
    dueDate: addDays(new Date(), 7),
    currency: "INR",
    lineItems: [{ name: "", description: "", quantity: 1, unitPrice: 0, amount: 0 }],
    discount: 0,
    taxRate: 0,
    notes: "",
    terms: DEFAULT_TERMS
  })
  const [creating, setCreating] = useState(false)
  const [showInvoiceDialog, setShowInvoiceDialog] = useState(false)
  const [currentQuotation, setCurrentQuotation] = useState<any>(null)
  const [invoiceForm, setInvoiceForm] = useState({
    lineItems: [] as Array<{
      name?: string
      description: string
      quantity: number
      unitPrice: number
      amount: number
      originalAmount: number
      negotiatedAmount: number
    }>,
    totalAmount: 0
  })
  const [isClient, setIsClient] = useState(false)
  const [selectedQuotation, setSelectedQuotation] = useState<any>(null)
  const [showLineItemsModal, setShowLineItemsModal] = useState(false)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [showInvoiceLineItemsModal, setShowInvoiceLineItemsModal] = useState(false)
  const [showInvoiceTermsModal, setShowInvoiceTermsModal] = useState(false)
  const [invoiceTerms, setInvoiceTerms] = useState<string | null>(null)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<any>(null)
  const [paymentForm, setPaymentForm] = useState({
    paymentMethod: "",
    paymentAmount: 0,
    paymentOption: 'full' as 'full' | 'half' | 'custom'
  })
  const [alertMessage, setAlertMessage] = useState<{type: 'success' | 'error', message: string} | null>(null)
  const [showDeleteQuotationDialog, setShowDeleteQuotationDialog] = useState(false)
  const [quotationToDelete, setQuotationToDelete] = useState<any>(null)
  const [showDeleteInvoiceDialog, setShowDeleteInvoiceDialog] = useState(false)
  const [invoiceToDelete, setInvoiceToDelete] = useState<any>(null)
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null)
  const [showReceiptItemsDialog, setShowReceiptItemsDialog] = useState(false)
  const [showPaymentHistoryDialog, setShowPaymentHistoryDialog] = useState(false)
  const [showCompletePaymentDialog, setShowCompletePaymentDialog] = useState(false)
  const [selectedReceiptForCompletion, setSelectedReceiptForCompletion] = useState<any>(null)
  const [completePaymentForm, setCompletePaymentForm] = useState({
    paymentMethod: "",
    paymentAmount: 0
  })
  const [showQuotationConfirmDialog, setShowQuotationConfirmDialog] = useState(false)
  const [pendingQuotationData, setPendingQuotationData] = useState<any>(null)
  const [discountEdited, setDiscountEdited] = useState(false)
  const [taxEdited, setTaxEdited] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlertMessage({ type, message })
    setTimeout(() => {
      setAlertMessage(null)
    }, 5000) // Auto-hide after 5 seconds
  }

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

  // Helper function to check if an invoice exists for a quotation
  const hasInvoiceForQuotation = (quotationId: string) => {
    return iData?.invoices?.some((inv: any) => inv.quotationId === quotationId) || false
  }

  // Filtered quotations based on search and status
  const filteredQuotations = useMemo(() => {
    if (!qData?.quotations) return []
    
    let filtered = qData.quotations
    
    // Apply status filter
    if (quotationStatusFilter !== 'all') {
      filtered = filtered.filter((q: any) => {
        const tlDecision = q.tlDecision || 'pending'
        const adminDecision = q.adminDecision || 'pending'
        const hasInvoice = iData?.invoices?.some((inv: any) => inv.quotationId === q._id)
        
        switch (quotationStatusFilter) {
          case 'tl-pending':
            return tlDecision === 'pending'
          case 'admin-pending':
            return tlDecision === 'accepted' && adminDecision === 'pending'
          case 'email-sent':
            return q.emailSent === true
          case 'email-not-sent':
            return !q.emailSent && adminDecision === 'accepted'
          case 'invoice-created':
            return hasInvoice
          case 'invoice-not-created':
            return !hasInvoice && adminDecision === 'accepted'
          default:
            return true
        }
      })
    }
    
    // Apply search filter
    if (searchQuotations.trim()) {
      const search = searchQuotations.toLowerCase()
      filtered = filtered.filter((q: any) => {
        // Generate fallback quotation number if not present
        const quotationNumber = q.quotationNumber || `QUO${q._id?.slice(-6).toUpperCase()}`
        return (
          quotationNumber?.toLowerCase().includes(search) ||
          q.clientName?.toLowerCase().includes(search) ||
          q.subject?.toLowerCase().includes(search) ||
          q._id?.toLowerCase().includes(search)
        )
      })
    }
    
    return filtered
  }, [qData, iData, searchQuotations, quotationStatusFilter])

  // Filtered invoices based on search and status
  const filteredInvoices = useMemo(() => {
    if (!iData?.invoices) return []
    
    let filtered = iData.invoices
    
    // Apply status filter
    if (invoiceStatusFilter !== 'all') {
      filtered = filtered.filter((inv: any) => {
        const tlLog = Array.isArray(inv.statusLog) 
          ? inv.statusLog.findLast((log: any) => log.byRole === 'tl')
          : null
        const adminLog = Array.isArray(inv.statusLog)
          ? inv.statusLog.findLast((log: any) => log.byRole === 'admin')
          : null
        
        const tlStatus = tlLog?.status || 'pending'
        const adminStatus = adminLog?.status || 'pending'
        
        switch (invoiceStatusFilter) {
          case 'tl-pending':
            return tlStatus === 'pending'
          case 'admin-pending':
            return tlStatus === 'accepted' && adminStatus === 'pending'
          case 'email-sent':
            return inv.emailSent === true
          case 'email-not-sent':
            return !inv.emailSent && adminStatus === 'accepted'
          case 'payment-reported':
            return inv.paymentReported === true
          case 'payment-not-reported':
            return !inv.paymentReported && adminStatus === 'accepted'
          default:
            return true
        }
      })
    }
    
    // Apply search filter
    if (searchInvoices.trim()) {
      const search = searchInvoices.toLowerCase()
      filtered = filtered.filter((inv: any) => {
        // Generate fallback invoice number if not present
        const invoiceNumber = inv.invoiceNumber || `INV${inv._id?.slice(-6).toUpperCase()}`
        
        // Find the quotation for this invoice
        const quotation = qData?.quotations?.find((q: any) => q._id === inv.quotationId)
        const quotationNumber = quotation?.quotationNumber || (inv.quotationId ? `QUO${inv.quotationId.slice(-6).toUpperCase()}` : '')
        
        return (
          invoiceNumber?.toLowerCase().includes(search) ||
          quotationNumber?.toLowerCase().includes(search) ||
          inv.clientName?.toLowerCase().includes(search) ||
          inv._id?.toLowerCase().includes(search)
        )
      })
    }
    
    return filtered
  }, [iData, qData, searchInvoices, invoiceStatusFilter])

  // Filtered receipts based on search and payment status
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
      // Find the corresponding invoice
      const invoice = iData?.invoices?.find((inv: any) => inv._id === r.invoiceId?._id || inv._id === r.invoiceId)
      if (!invoice) return false
      
      // Apply payment, email, and approval status filter
      let statusMatch = true
      const isPaymentCompleted = invoice.paymentAmount >= invoice.amount && invoice.paymentReported
      const isPaymentPending = !isPaymentCompleted
      const isEmailSent = r.emailSent === true
      const isTLApproved = r.tlApproved === true
      const isAdminApproved = r.adminApproved === true
      
      if (receiptStatusFilter !== 'all') {
        switch (receiptStatusFilter) {
          case 'tl-pending':
            statusMatch = !isTLApproved
            break
          case 'admin-pending':
            statusMatch = isTLApproved && !isAdminApproved
            break
          case 'pending':
            statusMatch = isPaymentPending
            break
          case 'completed':
            statusMatch = isPaymentCompleted
            break
          case 'completed-email-sent':
            statusMatch = isPaymentCompleted && isEmailSent
            break
          case 'completed-email-not-sent':
            statusMatch = isPaymentCompleted && !isEmailSent
            break
          case 'pending-email-sent':
            statusMatch = isPaymentPending && isEmailSent
            break
          case 'pending-email-not-sent':
            statusMatch = isPaymentPending && !isEmailSent
            break
          default:
            statusMatch = true
        }
      }
      
      // Apply search filter
      if (!searchReceipts.trim()) return statusMatch
      
      const search = searchReceipts.toLowerCase()
      // Generate fallback numbers if not present
      const receiptNumber = r.receiptNumber || `REC${r._id?.slice(-6).toUpperCase()}`
      const invoiceNumber = invoice.invoiceNumber || `INV${invoice._id?.slice(-6).toUpperCase()}`
      const searchMatch = 
        receiptNumber?.toLowerCase().includes(search) ||
        invoiceNumber?.toLowerCase().includes(search) ||
        r.invoiceId?.clientName?.toLowerCase().includes(search) ||
        invoice.clientName?.toLowerCase().includes(search) ||
        r._id?.toLowerCase().includes(search)
      
      return statusMatch && searchMatch
    })
  }, [rData, iData, searchReceipts, receiptStatusFilter])

  // Calculate amounts
  const subtotal = useMemo(() => {
    return form.lineItems.reduce((sum, item) => sum + item.amount, 0);
  }, [form.lineItems]);

  const taxAmount = useMemo(() => {
    return (subtotal - form.discount) * (form.taxRate / 100);
  }, [subtotal, form.discount, form.taxRate]);

  const total = useMemo(() => {
    return (subtotal - form.discount) + taxAmount;
  }, [subtotal, form.discount, taxAmount]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'discount') {
      setDiscountEdited(value !== '');
    }
    if (name === 'taxRate') {
      setTaxEdited(value !== '');
    }

    setForm(prev => ({
      ...prev,
      [name]: name === 'taxRate' || name === 'discount' ? Number(value) : value
    }));
  };

  const handleLineItemChange = (index: number, field: string, value: string | number) => {
    const newLineItems = [...form.lineItems];
    const item = { ...newLineItems[index] };
    
    if (field === 'quantity' || field === 'unitPrice') {
      const numValue = Number(value);
      (item as any)[field] = numValue;
      item.amount = item.quantity * item.unitPrice;
    } else {
      (item as any)[field] = value;
    }
    
    newLineItems[index] = item;
    setForm(prev => ({
      ...prev,
      lineItems: newLineItems
    }));
  };

  const addLineItem = () => {
    setForm(prev => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        { name: "", description: "", quantity: 1, unitPrice: 0, amount: 0 }
      ]
    }));
  };

  const removeLineItem = (index: number) => {
    if (form.lineItems.length <= 1) return;
    
    setForm(prev => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== index)
    }));
  };

  async function createQuotation(e: React.FormEvent) {
    e.preventDefault();
    
    // Validate form
    if (!form.clientName.trim() || !form.subject.trim() || !form.dueDate) {
      alert('Please fill in all required fields');
      return;
    }
    
    if (form.lineItems.some(item => !item.description.trim())) {
      alert('Please enter a description for all line items');
      return;
    }
    
    // Store the quotation data and show confirmation dialog
    const product = form.lineItems[0]?.description || '';
    setPendingQuotationData({
      clientName: form.clientName,
      clientPhone: form.clientPhone,
      clientEmail: form.clientEmail,
      clientAddress: form.clientAddress,
      subject: form.subject,
      dueDate: form.dueDate,
      product: product,
      amount: total,
      note: form.notes,
      currency: form.currency,
      lineItems: form.lineItems,
      discount: form.discount,
      taxRate: form.taxRate,
      terms: form.terms,
      subtotal: subtotal,
      taxAmount: taxAmount,
      total: total
    });
    setShowQuotationConfirmDialog(true);
  }

  async function confirmCreateQuotation() {
    if (!pendingQuotationData) return;
    
    setCreating(true);
    
    try {
      const response = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: pendingQuotationData.clientName,
          clientPhone: pendingQuotationData.clientPhone,
          clientEmail: pendingQuotationData.clientEmail,
          clientAddress: pendingQuotationData.clientAddress,
          subject: pendingQuotationData.subject,
          dueDate: pendingQuotationData.dueDate.toISOString(),
          product: pendingQuotationData.product,
          amount: pendingQuotationData.total,
          note: pendingQuotationData.note,
          currency: pendingQuotationData.currency,
          lineItems: pendingQuotationData.lineItems,
          discount: pendingQuotationData.discount,
          taxRate: pendingQuotationData.taxRate,
          terms: pendingQuotationData.terms
        }),
      });
      
      const responseData = await response.json();
      console.log('Received response:', JSON.stringify(responseData, null, 2));
      
      if (!response.ok) {
        throw new Error(responseData.message || 'Failed to create quotation');
      }
      
      // Reset form to initial state
      setForm({
        clientName: "",
        clientPhone: "",
        clientEmail: "",
        clientAddress: "",
        subject: "",
        dueDate: addDays(new Date(), 7),
        currency: "INR",
        lineItems: [{ name: "", description: "", quantity: 1, unitPrice: 0, amount: 0 }],
        discount: 0,
        taxRate: 0,
        notes: "",
        terms: DEFAULT_TERMS
      })
      setDiscountEdited(false)
      setTaxEdited(false)
      
      setShowQuotationConfirmDialog(false);
      setPendingQuotationData(null);
      showAlert('success', 'Quotation created successfully!');
      mutateQ();
    } catch (error) {
      console.error('Error creating quotation:', error);
      showAlert('error', 'Failed to create quotation. Please try again.');
    } finally {
      setCreating(false);
    }
  }
  const openInvoiceDialog = (quotation: any) => {
    setCurrentQuotation(quotation)

    const discount = Math.max(0, Number(quotation.discount) || 0)
    let discountApplied = false

    const lineItems = (quotation.lineItems || []).map((item: any) => {
      const baseAmount = Number(
        item.amount ?? (item.quantity ?? 0) * (item.unitPrice ?? 0)
      ) || 0

      let finalAmount = baseAmount
      if (!discountApplied && discount > 0 && baseAmount > 0) {
        finalAmount = Math.max(0, baseAmount - discount)
        discountApplied = true
      }

      const roundedBase = Number(baseAmount.toFixed(2))
      const roundedFinal = Number(finalAmount.toFixed(2))

      return {
        name: item.name,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: roundedFinal,
        originalAmount: roundedBase,
        negotiatedAmount: Number((roundedFinal - roundedBase).toFixed(2))
      }
    })

    const totalAmount = Number(
      lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0).toFixed(2)
    )

    setInvoiceForm({
      lineItems,
      totalAmount
    })
    setShowInvoiceDialog(true)
  }

  const handleInvoiceLineItemChange = (index: number, field: string, value: string | number) => {
    setInvoiceForm(prev => {
      const updatedItems = [...prev.lineItems];
      const item = { ...updatedItems[index] };
      
      if (field === 'amount') {
        const newAmount = typeof value === 'string' ? parseFloat(value) || 0 : value;
        item.amount = newAmount;
        item.negotiatedAmount = newAmount - item.originalAmount;
      }
      // Removed quantity change handler since it's now read-only
      
      updatedItems[index] = item;
      
      // Calculate new total
      const newTotal = updatedItems.reduce((sum, item) => sum + (item.amount || 0), 0);
      
      return {
        ...prev,
        lineItems: updatedItems,
        totalAmount: newTotal
      };
    });
  };

  const handleInvoiceInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // No longer needed as amounts are managed in the line items
  }

  async function createInvoice() {
    if (!currentQuotation) return
    
    // Check if an invoice already exists for this quotation
    const existingInvoice = iData?.invoices?.find((inv: any) => 
      inv.quotationId === currentQuotation._id
    )
    
    if (existingInvoice) {
      alert('An invoice already exists for this quotation.')
      setShowInvoiceDialog(false)
      return
    }
    
    try {
      // Calculate amounts from line items
      const totalAmount = invoiceForm.lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
      const originalAmount = invoiceForm.lineItems.reduce((sum, item) => sum + (item.originalAmount || 0), 0);
      const negotiatedAmount = totalAmount - originalAmount;
      
      const requestBody = { 
        quotationId: currentQuotation._id, 
        amount: totalAmount,
        negotiatedAmount: negotiatedAmount,
        originalAmount: originalAmount,
        lineItems: invoiceForm.lineItems
      };
      
      console.log('Creating invoice with data:', requestBody);
      
      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })
      
      const responseData = await response.json();
      console.log('API Response:', responseData);
      
      if (!response.ok) {
        throw new Error(
          responseData.error || 
          responseData.message || 
          `HTTP error! status: ${response.status}`
        );
      }
      
      setShowInvoiceDialog(false);
      await mutateI(); // Wait for the data to refresh
      showAlert('success', 'Invoice created successfully!');
    } catch (error: unknown) {
      console.error('Error creating invoice:', {
        error,
        currentQuotation,
        invoiceForm,
        timestamp: new Date().toISOString()
      });
      
      if (error instanceof Error) {
        alert(`Error: ${error.message}`);
      } else {
        alert('Failed to create invoice. Please check the console for more details.');
      }
    }
  }

  const openReportPaymentModal = (invoice: any) => {
    setSelectedInvoiceForPayment(invoice);
    setPaymentForm({
      paymentMethod: "",
      paymentAmount: invoice.amount || 0,
      paymentOption: 'full'
    });
    setShowPaymentDialog(true);
  };
  
  const handlePaymentOptionChange = (option: 'full' | 'half' | 'custom', amount: number) => {
    setPaymentForm(prev => ({
      ...prev,
      paymentOption: option,
      paymentAmount: amount
    }));
  };

  async function reportPayment() {
    if (!selectedInvoiceForPayment) return
    
    try {
      const response = await fetch(`/api/invoices/${selectedInvoiceForPayment._id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: paymentForm.paymentMethod,
          paymentAmount: paymentForm.paymentAmount
        })
      })
      
      if (response.ok) {
        setShowPaymentDialog(false)
        await Promise.all([mutateI(), mutateR()])
        showAlert('success', 'Payment reported successfully!')
      } else {
        const error = await response.json()
        showAlert('error', error.error || 'Failed to report payment')
      }
    } catch (error) {
      console.error('Error reporting payment:', error)
      showAlert('error', 'Failed to report payment')
    }
  }

  const openCompletePaymentDialog = (receipt: any, invoice: any) => {
    const pendingAmount = (invoice.amount || 0) - (receipt.paymentAmount || 0)
    setSelectedReceiptForCompletion({ receipt, invoice })
    setCompletePaymentForm({
      paymentMethod: receipt.paymentMethod || "",
      paymentAmount: pendingAmount
    })
    setShowCompletePaymentDialog(true)
  }

  async function completePayment() {
    if (!selectedReceiptForCompletion) return
    
    const { receipt, invoice } = selectedReceiptForCompletion
    
    try {
      // Update the existing receipt with the new payment
      const response = await fetch(`/api/receipts/${receipt._id}/complete-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: completePaymentForm.paymentMethod,
          paymentAmount: completePaymentForm.paymentAmount
        })
      })
      
      if (!response.ok) {
        const error = await response.json()
        showAlert('error', error.error || 'Failed to complete payment')
        return
      }

      setShowCompletePaymentDialog(false)
      setSelectedReceiptForCompletion(null)
      await Promise.all([mutateI(), mutateR()])
      showAlert('success', 'Payment completed successfully! Receipt updated and sent for re-approval.')
    } catch (error) {
      console.error('Error completing payment:', error)
      showAlert('error', 'Failed to complete payment')
    }
  }

  const openDeleteInvoiceDialog = (invoice: any) => {
    setInvoiceToDelete(invoice);
    setShowDeleteInvoiceDialog(true);
  }

  async function deleteInvoice() {
    if (!invoiceToDelete) return;
    
    try {
      const response = await fetch(`/api/invoices/${invoiceToDelete._id}`, { 
        method: "DELETE"
      });
      
      if (response.ok) {
        // Force re-fetch of both invoices and quotations to update the UI
        await Promise.all([mutateI(), mutateQ()]);
        showAlert('success', 'Invoice deleted successfully!');
      } else {
        const error = await response.text();
        console.error('Failed to delete invoice:', error);
        showAlert('error', 'Failed to delete invoice. ' + (error || 'Please try again.'));
      }
    } catch (error) {
      console.error('Error deleting invoice:', error);
      showAlert('error', 'An error occurred while deleting the invoice.');
    } finally {
      setShowDeleteInvoiceDialog(false);
      setInvoiceToDelete(null);
    }
  }

  const openDeleteQuotationDialog = (quotation: any) => {
    setQuotationToDelete(quotation)
    setShowDeleteQuotationDialog(true)
  }

  async function deleteQuotation() {
    if (!quotationToDelete) return
    
    try {
      await fetch(`/api/quotations/${quotationToDelete._id}`, { method: "DELETE" })
      setShowDeleteQuotationDialog(false)
      setQuotationToDelete(null)
      mutateQ()
      showAlert('success', 'Quotation deleted successfully!')
    } catch (error) {
      console.error('Error deleting quotation:', error)
      showAlert('error', 'Failed to delete quotation')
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
    <main className="p-6 grid gap-6">
      {/* Alert Message */}
      {alertMessage && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg max-w-md ${
          alertMessage.type === 'success' 
            ? 'bg-green-100 border border-green-200 text-green-800' 
            : 'bg-red-100 border border-red-200 text-red-800'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {alertMessage.type === 'success' ? (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
              <span className="font-medium">{alertMessage.message}</span>
            </div>
            <button
              onClick={() => setAlertMessage(null)}
              className="ml-4 text-current hover:opacity-70"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="raise">Raise Quotation</TabsTrigger>
          <TabsTrigger value="quotations">My Quotations</TabsTrigger>
          <TabsTrigger value="invoices">My Invoices</TabsTrigger>
          <TabsTrigger value="receipts">Payment Receipts</TabsTrigger>
        </TabsList>

        <TabsContent value="raise">
          <Card>
            <CardHeader className="space-y-1.5">
              <CardTitle>Create New Quotation</CardTitle>
              <CardDescription>Submit polished proposals faster with a streamlined quotation workflow.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={createQuotation}
                className="grid gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]"
              >
                <div className="space-y-6">
                  <section className="space-y-6 rounded-xl border bg-muted/30 p-6 shadow-sm backdrop-blur">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">Client Information</h3>
                      <p className="text-sm text-muted-foreground">
                        Capture the client's contact details for a personalized quotation.
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Client Name *</label>
                        <Input
                          placeholder="Client/Company Name"
                          name="clientName"
                          value={form.clientName}
                          onChange={handleInputChange}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Client Phone</label>
                        <Input
                          placeholder="Phone Number"
                          name="clientPhone"
                          value={form.clientPhone}
                          onChange={handleInputChange}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Client Email</label>
                        <Input
                          placeholder="Email Address"
                          name="clientEmail"
                          type="email"
                          value={form.clientEmail}
                          onChange={handleInputChange}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Client Address</label>
                        <Input
                          placeholder="Address"
                          name="clientAddress"
                          value={form.clientAddress}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-6 rounded-xl border bg-muted/30 p-6 shadow-sm backdrop-blur">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">Project Overview</h3>
                      <p className="text-sm text-muted-foreground">
                        Define the scope, timelines, and billing preferences.
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2 sm:col-span-2">
                        <label className="text-sm font-medium">Subject *</label>
                        <Input
                          placeholder="e.g., Website Development Project"
                          name="subject"
                          value={form.subject}
                          onChange={handleInputChange}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Due Date *</label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !form.dueDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {form.dueDate ? format(form.dueDate, "PPP") : <span>Pick a date</span>}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={form.dueDate}
                              onSelect={(date) => date && setForm(prev => ({ ...prev, dueDate: date }))}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="currency">Currency *</Label>
                        <Select value={form.currency} onValueChange={(value) => setForm({ ...form, currency: value })}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select currency" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="USD">USD - US Dollar ($)</SelectItem>
                            <SelectItem value="EUR">EUR - Euro (€)</SelectItem>
                            <SelectItem value="GBP">GBP - British Pound (£)</SelectItem>
                            <SelectItem value="INR">INR - Indian Rupee (₹)</SelectItem>
                            <SelectItem value="AED">AED - UAE Dirham (د.إ)</SelectItem>
                            <SelectItem value="SAR">SAR - Saudi Riyal (﷼)</SelectItem>
                            <SelectItem value="QAR">QAR - Qatari Riyal (ر.ق)</SelectItem>
                            <SelectItem value="KWD">KWD - Kuwaiti Dinar (د.ك)</SelectItem>
                            <SelectItem value="OMR">OMR - Omani Rial (ر.ع.)</SelectItem>
                            <SelectItem value="BHD">BHD - Bahraini Dinar (د.ب)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-5 rounded-xl border bg-muted/30 p-6 shadow-sm backdrop-blur">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold">Line Items *</h3>
                        <p className="text-sm text-muted-foreground">
                          Detail each deliverable with quantities and pricing.
                        </p>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                        <Plus className="mr-1 h-4 w-4" /> Add Item
                      </Button>
                    </div>

                    <div className="space-y-3">
                      {form.lineItems.map((item, index) => (
                        <div
                          key={index}
                          className="grid gap-3 rounded-xl border bg-background px-4 py-4 shadow-sm transition hover:shadow-md md:grid-cols-12"
                        >
                          <div className="space-y-2 md:col-span-12">
                            <label className="text-xs font-medium text-muted-foreground">Item Name *</label>
                            <Input
                              value={item.name}
                              onChange={(e) => handleLineItemChange(index, 'name', e.target.value)}
                              placeholder="e.g., Product A, Service B"
                              required
                              className="h-12 text-base"
                            />
                          </div>
                          <div className="space-y-2 md:col-span-12 md:pr-3">
                            <label className="text-xs font-medium text-muted-foreground">Description</label>
                            <Textarea
                              value={item.description}
                              onChange={(e) => handleLineItemChange(index, 'description', e.target.value)}
                              placeholder="Brief description (optional)"
                              rows={3}
                              className="resize-none text-base leading-relaxed md:min-h-[60px]"
                            />
                          </div>
                          <div className="space-y-2 md:col-span-3">
                            <label className="text-xs font-medium text-muted-foreground">Quantity</label>
                            <Input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleLineItemChange(index, 'quantity', parseInt(e.target.value) || 1)}
                              className="md:text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                          </div>
                          <div className="space-y-2 md:col-span-3">
                            <label className="text-xs font-medium text-muted-foreground">Unit Price</label>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0"
                              value={item.unitPrice === 0 ? "" : item.unitPrice}
                              onChange={(e) => handleLineItemChange(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                              className="md:text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                          </div>
                          <div className="space-y-2 md:col-span-4 md:flex md:flex-col md:items-start">
                            <span className="text-xs font-medium text-muted-foreground">Amount</span>
                            <div className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted px-3 text-sm font-medium md:w-full md:justify-end">
                              <span className="text-muted-foreground md:hidden">{getCurrencySymbol(form.currency)}</span>
                              <span className={item.amount === 0 ? "text-muted-foreground" : "text-foreground"}>
                                {getCurrencySymbol(form.currency)}{item.amount.toFixed(2)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center justify-end md:col-span-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeLineItem(index)}
                              disabled={form.lineItems.length === 1}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="space-y-6 xl:sticky xl:top-24 xl:h-fit">
                  <section className="space-y-4 rounded-xl border bg-background p-6 shadow-sm">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">Additional Details</h3>
                      <p className="text-sm text-muted-foreground">Share clarifying notes and engagement terms.</p>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Notes</label>
                        <Textarea
                          placeholder="Additional notes for the client"
                          name="notes"
                          value={form.notes}
                          onChange={handleInputChange}
                          rows={3}
                          className="resize-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Terms & Conditions</label>
                        <Textarea
                          name="terms"
                          value={form.terms}
                          onChange={handleInputChange}
                          rows={3}
                          className="resize-none"
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-5 rounded-xl border bg-background p-6 shadow-sm">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">Quotation Summary</h3>
                      <p className="text-sm text-muted-foreground">Review the pricing breakdown before sending.</p>
                    </div>
                    <div className="space-y-4 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span className="font-medium">{getCurrencySymbol(form.currency)}{subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <label htmlFor="discount" className="text-sm text-muted-foreground">Discount</label>
                        <div className="flex items-center justify-between gap-3">
                          <Input
                            id="discount"
                            type="number"
                            min="0"
                            step="0.01"
                            name="discount"
                            value={discountEdited ? form.discount : ''}
                            placeholder="0"
                            onChange={handleInputChange}
                            className="h-8 w-[120px] text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                          <span className="font-medium text-destructive">-{getCurrencySymbol(form.currency)}{form.discount.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <label htmlFor="taxRate" className="text-sm text-muted-foreground">Tax Rate (%)</label>
                        <div className="flex items-center justify-between gap-3">
                          <Input
                            id="taxRate"
                            type="number"
                            min="0"
                            step="0.1"
                            name="taxRate"
                            value={taxEdited ? form.taxRate : ''}
                            placeholder="0"
                            onChange={handleInputChange}
                            className="h-8 w-[96px] text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                          <span className="font-medium">{getCurrencySymbol(form.currency)}{taxAmount.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="border-t pt-4 text-base font-semibold">
                        <div className="flex items-center justify-between">
                          <span>Total</span>
                          <span>{getCurrencySymbol(form.currency)}{total.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" disabled={creating} className="sm:min-w-[140px]">
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={creating}
                      className="bg-primary text-primary-foreground sm:min-w-[180px]"
                    >
                      {creating ? "Creating Quotation..." : "Create Quotation"}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quotations">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center gap-4">
                <CardTitle>My Quotations</CardTitle>
                <div className="flex items-center gap-2">
                  <Select value={quotationStatusFilter} onValueChange={(value: any) => setQuotationStatusFilter(value)}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Quotations</SelectItem>
                      <SelectItem value="tl-pending">TL Pending</SelectItem>
                      <SelectItem value="admin-pending">Admin Pending</SelectItem>
                      <SelectItem value="email-sent">Email Sent</SelectItem>
                      <SelectItem value="email-not-sent">Email Not Sent</SelectItem>
                      <SelectItem value="invoice-created">Invoice Created</SelectItem>
                      <SelectItem value="invoice-not-created">Invoice Not Created</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative w-64">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search quotations..."
                      value={searchQuotations}
                      onChange={(e) => setSearchQuotations(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {(quotationStatusFilter !== 'all' || searchQuotations.trim()) && (
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    Showing {filteredQuotations.length} of {qData?.quotations?.length || 0} quotations
                  </div>
                  {(quotationStatusFilter !== 'all' || searchQuotations.trim()) && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        setQuotationStatusFilter('all')
                        setSearchQuotations('')
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              )}
              <div className="space-y-4">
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
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                              {(q.emailSent || (q as any).emailSent) && (
                                <span className="px-3 py-1.5 rounded-full text-sm font-semibold flex items-center bg-black text-green-500 border-2 border-green-500 -ml-1">
                                  <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                  </svg>
                                  Email Sent
                                </span>
                              )}
                              {(() => {
                                const businessTlId = normalizeId(q.businessTl?._id ?? q.businessTlId)
                                const technicalTlId = normalizeId(q.technicalTl?._id ?? q.technicalTlId)
                                const logs = Array.isArray(q.statusLog) ? q.statusLog.slice().reverse() : []
                                const businessLog = logs.find((log: any) => log.byRole === 'tl' && normalizeId(log.byUser) === businessTlId)
                                const technicalLog = logs.find((log: any) => log.byRole === 'tl' && normalizeId(log.byUser) === technicalTlId)

                                const renderBadge = (label: string, log: any) => {
                                  const status = log?.status
                                  if (status === 'accepted' || status === 'rejected') {
                                    return (
                                      <span className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center ${
                                        status === 'accepted' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                      }`}>
                                        <span className={`w-2 h-2 rounded-full mr-1.5 ${
                                          status === 'accepted' ? 'bg-green-500' : 'bg-red-500'
                                        }`}></span>
                                        {label}: {status === 'accepted' ? 'Approved' : 'Rejected'}
                                      </span>
                                    )
                                  }
                                  return (
                                    <span className="px-3 py-1.5 rounded-full text-xs font-medium flex items-center bg-yellow-100 text-yellow-800">
                                      <span className="w-2 h-2 rounded-full mr-1.5 bg-yellow-500"></span>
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
                                    <span className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center bg-blue-100 text-blue-800`}>
                                      <span className={`w-2 h-2 rounded-full mr-1.5 bg-blue-500`}></span>
                                      Approved by Admin
                                    </span>
                                  )
                                }
                                if (adminDecision === 'rejected') {
                                  return (
                                    <span className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center bg-red-100 text-red-800`}>
                                      <span className={`w-2 h-2 rounded-full mr-1.5 bg-red-500`}></span>
                                      Rejected by Admin
                                    </span>
                                  )
                                }
                                return (
                                  <span className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center bg-gray-100 text-gray-800`}>
                                    <span className={`w-2 h-2 rounded-full mr-1.5 bg-gray-500`}></span>
                                    Awaiting Admin Approval
                                  </span>
                                )
                              })()}
                            </div>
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
                            {(() => { const adminDecision = (q as any).adminDecision || (q.adminAccepted === true ? 'accepted' : 'pending'); return adminDecision === 'accepted' && !hasInvoiceForQuotation(q._id) })() && (
                              <Button 
                                size="sm" 
                                onClick={() => openInvoiceDialog(q)}
                                className="bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 text-xs"
                              >
                                <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                Create Invoice
                              </Button>
                            )}
                            {(() => { const adminDecision = (q as any).adminDecision || (q.adminAccepted === true ? 'accepted' : 'pending'); return adminDecision === 'accepted' })() && (
                              <>
                                <PreviewQuotationButton quotation={q} />
                                <DownloadQuotationButton quotation={q} />
                                <SendEmailQuotationButton 
                                  quotation={q} 
                                  onEmailSent={() => mutateQ()}
                                />
                              </>
                            )}
                            {(() => { const adminDecision = (q as any).adminDecision || (q.adminAccepted === true ? 'accepted' : 'pending'); return adminDecision === 'accepted' && hasInvoiceForQuotation(q._id) })() && (
                              <div className="flex items-center bg-green-50 text-green-700 text-xs font-medium px-3 py-1.5 rounded-full border border-green-100">
                                <svg className="w-3.5 h-3.5 mr-1.5 text-green-500" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                                Invoice Created
                              </div>
                            )}
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => openDeleteQuotationDialog(q)}
                              className="text-destructive border-destructive hover:bg-destructive/10"
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 border-2 border-dashed rounded-xl bg-muted/30">
                    <div className="mx-auto h-16 w-16 text-muted-foreground mb-4">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-full w-full">
                        <path d="M21 15V6"></path>
                        <path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"></path>
                        <path d="M12 12H3"></path>
                        <path d="M16 6H3"></path>
                        <path d="M12 18H3"></path>
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-1">No quotations found</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">You haven't created any quotations yet. Get started by creating your first quotation.</p>
                    <Button 
                      className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-6"
                      onClick={() => setActiveTab("raise")}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Create Quotation
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center gap-4">
                <CardTitle>My Invoices</CardTitle>
                <div className="flex items-center gap-2">
                  <Select value={invoiceStatusFilter} onValueChange={(value: any) => setInvoiceStatusFilter(value)}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Invoices</SelectItem>
                      <SelectItem value="tl-pending">TL Pending</SelectItem>
                      <SelectItem value="admin-pending">Admin Pending</SelectItem>
                      <SelectItem value="email-sent">Email Sent</SelectItem>
                      <SelectItem value="email-not-sent">Email Not Sent</SelectItem>
                      <SelectItem value="payment-reported">Payment Reported</SelectItem>
                      <SelectItem value="payment-not-reported">Payment Not Reported</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative w-64">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search invoices..."
                      value={searchInvoices}
                      onChange={(e) => setSearchInvoices(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {(invoiceStatusFilter !== 'all' || searchInvoices.trim()) && (
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    Showing {filteredInvoices.length} of {iData?.invoices?.length || 0} invoices
                  </div>
                  {(invoiceStatusFilter !== 'all' || searchInvoices.trim()) && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        setInvoiceStatusFilter('all')
                        setSearchInvoices('')
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              )}
              <div className="space-y-4">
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
                                const quotation = qData?.quotations?.find((q: any) => q._id === inv.quotationId)
                                const quotationTag = quotation?.quotationNumber || (inv.quotationId ? `QUO${inv.quotationId.slice(-6).toUpperCase()}` : null)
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
                          <div className="flex items-center gap-2">
                            <div className="flex flex-wrap items-start sm:items-center gap-2">
                              {(inv.emailSent || (inv as any).emailSent) && (
                                <span className="px-3 py-1.5 rounded-full text-sm font-semibold flex items-center bg-black text-green-500 border-2 border-green-500 -ml-1">
                                  <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                  </svg>
                                  Email Sent
                                </span>
                              )}
                              {/* TL Status */}
                              {(() => {
                                const businessTlId = normalizeId(inv.businessTl?._id ?? inv.businessTlId)
                                const technicalTlId = normalizeId(inv.technicalTl?._id ?? inv.technicalTlId)
                                const logs = Array.isArray(inv.statusLog) ? inv.statusLog.slice().reverse() : []
                                const businessLog = logs.find((log: any) => log.byRole === 'tl' && normalizeId(log.byUser) === businessTlId)
                                const technicalLog = logs.find((log: any) => log.byRole === 'tl' && normalizeId(log.byUser) === technicalTlId)

                                const renderBadge = (label: string, log: any) => {
                                  const status = log?.status
                                  if (status === 'accepted' || status === 'rejected') {
                                    return (
                                      <span className={`px-2 py-1 rounded-full text-xs font-medium inline-flex items-center ${
                                        status === 'accepted' 
                                          ? 'bg-green-100 text-green-800' 
                                          : 'bg-red-100 text-red-800'
                                      }`}>
                                        <span className={`w-2 h-2 rounded-full mr-1.5 ${
                                          status === 'accepted' 
                                            ? 'bg-green-500' 
                                            : 'bg-red-500'
                                        }`}></span>
                                        {label}: {status === 'accepted' ? '✓ Approved' : '✗ Rejected'}
                                      </span>
                                    )
                                  }
                                  return (
                                    <span className="px-2 py-1 rounded-full text-xs font-medium inline-flex items-center bg-yellow-100 text-yellow-800">
                                      <span className="w-2 h-2 rounded-full mr-1.5 bg-yellow-500"></span>
                                      {label}: Pending
                                    </span>
                                  )
                                }

                                return (
                                  <>
                                    {renderBadge('Business TL', businessLog)}
                                    {renderBadge('Technical TL', technicalLog)}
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

                            </div>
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
                              inv.lineItems.map((item: any, idx: number) => {
                                const fallbackName = quotationById[inv.quotationId]?.lineItems?.[idx]?.name
                                  || quotationById[inv.quotationId]?.lineItems?.[idx]?.description;
                                const displayName = item.name || fallbackName || item.description;
                                return (
                                  <span 
                                    key={idx} 
                                    className="text-xs bg-muted px-2 py-1 rounded-md text-muted-foreground"
                                  >
                                    {displayName}
                                  </span>
                                );
                              })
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
                                try {
                                  // First try to get terms from the invoice data if available
                                  if (inv.terms) {
                                    setInvoiceTerms(inv.terms)
                                    setShowInvoiceTermsModal(true)
                                    return
                                  }
                                  
                                  // If no terms in invoice, try to fetch from the related quotation
                                  if (inv.quotationId) {
                                    const res = await fetch(`/api/quotations/${inv.quotationId}`)
                                    if (res.ok) {
                                      const data = await res.json()
                                      // Check both possible response formats
                                      const terms = data.terms || data.quotation?.terms || null
                                      setInvoiceTerms(terms)
                                      
                                      // If we found terms in the quotation, update the invoice in state
                                      if (terms) {
                                        setSelectedInvoice({
                                          ...inv,
                                          terms: terms
                                        })
                                      }
                                    } else {
                                      setInvoiceTerms('No terms available')
                                    }
                                  } else {
                                    setInvoiceTerms('No terms available')
                                  }
                                } catch (error) {
                                  console.error('Error fetching terms:', error)
                                  setInvoiceTerms('Error loading terms')
                                } finally {
                                  setShowInvoiceTermsModal(true)
                                }
                              }}
                            >
                              View Terms
                            </Button>
                            {(() => {
                              // Check if admin has approved from statusLog
                              const adminLog = Array.isArray(inv.statusLog)
                                ? inv.statusLog.findLast((log: any) => log.byRole === 'admin')
                                : null;
                              
                              const adminApproved = adminLog?.status === 'accepted';
                              
                              return (
                                <>
                                  {!inv.paymentReported && adminApproved && (
                                    <Button 
                                      size="sm"
                                      className="bg-blue-600 text-blue-50 hover:bg-blue-500"
                                      onClick={() => openReportPaymentModal(inv)}
                                    >
                                      Report Payment
                                    </Button>
                                  )}
                                  {!inv.paymentReported && !adminApproved && (
                                    <div className="flex items-center bg-amber-50 text-amber-800 text-xs px-3 py-1.5 rounded-full">
                                      <svg className="w-3.5 h-3.5 mr-1.5 text-amber-500" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                                      </svg>
                                      Awaiting admin approval
                                    </div>
                                  )}
                                  {adminApproved && (
                                    <>
                                      <PreviewInvoiceButton invoice={inv} />
                                      <DownloadInvoiceButton invoice={inv} />
                                      <SendEmailInvoiceButton 
                                        invoice={inv}
                                        onEmailSent={() => mutateI()}
                                      />
                                    </>
                                  )}
                                </>
                              );
                            })()}
                            <Button 
                              size="sm"
                              variant="outline" 
                              onClick={() => openDeleteInvoiceDialog(inv)}
                              className="text-destructive border-destructive hover:bg-destructive/10"
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 border-2 border-dashed rounded-xl bg-muted/30">
                    <div className="mx-auto h-16 w-16 text-muted-foreground mb-4">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-full w-full">
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                        <line x1="16" y1="13" x2="8" y2="13"></line>
                        <line x1="16" y1="17" x2="8" y2="17"></line>
                        <line x1="10" y1="9" x2="8" y2="9"></line>
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-1">No invoices found</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
                      You don't have any invoices yet. Create a quotation and get it approved to generate an invoice.
                    </p>
                    <Button 
                      variant="outline"
                      className="h-10 px-6"
                      onClick={() => (document.querySelector('[value="quotations"]') as HTMLElement)?.click()}
                    >
                      View Quotations
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="receipts">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center gap-4">
                <CardTitle>Payment Receipts</CardTitle>
                <div className="flex items-center gap-2">
                  <Select value={receiptStatusFilter} onValueChange={(value: any) => setReceiptStatusFilter(value)}>
                    <SelectTrigger className="w-[240px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Receipts</SelectItem>
                      <SelectItem value="tl-pending">TL Pending</SelectItem>
                      <SelectItem value="admin-pending">Admin Pending</SelectItem>
                      <SelectItem value="pending">Payment Pending</SelectItem>
                      <SelectItem value="completed">Payment Completed</SelectItem>
                      <SelectItem value="completed-email-sent">Completed & Email Sent</SelectItem>
                      <SelectItem value="completed-email-not-sent">Completed & Email Not Sent</SelectItem>
                      <SelectItem value="pending-email-sent">Pending & Email Sent</SelectItem>
                      <SelectItem value="pending-email-not-sent">Pending & Email Not Sent</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative w-64">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search receipts..."
                      value={searchReceipts}
                      onChange={(e) => setSearchReceipts(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {(receiptStatusFilter !== 'all' || searchReceipts.trim()) && (
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    Showing {filteredReceipts.length} of {rData?.receipts ? Array.from(new Map(rData.receipts.map((r: any) => [r.invoiceId?._id || r.invoiceId, r])).values()).length : 0} receipts
                  </div>
                  {(receiptStatusFilter !== 'all' || searchReceipts.trim()) && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        setReceiptStatusFilter('all')
                        setSearchReceipts('')
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              )}
              <div className="space-y-4">
                {filteredReceipts.length > 0 ? (
                  filteredReceipts.map((receipt: any) => {
                    const invoice = iData?.invoices?.find((inv: any) => inv._id === receipt.invoiceId?._id || inv._id === receipt.invoiceId)
                    if (!invoice) return null
                    
                    // Console log currency information
                    // Always use invoice currency first, then receipt, then quotation, then default to USD
                    const finalCurrency = invoice.currency || receipt.currency || invoice.quotationId?.currency || 'USD'
                    console.log('Employee Receipt Currency Info:', {
                      receiptId: receipt._id,
                      receiptNumber: receipt.receiptNumber,
                      clientName: invoice.clientName,
                      receiptCurrency: receipt.currency,
                      invoiceCurrency: invoice.currency,
                      quotationCurrency: invoice.quotationId?.currency,
                      finalCurrency: finalCurrency,
                      fullInvoice: invoice,
                      fullReceipt: receipt
                    })
                    
                    const issuedDate = new Date(receipt.issuedAt)
                    const formattedDate = issuedDate.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                    
                    return (
                      <div key={receipt._id} className="border rounded-lg overflow-hidden shadow-sm hover:shadow transition-shadow">
                        <div className="p-6">
                          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-xl font-semibold">{invoice.clientName}</h3>
                                {(() => {
                                  const receiptTag = receipt.receiptNumber || (receipt._id ? `REC${receipt._id.slice(-6).toUpperCase()}` : null)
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
                                  <span className="font-medium text-foreground">{(receipt.businessTl?.name ?? invoice.businessTl?.name) ?? "Not assigned"}</span>
                                  {((receipt.businessTl?.department ?? invoice.businessTl?.department)) ? (
                                    <span className="text-muted-foreground/80">({(receipt.businessTl?.department ?? invoice.businessTl?.department)})</span>
                                  ) : null}
                                </span>
                                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                                  receipt.tlApproved ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-gray-100 text-gray-600'
                                }`}>
                                  Business TL: {receipt.tlApproved ? 'Approved ✓' : 'Pending'}
                                </span>
                                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                                  receipt.adminApproved ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-600'
                                }`}>
                                  Admin: {receipt.adminApproved ? 'Approved ✓' : 'Pending'}
                                </span>
                                {(receipt.emailSent || (receipt as any).emailSent) && (
                                  <span className="px-3 py-1.5 rounded-full text-sm font-semibold flex items-center bg-black text-green-500 border-2 border-green-500 -ml-1">
                                    <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                    </svg>
                                    Email Sent
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 flex-wrap text-sm text-muted-foreground">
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
                                  <p className="text-sm text-muted-foreground">Payment Method</p>
                                  <p className="font-medium">{receipt.paymentMethod || 'N/A'}</p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Total Amount</p>
                                  <p className="font-medium">
                                    {(() => {
                                      const currency = invoice?.currency || receipt?.currency || 
                                        (invoice?.quotationId && typeof invoice.quotationId === 'object' ? 
                                          invoice.quotationId.currency : 'USD');
                                      return (
                                        <>
                                          {getCurrencySymbol(currency)}
                                          {(invoice?.amount || 0).toLocaleString('en-US', { 
                                            minimumFractionDigits: 2, 
                                            maximumFractionDigits: 2 
                                          })}
                                        </>
                                      );
                                    })()}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Amount Paid</p>
                                  <p className="font-medium text-green-600">
                                    {(() => {
                                      const currency = invoice?.currency || receipt?.currency || 
                                        (invoice?.quotationId && typeof invoice.quotationId === 'object' ? 
                                          invoice.quotationId.currency : 'USD');
                                      return (
                                        <>
                                          {getCurrencySymbol(currency)}
                                          {(receipt?.paymentAmount || 0).toLocaleString('en-US', { 
                                            minimumFractionDigits: 2, 
                                            maximumFractionDigits: 2 
                                          })}
                                        </>
                                      );
                                    })()}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Amount Pending</p>
                                  <p className="font-medium text-orange-600">
                                    {(() => {
                                      const currency = invoice?.currency || receipt?.currency || 
                                        (invoice?.quotationId && typeof invoice.quotationId === 'object' ? 
                                          invoice.quotationId.currency : 'USD');
                                      const pendingAmount = (invoice?.amount || 0) - (receipt?.paymentAmount || 0);
                                      return (
                                        <>
                                          {getCurrencySymbol(currency)}
                                          {pendingAmount.toLocaleString('en-US', { 
                                            minimumFractionDigits: 2, 
                                            maximumFractionDigits: 2 
                                          })}
                                        </>
                                      );
                                    })()}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Payment Status</p>
                                  <div className="flex items-center gap-2">
                                    {(invoice.amount || 0) - (receipt.paymentAmount || 0) === 0 ? (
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
                                      setSelectedReceipt({ ...receipt, invoice })
                                      setShowReceiptItemsDialog(true)
                                    }}
                                  >
                                    View Items ({invoice.lineItems.length})
                                  </Button>
                                )}
                                
                                {/* Payment History Button - show if there's any payment */}
                                {(receipt.paymentAmount && receipt.paymentAmount > 0) && (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-sm"
                                    onClick={() => {
                                      setSelectedReceipt({ ...receipt, invoice })
                                      setShowPaymentHistoryDialog(true)
                                    }}
                                  >
                                    Payment History ({receipt.paymentHistory?.length || 1})
                                  </Button>
                                )}
                              </div>
                            </div>
                            
                            <div className="flex flex-col items-end gap-2">
                              {/* Show preview and download buttons only when fully approved */}
                              {receipt.tlApproved && receipt.adminApproved && (
                                <div className="flex gap-2 flex-wrap">
                                  <PreviewReceiptButton 
                                    invoice={invoice} 
                                    receipt={receipt} 
                                    className="w-full md:w-auto"
                                  />
                                  <DownloadReceiptButton 
                                    invoice={invoice} 
                                    receipt={receipt} 
                                    className="w-full md:w-auto"
                                  />
                                  <SendEmailReceiptButton 
                                    invoice={invoice} 
                                    receipt={receipt} 
                                    className="w-full md:w-auto"
                                    onEmailSent={() => mutateR()}
                                  />
                                </div>
                              )}
                              
                              {/* Show complete payment button if payment is pending and receipt is approved */}
                              {((invoice.amount || 0) - (receipt.paymentAmount || 0) > 0) && 
                               receipt.tlApproved && 
                               receipt.adminApproved && (
                                <Button
                                  onClick={() => openCompletePaymentDialog(receipt, invoice)}
                                  className="bg-blue-600 hover:bg-blue-700 w-full md:w-auto"
                                >
                                  Complete Payment
                                </Button>
                              )}
                              
                              {receipt.status === 'pending' && (
                                <div className="text-sm text-yellow-600 bg-yellow-50 px-3 py-1.5 rounded-md">
                                  ⏳ Awaiting approval
                                </div>
                              )}
                              {receipt.status === 'rejected' && receipt.rejectionReason && (
                                <div className="text-sm text-red-600 bg-red-50 p-2 rounded-md max-w-xs">
                                  <p className="font-medium">Rejection Reason:</p>
                                  <p>{receipt.rejectionReason}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-muted/50 px-6 py-3 text-sm text-muted-foreground border-t">
                          <div className="flex justify-end items-center">
                            <span>Last updated: {new Date(receipt.updatedAt || receipt.issuedAt).toLocaleString()}</span>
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
                      Report payments in the My Invoices tab to generate receipts. Once payments are approved, they'll appear here.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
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
                    <span>${selectedInvoice.lineItems.reduce((sum: number, item: any) => sum + (item.amount || 0), 0).toFixed(2)}</span>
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

      {/* Create Invoice Dialog */}
      <Dialog open={showInvoiceDialog} onOpenChange={setShowInvoiceDialog}>
        <DialogContent className="w-full max-w-7xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Create Invoice</DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4 flex-1 overflow-y-auto">
            <div className="flex justify-between items-center pr-4">
              <div className="text-sm text-muted-foreground">
                <span className="font-medium">Currency:</span> {currentQuotation?.currency || 'USD'}
              </div>
              <div className="text-xl font-semibold">
                Total Amount: {getCurrencySymbol(currentQuotation?.currency)}{invoiceForm.totalAmount.toFixed(2)}
              </div>
            </div>
            
            {/* Line Items */}
            <div className="space-y-2">
              <Label>Products/Services</Label>
              <div className="border rounded-lg divide-y max-h-[calc(90vh-250px)] overflow-y-auto">
                {invoiceForm.lineItems.length > 0 ? (
                  <div className="space-y-3 p-2">
                    {invoiceForm.lineItems.map((item, index) => (
                      <div key={index} className="border rounded-lg p-3 bg-background/50">
                        <div className="grid gap-3 md:gap-6 md:grid-cols-12 items-center">
                          <div className="md:col-span-5">
                            <div className="text-[11px] text-muted-foreground">Item Name</div>
                            <div className="font-medium text-sm truncate" title={item.name || item.description}>{item.name || item.description}</div>
                          </div>
                          <div className="md:col-span-1">
                            <div className="text-[11px] text-muted-foreground">Qty</div>
                            <div className="text-sm text-right md:text-left">{item.quantity}</div>
                          </div>
                          <div className="md:col-span-3">
                            <div className="text-[11px] text-muted-foreground">Unit Price</div>
                            <div className="text-sm whitespace-nowrap">{getCurrencySymbol(currentQuotation?.currency)}{item.unitPrice.toFixed(2)}</div>
                          </div>
                          <div className="md:col-span-3">
                            <div className="text-[11px] text-muted-foreground">Quoted</div>
                            <div className="text-sm text-muted-foreground whitespace-nowrap">{getCurrencySymbol(currentQuotation?.currency)}{item.originalAmount.toFixed(2)}</div>
                          </div>
                          <div className="md:col-span-12 border-t mt-3 mb-2"></div>
                          <div className="md:col-span-4">
                            <div className="text-[11px] text-muted-foreground">Negotiation</div>
                            <div className={`text-sm font-semibold ${item.negotiatedAmount < 0 ? 'text-red-600' : item.negotiatedAmount > 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                              {item.negotiatedAmount < 0 ? '-' : item.negotiatedAmount > 0 ? '+' : ''}{getCurrencySymbol(currentQuotation?.currency)}{Math.abs(item.negotiatedAmount).toFixed(2)}
                            </div>
                          </div>
                          <div className="md:col-span-8">
                            <div className="text-[11px] text-muted-foreground">Final Amount</div>
                            <div className="flex items-center justify-end md:justify-start">
                              <span className="text-muted-foreground mr-2">{getCurrencySymbol(currentQuotation?.currency)}</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.amount}
                                onChange={(e) => handleInvoiceLineItemChange(index, 'amount', e.target.value)}
                                className="h-8 text-right font-medium text-sm w-40 pl-2 pr-1"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-muted-foreground">
                    No line items found in this quotation
                  </div>
                )}
              </div>
              {/* Totals Summary */}
              <div className="border-t pt-4 px-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm">
                  <div className="text-muted-foreground text-center sm:text-left">Quotation Total</div>
                  <div className="text-muted-foreground text-center">Final Invoice Total</div>
                  <div className="text-muted-foreground text-center sm:text-right">Negotiation</div>

                  {(() => {
                    const originalTotal = invoiceForm.lineItems.reduce((sum, item) => sum + (item.originalAmount || 0), 0)
                    const negotiationAmount = originalTotal - invoiceForm.totalAmount
                    const finalTotal = originalTotal - negotiationAmount
                    const sign = negotiationAmount > 0 ? '-' : negotiationAmount < 0 ? '+' : ''
                    const cls = negotiationAmount > 0 ? 'text-red-600' : negotiationAmount < 0 ? 'text-green-600' : 'text-muted-foreground'

                    return (
                      <>
                        <div className="font-medium text-center sm:text-left">
                          {getCurrencySymbol(currentQuotation?.currency)}{originalTotal.toFixed(2)}
                        </div>
                        <div className="font-semibold text-center">
                          {getCurrencySymbol(currentQuotation?.currency)}{finalTotal.toFixed(2)}
                        </div>
                        <div className={`font-semibold text-center sm:text-right ${cls}`}>
                          {sign}{getCurrencySymbol(currentQuotation?.currency)}{Math.abs(negotiationAmount).toFixed(2)}
                        </div>
                      </>
                    )
                  })()}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInvoiceDialog(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              onClick={createInvoice}
              disabled={!currentQuotation || invoiceForm.lineItems.length === 0}
            >
              Create Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Report Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <select
                value={paymentForm.paymentMethod}
                onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                className="w-full p-2 border rounded-md bg-black text-white"
                required
              >
                <option value="" className="text-gray-400">Select payment method</option>
                <option value="UPI" className="text-white">UPI</option>
                <option value="Cash" className="text-white">Cash</option>
                <option value="Bank Transfer" className="text-white">Bank Transfer</option>
                <option value="Credit Card" className="text-white">Credit Card</option>
                <option value="Debit Card" className="text-white">Debit Card</option>
                <option value="Check" className="text-white">Check</option>
                <option value="Other" className="text-white">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Payment Amount</Label>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <Button
                  type="button"
                  variant={paymentForm.paymentOption === 'full' ? 'default' : 'outline'}
                  onClick={() => handlePaymentOptionChange('full', selectedInvoiceForPayment?.amount || 0)}
                >
                  Full Payment
                </Button>
                <Button
                  type="button"
                  variant={paymentForm.paymentOption === 'half' ? 'default' : 'outline'}
                  onClick={() => handlePaymentOptionChange('half', (selectedInvoiceForPayment?.amount || 0) / 2)}
                >
                  50% Payment
                </Button>
              </div>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={paymentForm.paymentAmount}
                onChange={(e) => setPaymentForm(prev => ({
                  ...prev,
                  paymentOption: 'custom',
                  paymentAmount: parseFloat(e.target.value) || 0
                }))}
                onFocus={() => handlePaymentOptionChange('custom', paymentForm.paymentAmount)}
                placeholder="Or enter custom amount"
                required
                className="text-base"
              />
            </div>
            {selectedInvoiceForPayment && (
              <div className="bg-muted p-3 rounded-md">
                <div className="text-sm text-muted-foreground">Invoice Details:</div>
                <div className="text-sm">Total Amount: {getCurrencySymbol(selectedInvoiceForPayment.currency)}{(selectedInvoiceForPayment.amount || 0).toFixed(2)}</div>
                <div className="text-sm">Amount Pending: {getCurrencySymbol(selectedInvoiceForPayment.currency)}{((selectedInvoiceForPayment.amount || 0) - paymentForm.paymentAmount).toFixed(2)}</div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPaymentDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={reportPayment}
              disabled={!paymentForm.paymentMethod || paymentForm.paymentAmount <= 0}
            >
              Report Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Invoice Confirmation Dialog */}
      <Dialog open={showDeleteInvoiceDialog} onOpenChange={setShowDeleteInvoiceDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Invoice</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>Are you sure you want to delete this invoice? This action cannot be undone.</p>
            {invoiceToDelete?.quotationId && (
              <p className="mt-2 text-sm text-muted-foreground">
                Note: The associated quotation will be available for creating a new invoice.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteInvoiceDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={deleteInvoice}
            >
              Delete Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Quotation Confirmation Dialog */}
      <Dialog open={showDeleteQuotationDialog} onOpenChange={setShowDeleteQuotationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Quotation</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete the quotation for <strong>{quotationToDelete?.clientName}</strong>?
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This action cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteQuotationDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={deleteQuotation}
            >
              Delete Quotation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Line Items Dialog */}
      <Dialog open={showReceiptItemsDialog} onOpenChange={setShowReceiptItemsDialog}>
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
                    {selectedReceipt?.invoice?.lineItems?.reduce((sum: number, item: any) => sum + (item.amount || 0), 0)?.toFixed(2) || '0.00'}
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
                          {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}
                          {payment.paymentAmount?.toLocaleString('en-US', { 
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
                    {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}
                    {(selectedReceipt.paymentHistory && selectedReceipt.paymentHistory.length > 0 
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
                    {getCurrencySymbol(selectedReceipt?.invoice?.currency || selectedReceipt?.currency || selectedReceipt?.invoice?.quotationId?.currency)}
                    {selectedReceipt?.invoice?.amount?.toLocaleString('en-US', { 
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

      {/* Complete Payment Dialog */}
      <Dialog open={showCompletePaymentDialog} onOpenChange={setShowCompletePaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Payment</DialogTitle>
          </DialogHeader>
          
          {selectedReceiptForCompletion && (
            <div className="space-y-4">
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Client:</span>
                  <span className="font-medium">{selectedReceiptForCompletion.invoice.clientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Total Amount:</span>
                  <span className="font-medium">
                    ${(selectedReceiptForCompletion.invoice.amount || 0).toLocaleString('en-US', { 
                      minimumFractionDigits: 2, 
                      maximumFractionDigits: 2 
                    })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Already Paid:</span>
                  <span className="font-medium text-green-600">
                    ${(selectedReceiptForCompletion.receipt.paymentAmount || 0).toLocaleString('en-US', { 
                      minimumFractionDigits: 2, 
                      maximumFractionDigits: 2 
                    })}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t">
                  <span className="text-sm font-semibold">Amount Pending:</span>
                  <span className="font-bold text-orange-600">
                    ${((selectedReceiptForCompletion.invoice.amount || 0) - (selectedReceiptForCompletion.receipt.paymentAmount || 0)).toLocaleString('en-US', { 
                      minimumFractionDigits: 2, 
                      maximumFractionDigits: 2 
                    })}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="complete-payment-method">Payment Method *</Label>
                  <Select
                    value={completePaymentForm.paymentMethod}
                    onValueChange={(value) => setCompletePaymentForm(prev => ({ ...prev, paymentMethod: value }))}
                  >
                    <SelectTrigger id="complete-payment-method">
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="Credit Card">Credit Card</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="complete-payment-amount">Payment Amount *</Label>
                  <Input
                    id="complete-payment-amount"
                    type="number"
                    step="0.01"
                    value={completePaymentForm.paymentAmount}
                    onChange={(e) => setCompletePaymentForm(prev => ({ ...prev, paymentAmount: parseFloat(e.target.value) || 0 }))}
                    placeholder="Enter payment amount"
                  />
                </div>
              </div>

              {/* Show payment history if exists */}
              {selectedReceiptForCompletion.receipt.paymentHistory && 
               selectedReceiptForCompletion.receipt.paymentHistory.length > 0 && (
                <div className="border rounded-lg p-3">
                  <h4 className="font-semibold text-sm mb-2">Payment History:</h4>
                  <div className="space-y-2">
                    {selectedReceiptForCompletion.receipt.paymentHistory.map((payment: any, index: number) => (
                      <div key={index} className="flex justify-between text-sm bg-muted/30 p-2 rounded">
                        <div>
                          <span className="font-medium">Payment {index + 1}:</span>
                          <span className="ml-2 text-muted-foreground">{payment.paymentMethod}</span>
                        </div>
                        <span className="font-medium text-green-600">
                          ${payment.paymentAmount?.toLocaleString('en-US', { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-blue-50 p-3 rounded-md">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> After submitting, the receipt will be updated and sent for TL and Admin re-approval. 
                  Once approved, you can download the complete payment receipt with full payment history.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCompletePaymentDialog(false)
                setSelectedReceiptForCompletion(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={completePayment}
              disabled={!completePaymentForm.paymentMethod || completePaymentForm.paymentAmount <= 0}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Submit Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quotation Confirmation Dialog */}
      <Dialog open={showQuotationConfirmDialog} onOpenChange={setShowQuotationConfirmDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Confirm Quotation Details</DialogTitle>
          </DialogHeader>
          
          {pendingQuotationData && (
            <div className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-md">
                <p className="text-sm text-blue-800">
                  Please review the quotation details before submitting.
                </p>
              </div>

              <div className="grid gap-4">
                {/* Client Information */}
                <div className="border rounded-lg p-4">
                  <h3 className="font-semibold text-sm mb-3 text-primary">Client Information</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Name:</span>
                      <p className="font-medium">{pendingQuotationData.clientName}</p>
                    </div>
                    {pendingQuotationData.clientPhone && (
                      <div>
                        <span className="text-muted-foreground">Phone:</span>
                        <p className="font-medium">{pendingQuotationData.clientPhone}</p>
                      </div>
                    )}
                    {pendingQuotationData.clientEmail && (
                      <div>
                        <span className="text-muted-foreground">Email:</span>
                        <p className="font-medium">{pendingQuotationData.clientEmail}</p>
                      </div>
                    )}
                    {pendingQuotationData.clientAddress && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Address:</span>
                        <p className="font-medium">{pendingQuotationData.clientAddress}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quotation Details */}
                <div className="border rounded-lg p-4">
                  <h3 className="font-semibold text-sm mb-3 text-primary">Quotation Details</h3>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Subject:</span>
                      <p className="font-medium">{pendingQuotationData.subject}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Due Date:</span>
                      <p className="font-medium">
                        {pendingQuotationData.dueDate.toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Line Items */}
                <div className="border rounded-lg p-4">
                  <h3 className="font-semibold text-sm mb-3 text-primary">Line Items</h3>
                  <div className="space-y-2">
                    {pendingQuotationData.lineItems.map((item: any, index: number) => (
                      <div key={index} className="flex justify-between items-start text-sm bg-muted/30 p-3 rounded">
                        <div className="flex-1 space-y-1">
                          <p className="font-semibold text-base">{item.name}</p>
                          {item.description && (
                            <p className="text-sm text-muted-foreground">{item.description}</p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Qty: {item.quantity} × {getCurrencySymbol(pendingQuotationData.currency)}{item.unitPrice.toFixed(2)}
                          </p>
                        </div>
                        <p className="font-semibold text-base">{getCurrencySymbol(pendingQuotationData.currency)}{item.amount.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Financial Summary */}
                <div className="border rounded-lg p-4 bg-muted/20">
                  <h3 className="font-semibold text-sm mb-3 text-primary">Financial Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal:</span>
                      <span className="font-medium">{getCurrencySymbol(pendingQuotationData.currency)}{pendingQuotationData.subtotal.toFixed(2)}</span>
                    </div>
                    {pendingQuotationData.discount > 0 && (
                      <div className="flex justify-between text-orange-600">
                        <span>Discount:</span>
                        <span className="font-medium">-{getCurrencySymbol(pendingQuotationData.currency)}{pendingQuotationData.discount.toFixed(2)}</span>
                      </div>
                    )}
                    {pendingQuotationData.taxRate > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tax ({pendingQuotationData.taxRate}%):</span>
                        <span className="font-medium">{getCurrencySymbol(pendingQuotationData.currency)}{pendingQuotationData.taxAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t text-base">
                      <span className="font-semibold">Total Amount:</span>
                      <span className="font-bold text-primary">{getCurrencySymbol(pendingQuotationData.currency)}{pendingQuotationData.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Notes and Terms */}
                {(pendingQuotationData.note || pendingQuotationData.terms) && (
                  <div className="border rounded-lg p-4">
                    <h3 className="font-semibold text-sm mb-3 text-primary">Additional Information</h3>
                    {pendingQuotationData.note && (
                      <div className="mb-3">
                        <span className="text-sm text-muted-foreground">Notes:</span>
                        <p className="text-sm mt-1">{pendingQuotationData.note}</p>
                      </div>
                    )}
                    {pendingQuotationData.terms && (
                      <div>
                        <span className="text-sm text-muted-foreground">Terms:</span>
                        <p className="text-sm mt-1">{pendingQuotationData.terms}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowQuotationConfirmDialog(false)
                setPendingQuotationData(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmCreateQuotation}
              disabled={creating}
              className="bg-primary text-primary-foreground"
            >
              {creating ? 'Creating...' : 'Confirm & Create Quotation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
