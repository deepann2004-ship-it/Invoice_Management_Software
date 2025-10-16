'use client'

import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Button } from "@/components/ui/button"
import { Download, Eye, Mail, CheckCircle } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { useState } from "react"
import { SendEmailDialog } from '@/components/SendEmailDialog'

declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF
  }
}

const companyDetails = {
  name: '',
  address: 'FortuMars Ignition Unit, IT Park KIT Campus , Pappampatti Pirivu, Coimbatore, Tamilnadu, India',
  phone: '+91 78069 66379',
  email: 'info@fortumars.com',
  gst: ''
}

const signature = {
  name: 'Authorized Signatory',
  title: 'FortuMars AI Technologies & Business Solutions'
}

function formatCurrency(amount: number) {
  const num = Number(amount || 0)
  // Format with 2 decimal places and add commas
  const parts = num.toFixed(2).split('.')
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return parts.join('.')
}

async function loadImageAsDataURL(path: string): Promise<string | null> {
  try {
    const response = await fetch(path)
    if (!response.ok) return null

    const blob = await response.blob()
    return await new Promise<string | null>((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result)
        } else {
          resolve(null)
        }
      }
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read image'))
      reader.readAsDataURL(blob)
    })
  } catch (error) {
    console.warn('Unable to load logo for receipt PDF:', error)
    return null
  }
}

interface Invoice {
  _id: string
  invoiceNumber?: string
  quotationNumber?: string
  clientName: string
  clientPhone?: string
  clientEmail?: string
  clientAddress?: string
  subject?: string
  dueDate?: string
  amount: number
  currency?: string
  paymentMethod?: string
  paymentAmount?: number
  paymentAt?: string | Date
  createdAt: string
  lineItems?: Array<{
    description: string
    quantity: number
    unitPrice: number
    amount: number
  }>
}

interface Receipt {
  _id: string
  receiptNumber: string
  issuedAt: string
  status: string
  paymentAmount?: number
  paymentMethod?: string
  currency?: string
  paymentHistory?: Array<{
    paymentMethod: string
    paymentAmount: number
    paidAt: string | Date
  }>
}

interface DownloadReceiptButtonProps {
  invoice: Invoice
  receipt: Receipt
  className?: string
}

