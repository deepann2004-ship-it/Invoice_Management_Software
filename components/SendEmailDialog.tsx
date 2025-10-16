"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Mail, Loader2, CheckCircle2 } from "lucide-react"

interface SendEmailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  documentType: 'quotation' | 'invoice' | 'receipt'
  clientName: string
  clientEmail: string
  documentNumber: string
  onSend: (emailData: { to: string; subject: string; message: string }) => Promise<void>
  paymentInfo?: {
    invoiceAmount?: number | null
    amountPaid?: number | null
    currencyCode?: string | null
  }
}

export function SendEmailDialog({
  open,
  onOpenChange,
  documentType,
  clientName,
  clientEmail,
  documentNumber,
  onSend,
  paymentInfo
}: SendEmailDialogProps) {
  const [to, setTo] = useState(clientEmail)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  // Set default subject and message based on document type
  useEffect(() => {
    const documentTypeLabel = documentType.charAt(0).toUpperCase() + documentType.slice(1)
    const defaultSubject = `${documentTypeLabel} from FortuMars AI Technologies`
    
    let defaultMessage = ''
    if (documentType === 'quotation') {
      defaultMessage = `Dear ${clientName},

Thank you for your interest in our services. Please find attached the quotation as requested.

This quotation is valid for 7 days from the date of issue. Should you have any questions or require any clarifications, please do not hesitate to contact us.

We look forward to the opportunity to work with you.

Best regards,
FortuMars AI Technologies & Business Solutions
Phone: +91 78069 66379
Email: info@fortumars.com
Website: www.fortumars.com`
    } else if (documentType === 'invoice') {
      defaultMessage = `Dear ${clientName},

Thank you for your business. Please find attached the invoice for your recent purchase.

Payment is due within 30 days from the date of invoice. If you have any questions regarding this invoice, please contact us at your earliest convenience.

We appreciate your prompt payment and continued partnership.

Best regards,
FortuMars AI Technologies & Business Solutions
Phone: +91 78069 66379
Email: info@fortumars.com
Website: www.fortumars.com`
    } else if (documentType === 'receipt') {
      const amountPaid = typeof paymentInfo?.amountPaid === 'number' ? paymentInfo.amountPaid : null
      const invoiceAmount = typeof paymentInfo?.invoiceAmount === 'number' ? paymentInfo.invoiceAmount : null
      const currencyCode = paymentInfo?.currencyCode ?? null

      const formatAmount = (value: number) => {
        const formatted = value.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
        return currencyCode ? `${currencyCode} ${formatted}` : formatted
      }

      let paymentMessage = `Thank you for your payment. Please find attached the receipt confirming your payment.`

      if (invoiceAmount !== null && invoiceAmount > 0 && amountPaid !== null) {
        const remaining = invoiceAmount - amountPaid
        const isFullPayment = Math.abs(remaining) <= 0.01
        const paymentRatio = amountPaid / invoiceAmount
        const isHalfPayment = !isFullPayment && paymentRatio > 0 && Math.abs(paymentRatio - 0.5) <= 0.05

        if (isFullPayment) {
          paymentMessage = `Thank you for completing the full payment of ${formatAmount(amountPaid)}. Please find attached the receipt confirming your payment.`
        } else if (isHalfPayment) {
          paymentMessage = `Thank you for completing half of the payment by paying ${formatAmount(amountPaid)}. The remaining balance is ${formatAmount(Math.max(remaining, 0))}. Please find attached the receipt for this payment.`
        } else if (remaining > 0) {
          paymentMessage = `Thank you for your partial payment of ${formatAmount(amountPaid)}. The remaining balance is ${formatAmount(remaining)}. Please find attached the receipt for this payment.`
        } else if (remaining < -0.01) {
          paymentMessage = `Thank you for your payment of ${formatAmount(amountPaid)}. Our records show this exceeds the invoice total of ${formatAmount(invoiceAmount)}; we will reconcile the difference shortly. Please find attached the receipt for this payment.`
        }
      }

      defaultMessage = `Dear ${clientName},

${paymentMessage}

This receipt serves as proof of payment for your records. If you have any questions or concerns, please feel free to reach out to us.

We appreciate your business and look forward to serving you again.

Best regards,
FortuMars AI Technologies & Business Solutions
Phone: +91 78069 66379
Email: info@fortumars.com
Website: www.fortumars.com`
    }
    
    setSubject(defaultSubject)
    setMessage(defaultMessage)
  }, [documentType, clientName, paymentInfo])

  const handleSend = async () => {
    setSending(true)
    setSent(false)
    
    try {
      await onSend({ to, subject, message })
      setSent(true)
      
      // Close dialog after 2 seconds to show success message and allow data refresh
      setTimeout(() => {
        onOpenChange(false)
        setSent(false)
      }, 2000)
    } catch (error) {
      console.error('Failed to send email:', error)
    } finally {
      setSending(false)
    }
  }

  const handleClose = () => {
    if (!sending) {
      onOpenChange(false)
      // Reset form after closing
      setTimeout(() => {
        setSent(false)
      }, 300)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Send {documentType.charAt(0).toUpperCase() + documentType.slice(1)} via Email
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="to">To</Label>
            <Input
              id="to"
              type="email"
              placeholder="client@example.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              disabled={sending}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              placeholder="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={sending}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea
              id="message"
              placeholder="Email message"
              value={message}
              readOnly
              rows={12}
              className="resize-none bg-gray-700 text-gray-100 border-gray-600 cursor-not-allowed"
            />
          </div>
          
          {sent && (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-md">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Email sent successfully!</span>
            </div>
          )}
        </div>
        
        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={sending}
          >
            Close
          </Button>
          <Button
            onClick={handleSend}
            disabled={sending || !to || !subject || !message}
          >
            {sending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" />
                Send Email
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