async function generateReceiptPDF(invoice: Invoice, receipt: Receipt): Promise<jsPDF> {
  const doc = new jsPDF('p', 'mm', 'a4')
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 20

  const primaryColor: [number, number, number] = [8, 30, 79] // #153273
  const accentColor: [number, number, number] = [234, 179, 8] // golden yellow
  const lightPanel: [number, number, number] = [248, 250, 252]

  const receiptDate = new Date(receipt.issuedAt)
  const receiptNumber = receipt.receiptNumber || `REC${receipt._id.slice(-6).toUpperCase()}`
  const invoiceNumber = invoice.invoiceNumber || `INV${invoice._id.slice(-6).toUpperCase()}`
  const quotationNumber = invoice.quotationNumber || `QUO${invoice._id.slice(-6).toUpperCase()}`

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)

  // Load logo once
  const logoCandidates = ['/fortumars-logo.png', '/fortumars-logo.jpg', '/fortumars-logo.jpeg']
  let logoDataUrl: string | null = null
  for (const path of logoCandidates) {
    logoDataUrl = await loadImageAsDataURL(path)
    if (logoDataUrl) break
  }

  // Function to draw header
  const drawHeader = () => {
    const headerHeight = 80
    doc.setFillColor(...primaryColor)
    doc.rect(0, 0, pageWidth, headerHeight, 'F')

    const logoBlockWidth = 95
    const logoBlockHeight = 28
    const logoBlockX = margin
    const logoBlockY = margin - 4

    if (logoDataUrl) {
      doc.addImage(logoDataUrl, 'PNG', logoBlockX, logoBlockY, logoBlockWidth, logoBlockHeight, undefined, 'FAST')
    } else {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.setTextColor(255, 255, 255)
      doc.text('FORTUMARS', logoBlockX + logoBlockWidth / 2, logoBlockY + logoBlockHeight / 2 + 3, { align: 'center' })
    }

    const headerTextRight = pageWidth - margin

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(24)
    doc.setTextColor(...accentColor)
    const titleY = logoBlockY + 10
    doc.text('RECEIPT', headerTextRight, titleY, { align: 'right' })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(255, 255, 255)
    const metaStartY = titleY + 6
    doc.text(`Receipt No: ${receiptNumber}`, headerTextRight, metaStartY, { align: 'right' })
    doc.text(`Receipt Date: ${receiptDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`, headerTextRight, metaStartY + 6, { align: 'right' })
    doc.text(`Invoice No: ${invoiceNumber}`, headerTextRight, metaStartY + 12, { align: 'right' })

    // Recipient details
    const recipientY = logoBlockY + logoBlockHeight + 10
    const recipientDetails = []
    
    if (invoice.clientName) recipientDetails.push(invoice.clientName)
    if (invoice.clientPhone) recipientDetails.push(`${invoice.clientPhone}`)
    if (invoice.clientEmail) recipientDetails.push(`${invoice.clientEmail}`)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(255, 255, 255)
    doc.text('To:', margin, recipientY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    
    if (recipientDetails.length > 0) {
      doc.text(doc.splitTextToSize(recipientDetails.join('\n'), pageWidth * 0.4), margin, recipientY + 6)
    } else {
      doc.text('Client Information Not Available', margin, recipientY + 6)
    }

    // Yellow contact highlight with icon
    const highlightTop = headerHeight - 6
    const highlightHeight = 10
    doc.setFillColor(...accentColor)
    doc.rect(0, highlightTop, pageWidth, highlightHeight, 'F')

    // Smaller icon
    const iconCenterX = margin + 5
    const iconCenterY = highlightTop + highlightHeight / 2
    const iconSize = 2.5
    doc.setFillColor(...primaryColor)
    doc.circle(iconCenterX, iconCenterY, iconSize, 'F')
    doc.setFillColor(255, 255, 255)
    doc.circle(iconCenterX, iconCenterY - 0.5, 1.3, 'F')
    doc.triangle(iconCenterX, iconCenterY + 1.6, iconCenterX - 0.9, iconCenterY + 0.1, iconCenterX + 0.9, iconCenterY + 0.1, 'F')
    doc.setFillColor(...accentColor)
    doc.circle(iconCenterX, iconCenterY - 0.5, 0.6, 'F')

    // Display client address in yellow highlight bar
    doc.setTextColor(...primaryColor)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    const highlightText = invoice.clientAddress || 'Address not provided'
    const textStartX = margin + 13
    const highlightLines = doc.splitTextToSize(highlightText, pageWidth - textStartX - margin)
    doc.text(highlightLines, textStartX, iconCenterY, {
      baseline: 'middle',
    })
  }

  // Function to draw footer with signature and enquiries
  const drawFooter = () => {
    const footerBandHeight = 14
    const footerBandY = pageHeight - footerBandHeight
    
    // Draw signature and enquiries above footer band
    const signatureY = footerBandY - 16
    doc.setTextColor(100, 116, 139)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text('For enquiries, email info@fortumars.com or call +91 78069 66379', margin - 2, signatureY + 5)
    
    doc.setTextColor(51, 65, 85)
    doc.setFontSize(10)
    doc.text(signature.name, pageWidth - margin, signatureY, { align: 'right' })
    doc.setFont('helvetica', 'bold')
    doc.text(signature.title, pageWidth - margin, signatureY + 5, { align: 'right' })
    
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text('*System-generated document. No physical signature required.', pageWidth / 2, footerBandY - 2, { align: 'center' })
    
    // Draw footer band
    doc.setFillColor(...accentColor)
    doc.rect(0, footerBandY, pageWidth, footerBandHeight, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...primaryColor)
    doc.text('India | UK | Singapore | UAE | Africa | Sri Lanka', pageWidth / 2, footerBandY + 9, { align: 'center' })
  }

  // Draw initial header
  drawHeader()
  
  const headerHeight = 80
  const highlightHeight = 10
  const contentStartY = headerHeight + highlightHeight + 6
    
  // Calculate reserved space for footer content
  const footerBandHeight = 14
  const footerBandY = pageHeight - footerBandHeight
  const reservedBottomSpace = footerBandHeight + 25
  
  // Payment History Section - Always show payment details
  let currentY = contentStartY
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...primaryColor)
  doc.text('PAYMENT DETAILS', margin, currentY)
  currentY += 8
  
  // Build payment history data
  let paymentHistoryData: any[] = []
  
  if (receipt.paymentHistory && receipt.paymentHistory.length > 0) {
    // Multiple payments
    paymentHistoryData = receipt.paymentHistory.map((payment, index) => {
      const paidDate = new Date(payment.paidAt)
      const dateStr = paidDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
      const timeStr = paidDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
      return [
        `Payment ${index + 1}`,
        payment.paymentMethod,
        formatCurrency(payment.paymentAmount),
        `${dateStr}\n${timeStr}`
      ]
    })
  } else {
    // Single payment - use receipt data
    const paidDate = new Date(receipt.issuedAt || Date.now())
    const dateStr = paidDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    const timeStr = paidDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    const paymentAmount = receipt.paymentAmount || invoice.paymentAmount || 0
    const paymentMethod = receipt.paymentMethod || invoice.paymentMethod || 'N/A'
    
    paymentHistoryData = [[
      'Payment 1',
      paymentMethod,
      formatCurrency(paymentAmount),
      `${dateStr}\n${timeStr}`
    ]]
  }
  
  autoTable(doc, {
    startY: currentY,
    head: [['#', 'PAYMENT METHOD', 'AMOUNT', 'DATE']],
    body: paymentHistoryData,
    styles: {
      fontSize: 10,
      cellPadding: 6,
      textColor: [30, 41, 59],
      halign: 'left',
    },
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
      lineColor: [226, 232, 240],
      lineWidth: 0.2
    },
    alternateRowStyles: {
      fillColor: lightPanel
    },
    margin: { left: margin, right: margin, bottom: reservedBottomSpace },
    didDrawPage: (data: any) => {
      // Draw footer on each page
      drawFooter();
    }
  })
  
  // Helper function to check if content fits on current page
  const signatureStartY = footerBandY - 16 // Where signature and enquiries start
  
  const checkAndAddPage = (requiredSpace: number, currentY: number): number => {
    // Only add page if content would overlap with signature/enquiries area
    if (currentY + requiredSpace > signatureStartY - 3) {
      doc.addPage()
      drawHeader()
      drawFooter()
      return headerHeight + highlightHeight + 6
    }
    return currentY
  }

  currentY = (doc as any).lastAutoTable.finalY + 10
  
  // Summary Panel - don't check, let it render
  currentY += 5
  const summaryX = pageWidth - margin - 65
  const summaryWidth = 65
  
  // Calculate totals - use the same data source as the table
  let totalPaid = 0
  if (receipt.paymentHistory && receipt.paymentHistory.length > 0) {
    // Sum all payments from payment history
    totalPaid = receipt.paymentHistory.reduce((sum, p) => {
      const amount = Number(p.paymentAmount || 0)
      return sum + amount
    }, 0)
  } else {
    // Single payment from receipt
    totalPaid = Number(receipt.paymentAmount || invoice.paymentAmount || 0)
  }
  
  const invoiceTotal = Number(invoice.amount || 0)
  const amountPending = invoiceTotal - totalPaid

  doc.setFillColor(...lightPanel)
  doc.roundedRect(summaryX, currentY, summaryWidth, 45, 2, 2, 'F')
  
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  
  // Position labels closer to the amounts (right side)
  const amountX = summaryX + summaryWidth - 4
  doc.text('Invoice Total:', summaryX + 4, currentY + 9)
  doc.text('Total Paid:', summaryX + 4, currentY + 21)
  doc.text('Balance Due:', summaryX + 4, currentY + 33)
  
  // Highlight amounts with larger, bold text
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...primaryColor)
  doc.text(formatCurrency(invoiceTotal), amountX, currentY + 9, { align: 'right' })
  doc.setTextColor(34, 197, 94)
  doc.text(formatCurrency(totalPaid), amountX, currentY + 21, { align: 'right' })
  
  if (amountPending > 0) {
    doc.setTextColor(251, 146, 60)
    doc.text(formatCurrency(amountPending), amountX, currentY + 33, { align: 'right' })
  } else {
    doc.setTextColor(34, 197, 94)
    doc.setFontSize(10)
    doc.text('PAID', amountX, currentY + 33, { align: 'right' })
    
    // Draw professional "FULLY PAID" stamp with double circle
    const stampX = margin + 35
    const stampY = currentY + 10
    const stampRadius = 18
    
    // Outer circle (thicker)
    doc.setDrawColor(34, 197, 94)
    doc.setLineWidth(2.5)
    doc.circle(stampX, stampY, stampRadius, 'S')
    
    // Inner circle (thinner)
    doc.setLineWidth(1)
    doc.circle(stampX, stampY, stampRadius - 3, 'S')
    
    // Rotate text slightly for authentic seal look
    doc.setTextColor(34, 197, 94)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    
    // Save the current transformation state
    doc.saveGraphicsState()
    
    // Position text with same rotation angle for consistent look
    // Both "FULLY" and "PAID" rotate the same way
    doc.text('FULLY', stampX - 1, stampY - 1, { align: 'center', angle: 12 })
    doc.text('PAID', stampX + 1, stampY + 4, { align: 'center', angle: 12 })
    
    // Restore the transformation state
    doc.restoreGraphicsState()
    
    // Reset line width
    doc.setLineWidth(0.2)
  }
  
  currentY += 40

  // Thank you note
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(10)
  doc.setTextColor(100, 116, 139)
  doc.text('Thank you for your payment!', margin, currentY)
  currentY += 6
  doc.setFontSize(9)
  doc.text('This receipt serves as proof of payment.', margin, currentY)
  
  currentY += 10

  // Contact and Signature Section - check if it fits
  // Calculate total height needed for contact block
  const billedByText = 'UK Head Quarters, Suite 18, Horizon Business Park Innovation Avenue, Northbridge, London, W1A 5XZ, United Kingdom'
  const billedByLines = doc.splitTextToSize(billedByText, pageWidth - 2 * margin)
  const localContactText = 'FortuMars Ignition Unit, IT Park KIT Campus, Pappampatti Pirivu, Coimbatore, Tamilnadu, India. Phone: +91 78069 66379 | Email: info@fortumars.com | www.fortumars.com'
  const localContactLines = doc.splitTextToSize(localContactText, pageWidth - 2 * margin)
  const contactBlockHeight = 5 + 4 + (billedByLines.length * 4.5) + 2 + 4 + (localContactLines.length * 5)
  
  // Check if contact block would overlap signature
  currentY = checkAndAddPage(contactBlockHeight, currentY)
  
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.5)
  doc.line(margin, currentY, pageWidth - margin, currentY)
  doc.setLineWidth(0.2) // Reset to default
  currentY += 5

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...primaryColor)
  doc.text('Billed By:', margin, currentY)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(51, 65, 85)
  currentY += 4
  doc.text(billedByLines, margin, currentY)
  currentY += billedByLines.length * 4.5 + 2

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...primaryColor)
  doc.text('Local Contact Address:', margin, currentY)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(51, 65, 85)
  currentY += 4
  doc.text(localContactLines, margin, currentY)

  // Footer with signature and enquiries is already drawn by drawFooter() in didDrawPage callback
  
  return doc
}

export function DownloadReceiptButton({ invoice, receipt, className = '' }: DownloadReceiptButtonProps) {
  const [showConfirm, setShowConfirm] = useState(false)

  const downloadPdf = async () => {
    const doc = await generateReceiptPDF(invoice, receipt)
    const clientName = invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase()
    doc.save(`${clientName}_receipt.pdf`)
    setShowConfirm(false)
  }

  return (
    <>
      <Button 
        size="sm" 
        onClick={() => setShowConfirm(true)} 
        className={`flex items-center gap-1 ${className}`}
      >
        <Download className="h-4 w-4 mr-1" />
        Download Receipt
      </Button>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Download Receipt</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to download the receipt for <strong>{invoice.clientName}</strong>?
              <br />
              <span className="text-sm text-muted-foreground mt-2 block">
                Receipt #: {receipt.receiptNumber}
              </span>
              <span className="text-sm text-muted-foreground block">
                File: {invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_receipt.pdf
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={downloadPdf}>
              Download
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export function PreviewReceiptButton({ invoice, receipt, className = '' }: DownloadReceiptButtonProps) {
  const [showPreview, setShowPreview] = useState(false)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)

  const handlePreview = async () => {
    const doc = await generateReceiptPDF(invoice, receipt)
    const pdfBlob = doc.output('blob')
    const url = URL.createObjectURL(pdfBlob)
    setPdfUrl(url)
    setShowPreview(true)
  }

  const handleClose = () => {
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl)
      setPdfUrl(null)
    }
    setShowPreview(false)
  }

  return (
    <>
      <Button 
        size="sm" 
        variant="outline"
        onClick={handlePreview}
        className={`flex items-center gap-1 ${className}`}
      >
        <Eye className="h-4 w-4 mr-1" />
        Preview
      </Button>

      <Dialog open={showPreview} onOpenChange={handleClose}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle>Receipt Preview - {invoice.clientName}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 w-full overflow-hidden">
            {pdfUrl && (
              <iframe
                src={pdfUrl}
                className="w-full h-full border-0"
                title="Receipt Preview"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SendEmailReceiptButton({ invoice, receipt, className = '', onEmailSent }: DownloadReceiptButtonProps & { onEmailSent?: () => void }) {
  const [showEmailDialog, setShowEmailDialog] = useState(false);

  const handleSendEmail = async (emailData: { to: string; subject: string; message: string }) => {
    try {
      // Generate PDF
      const doc = await generateReceiptPDF(invoice, receipt);
      const pdfBuffer = doc.output('arraybuffer');
      const base64Pdf = Buffer.from(pdfBuffer).toString('base64');
      
      const clientName = invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const filename = `${clientName}_receipt.pdf`;

      // Convert plain text message to HTML
      const htmlMessage = emailData.message.replace(/\n/g, '<br>');

      // Send email
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: emailData.to,
          subject: emailData.subject,
          html: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">${htmlMessage}</div>`,
          pdfBuffer: base64Pdf,
          pdfFilename: filename,
          documentType: 'receipt',
          documentId: receipt._id
        })
      });

      if (!response.ok) {
        throw new Error('Failed to send email');
      }
      
      // Wait for database to update, then notify parent component
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Notify parent component that email was sent
      if (onEmailSent) {
        onEmailSent();
      }
    } catch (error) {
      console.error('Error sending email:', error);
      throw error;
    }
  };

  const receiptNumber = receipt.receiptNumber || `REC${receipt._id?.slice(-6).toUpperCase()}`;
  const totalPaidFromHistory = Array.isArray(receipt.paymentHistory) && receipt.paymentHistory.length > 0
    ? receipt.paymentHistory.reduce((sum, entry) => sum + (entry.paymentAmount || 0), 0)
    : null
  const resolvedAmountPaid = typeof totalPaidFromHistory === 'number' && totalPaidFromHistory > 0
    ? totalPaidFromHistory
    : (typeof receipt.paymentAmount === 'number'
      ? receipt.paymentAmount
      : (typeof invoice.paymentAmount === 'number' ? invoice.paymentAmount : null))
  const currencyCode = invoice.currency || receipt.currency || (typeof (invoice as any)?.quotationId === 'object' ? (invoice as any).quotationId?.currency : null)

  return (
    <>
      <Button 
        size="sm" 
        variant="outline"
        onClick={() => setShowEmailDialog(true)}
        className={`flex items-center gap-1 ${className}`}
      >
        <Mail className="h-4 w-4 mr-1" />
        Send Email
      </Button>

      <SendEmailDialog
        open={showEmailDialog}
        onOpenChange={setShowEmailDialog}
        documentType="receipt"
        clientName={invoice.clientName}
        clientEmail={invoice.clientEmail || ''}
        documentNumber={receiptNumber}
        paymentInfo={{
          invoiceAmount: typeof invoice.amount === 'number' ? invoice.amount : null,
          amountPaid: typeof resolvedAmountPaid === 'number' ? resolvedAmountPaid : null,
          currencyCode: currencyCode || null
        }}
        onSend={handleSendEmail}
      />
    </>
  );
}
