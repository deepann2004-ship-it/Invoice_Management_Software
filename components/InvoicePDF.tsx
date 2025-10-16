'use client';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Button } from "@/components/ui/button";
import { Download, Eye, Mail, CheckCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useState } from "react";
import { SendEmailDialog } from '@/components/SendEmailDialog';

// Add autoTable to jsPDF prototype
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface Invoice {
  _id: string;
  invoiceNumber?: string;
  quotationNumber?: string;
  quotation?: {
    quotationNumber?: string;
    _id: string;
  };
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  clientAddress?: string;
  subject?: string;
  dueDate?: string;
  amount: number;
  originalAmount: number;
  negotiatedAmount: number;
  createdAt: string;
  lineItems?: Array<{
    name?: string;
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }>;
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

const numberWords = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen'
]

const tensWords = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety'
]

function convertHundreds(num: number) {
  let result = ''
  const hundred = Math.floor(num / 100)
  const remainder = num % 100

  if (hundred > 0) {
    result += `${numberWords[hundred]} Hundred`
  }

  if (remainder > 0) {
    if (result) result += ' '
    if (remainder < 20) {
      result += numberWords[remainder]
    } else {
      const tens = Math.floor(remainder / 10)
      const units = remainder % 10
      result += tensWords[tens]
      if (units > 0) {
        result += ` ${numberWords[units]}`
      }
    }
  }

  return result.trim()
}

function convertNumberToWords(amount: number) {
  if (amount === 0) return 'Zero'

  const units = ['Crore', 'Lakh', 'Thousand', 'Hundred']
  const divisors = [10000000, 100000, 1000, 100]

  let words: string[] = []
  let remainder = Math.floor(amount)

  divisors.forEach((divisor, index) => {
    if (remainder >= divisor) {
      const quotient = Math.floor(remainder / divisor)
      remainder = remainder % divisor
      const word = convertHundreds(quotient)
      if (word) {
        words.push(`${word} ${units[index]}`.trim())
      }
    }
  })

  if (remainder > 0) {
    words.push(convertHundreds(remainder))
  }

  return words.join(' ').trim()
}

function formatCurrency(amount: number) {
  return Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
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
    console.warn('Unable to load logo for invoice PDF:', error)
    return null
  }
}

async function generateInvoicePDF(invoice: Invoice): Promise<jsPDF> {
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;

    const primaryColor: [number, number, number] = [8, 30, 79]; // #153273
    const accentColor: [number, number, number] = [234, 179, 8]; // golden yellow
    const lightPanel: [number, number, number] = [248, 250, 252];

    const invoiceDate = new Date(invoice.createdAt);
    const dueDate = invoice.dueDate ? new Date(invoice.dueDate) : new Date(invoiceDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    // Load logo once
    const logoCandidates = ['/fortumars-logo.png', '/fortumars-logo.jpg', '/fortumars-logo.jpeg'];
    let logoDataUrl: string | null = null;
    for (const path of logoCandidates) {
      logoDataUrl = await loadImageAsDataURL(path);
      if (logoDataUrl) break;
    }

    // Function to draw header on each page
    const drawHeader = (pageNumber: number) => {
      const headerHeight = 80;
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, pageWidth, headerHeight, 'F');

      const logoBlockWidth = 95;
      const logoBlockHeight = 28;
      const logoBlockX = margin;
      const logoBlockY = margin - 4;

      if (logoDataUrl) {
        doc.addImage(logoDataUrl, 'PNG', logoBlockX, logoBlockY, logoBlockWidth, logoBlockHeight, undefined, 'FAST');
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(255, 255, 255);
        doc.text('FORTUMARS', logoBlockX + logoBlockWidth / 2, logoBlockY + logoBlockHeight / 2 + 3, { align: 'center' });
      }

      const headerTextRight = pageWidth - margin;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(24);
      doc.setTextColor(...accentColor);
      const titleY = logoBlockY + 10;
      doc.text('INVOICE', headerTextRight, titleY, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(255, 255, 255);
      const metaStartY = titleY + 6;
      const invoiceNum = invoice.invoiceNumber || `INV${invoice._id.slice(-6).toUpperCase()}`;
      const quotationNum = invoice.quotationNumber || (invoice._id ? `QUO${invoice._id.slice(-6).toUpperCase()}` : null);
      doc.text(`Invoice No: ${invoiceNum}`, headerTextRight, metaStartY, { align: 'right' });
      doc.text(`Invoice Date: ${invoiceDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`, headerTextRight, metaStartY + 6, { align: 'right' });
      doc.text(`Due Date: ${dueDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`, headerTextRight, metaStartY + 12, { align: 'right' });
      if (quotationNum) {
        doc.text(`Quotation No: ${quotationNum}`, headerTextRight, metaStartY + 18, { align: 'right' });
      }

      // Only show client details on first page
      if (pageNumber === 1) {
        const recipientY = logoBlockY + logoBlockHeight + 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(255, 255, 255);
        doc.text('To:', margin, recipientY);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        let yOffset = recipientY + 6;
        doc.text(invoice.clientName, margin, yOffset);
        if (invoice.clientPhone) {
          yOffset += 5;
          doc.text(`${invoice.clientPhone}`, margin, yOffset);
        }
        if (invoice.clientEmail) {
          yOffset += 5;
          doc.text(`${invoice.clientEmail}`, margin, yOffset);
        }
      }

      // Yellow contact highlight with icon
      const highlightTop = headerHeight - 6;
      const highlightHeight = 10;
      doc.setFillColor(...accentColor);
      doc.rect(0, highlightTop, pageWidth, highlightHeight, 'F');

      // Smaller icon
      const iconCenterX = margin + 5;
      const iconCenterY = highlightTop + highlightHeight / 2;
      const iconSize = 2.5;
      doc.setFillColor(...primaryColor);
      doc.circle(iconCenterX, iconCenterY, iconSize, 'F');
      doc.setFillColor(255, 255, 255);
      doc.circle(iconCenterX, iconCenterY - 0.5, 1.3, 'F');
      doc.triangle(iconCenterX, iconCenterY + 1.6, iconCenterX - 0.9, iconCenterY + 0.1, iconCenterX + 0.9, iconCenterY + 0.1, 'F');
      doc.setFillColor(...accentColor);
      doc.circle(iconCenterX, iconCenterY - 0.5, 0.6, 'F');

      // Better aligned text - Display client address only
      doc.setTextColor(...primaryColor);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const highlightText = invoice.clientAddress || companyDetails.address;
      const textStartX = margin + 13;
      const highlightLines = doc.splitTextToSize(highlightText, pageWidth - textStartX - margin);
      doc.text(highlightLines, textStartX, iconCenterY, {
        baseline: 'middle',
      });
    };

    // Function to draw footer with signature and enquiries on each page
    const drawFooter = () => {
      const footerBandHeight = 14;
      const footerBandY = pageHeight - footerBandHeight;
      
      // Draw signature and enquiries above footer band
      const signatureY = footerBandY - 16;
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text('For enquiries, email info@fortumars.com or call +91 78069 66379', margin, signatureY + 5);
      doc.text(signature.name, pageWidth - margin, signatureY, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(signature.title, pageWidth - margin, signatureY + 5, { align: 'right' });
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('*System-generated document. No physical signature required.', pageWidth / 2, footerBandY - 2, { align: 'center' });
      
      // Draw footer band
      doc.setFillColor(...accentColor);
      doc.rect(0, footerBandY, pageWidth, footerBandHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...primaryColor);
      doc.text('India | UK | Singapore | UAE | Africa | Sri Lanka', pageWidth / 2, footerBandY + 9, { align: 'center' });
    };

    // Draw initial header
    drawHeader(1);
    
    const headerHeight = 80;
    const highlightHeight = 10;
    const contentStartY = headerHeight + highlightHeight + 6;

    // Line items table
    const items = (invoice.lineItems && invoice.lineItems.length > 0)
      ? invoice.lineItems.map((li) => ({
          name: li.name,
          description: li.description,
          quantity: li.quantity,
          rate: formatCurrency(li.unitPrice || 0),
          amount: formatCurrency(li.amount || 0),
        }))
      : [
          {
            name: undefined,
            description: invoice.subject || 'Service/Product',
            quantity: 1,
            rate: formatCurrency(invoice.amount),
            amount: formatCurrency(invoice.amount),
          },
        ];
    
    // Calculate reserved space for footer content
    const footerBandHeight = 14;
    const reservedBottomSpace = footerBandHeight + 25;
    
    autoTable(doc, {
      startY: contentStartY,
      margin: { left: margin, right: margin, top: headerHeight + highlightHeight + 6, bottom: reservedBottomSpace },
      head: [['DESCRIPTION', 'QTY', 'RATE', 'AMOUNT']],
      body: items.map(item => {
        const itemName = item.name || item.description;
        const hasDescription = item.name && item.description;
        const descriptionText = hasDescription 
          ? `${itemName}\n${item.description}` 
          : itemName;
        return [descriptionText, item.quantity, item.rate, item.amount];
      }),
      styles: {
        fontSize: 10,
        cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
        textColor: [30, 41, 59],
        halign: 'left',
        minCellHeight: 0,
        cellWidth: 'wrap',
      },
      rowPageBreak: 'avoid',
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
        fillColor: [241, 245, 249]
      },
      willDrawCell: (data: any) => {
        // Calculate proper cell height for items with name and description
        if (data.section === 'body') {
          // Only calculate for the first column, but apply to all columns in the row
          if (data.column.index === 0) {
            const cellText = data.cell.raw || '';
            if (typeof cellText === 'string' && cellText.includes('\n')) {
              const lines = cellText.split('\n');
              const maxWidth = data.cell.width - 4;
              
              // Calculate height for name (bold, 10pt)
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(10);
              const nameLines = doc.splitTextToSize(lines[0], maxWidth);
              let totalHeight = nameLines.length * 5 + 6;
              
              // Calculate height for description (normal, 8pt)
              if (lines[1]) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                const descLines = doc.splitTextToSize(lines[1], maxWidth);
                totalHeight += descLines.length * 4 + 2;
              }
              
              // Store the calculated height for this row
              const rowHeight = Math.max(totalHeight, 12);
              
              // Apply the same height to all cells in this row
              data.row.height = rowHeight;
              Object.values(data.row.cells).forEach((cell: any) => {
                cell.height = rowHeight;
              });
            }
          }
        }
      },
      didDrawCell: (data: any) => {
        // Make item name bold and description smaller with text wrapping
        if (data.section === 'body' && data.column.index === 0) {
          const cellText = data.cell.raw || '';
          if (typeof cellText === 'string' && cellText.includes('\n')) {
            const lines = cellText.split('\n');
            const cellX = data.cell.x + 2;
            const maxWidth = data.cell.width - 4;
            
            // Get the background color from the cell styles
            const bgColor = data.cell.styles.fillColor;
            
            // Clear the cell content (it was already drawn) with correct background
            doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
            doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
            
            // Calculate total content height
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            const nameLines = doc.splitTextToSize(lines[0], maxWidth);
            let totalContentHeight = nameLines.length * 5;
            
            let descLines: any[] = [];
            if (lines[1]) {
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8);
              descLines = doc.splitTextToSize(lines[1], maxWidth);
              totalContentHeight += descLines.length * 4;
            }
            
            // Calculate starting Y position to center content
            const cellCenterY = data.cell.y + (data.cell.height / 2);
            let cellY = cellCenterY - (totalContentHeight / 2) + 3;
            
            // Draw item name in bold
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            doc.setTextColor(30, 41, 59);
            doc.text(nameLines, cellX, cellY);
            cellY += nameLines.length * 5;
            
            // Draw description in normal font, smaller size with wrapping
            if (lines[1]) {
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8);
              doc.setTextColor(100, 116, 139);
              doc.text(descLines, cellX, cellY);
            }
          }
        }
      },
      columnStyles: {
        0: { cellWidth: 90, valign: 'top' },
        1: { halign: 'center', cellWidth: 22, valign: 'middle' },
        2: { halign: 'right', cellWidth: 29, valign: 'middle' },
        3: { halign: 'right', cellWidth: 29, valign: 'middle' }
      },
      didDrawPage: (data: any) => {
        // Draw header and footer on each page
        if (data.pageNumber > 1) {
          drawHeader(data.pageNumber);
        }
        drawFooter();
      }
    });

    // Helper function to check if content fits on current page
    const footerBandY = pageHeight - footerBandHeight;
    const signatureStartY = footerBandY - 16; // Where signature and enquiries start
    
    const checkAndAddPage = (requiredSpace: number, currentY: number): number => {
      // Only add page if content would overlap with signature/enquiries area
      if (currentY + requiredSpace > signatureStartY - 3) {
        doc.addPage();
        const pageCount = doc.getNumberOfPages();
        drawHeader(pageCount);
        drawFooter();
        return headerHeight + highlightHeight + 6;
      }
      return currentY;
    };

    let currentY = (doc as any).lastAutoTable.finalY + 12;
    const subtotal = invoice.originalAmount || invoice.amount;
    const negotiation = invoice.negotiatedAmount || 0;
    const total = invoice.amount;
    const summaryLabelX = pageWidth - margin - 58;

    const amountWords = `${convertNumberToWords(total)} Rupees Only`;

    // Don't check - let summary render, it's compact
    let summaryY = currentY;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...primaryColor);
    doc.text('Original Amount', summaryLabelX, summaryY);
    doc.setFont('helvetica', 'normal');
    doc.text(formatCurrency(subtotal), pageWidth - margin, summaryY, { align: 'right' });

    if (negotiation !== 0) {
      summaryY += 6;
      doc.setFont('helvetica', 'bold');
      doc.text('Negotiation', summaryLabelX, summaryY);
      doc.setFont('helvetica', 'normal');
      const negSign = negotiation < 0 ? '- ' : '+ ';
      doc.text(`${negSign}${formatCurrency(Math.abs(negotiation))}`, pageWidth - margin, summaryY, { align: 'right' });
    }

    const totalBarY = summaryY + 8;
    const totalBarHeight = 14;
    const totalBarWidth = 72;
    const totalBarX = pageWidth - margin - totalBarWidth;
    doc.setFillColor(...primaryColor);
    doc.rect(totalBarX, totalBarY, totalBarWidth, totalBarHeight, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Total', totalBarX + 5, totalBarY + 9);
    doc.text(formatCurrency(total), pageWidth - margin - 5, totalBarY + 9, { align: 'right' });
    const summaryBottom = totalBarY + totalBarHeight;

    const wordsY = summaryBottom + 6;
    doc.setTextColor(...primaryColor);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const wordsWrap = doc.splitTextToSize(amountWords, pageWidth - 2 * margin);
    doc.text(wordsWrap, totalBarX + totalBarWidth / 2, wordsY, { align: 'center' });
    const wordsBottom = wordsY + wordsWrap.length * 5;

    const defaultTerms = [
      'Payment is due within 30 days from the date of invoice. Overdue interest @ 18% per annum will be charged on delayed payments.',
      'This invoice is valid only for the items and quantities listed herein unless otherwise stated.',
      'For any queries regarding this invoice, please contact our support desk.'
    ];
    const termsLines = [...defaultTerms];

    // Start terms section
    currentY = wordsBottom + 10;
    const termsContentTop = currentY;
    const termsColumnWidth = pageWidth - 2 * margin;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...primaryColor);
    doc.text('PAYMENT TERMS', margin, termsContentTop);
    
    let currentTermY = termsContentTop + 8;
    const lineHeight = 4.5;
    
    termsLines.forEach((line: string) => {
      // Check if this term would overlap signature area
      currentTermY = checkAndAddPage(6, currentTermY);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const wrapped = doc.splitTextToSize(line, termsColumnWidth);
      doc.text(wrapped, margin, currentTermY);
      currentTermY += wrapped.length * lineHeight;
      currentTermY += 1;
    });
    
    const termsBottom = currentTermY;

    // Start contact block - check if it fits
    currentY = termsBottom + 2;
    
    // Calculate total height needed for contact block
    const billedByText = 'UK Head Quarters, Suite 18, Horizon Business Park Innovation Avenue, Northbridge, London, W1A 5XZ, United Kingdom';
    const billedByLines = doc.splitTextToSize(billedByText, pageWidth - 2 * margin);
    const localContactText = 'FortuMars Ignition Unit, IT Park KIT Campus, Pappampatti Pirivu, Coimbatore, Tamilnadu, India. Phone: +91 78069 66379 | Email: info@fortumars.com | www.fortumars.com';
    const localContactLines = doc.splitTextToSize(localContactText, pageWidth - 2 * margin);
    const contactBlockHeight = 3 + 4 + (billedByLines.length * 4.5) + 2 + 4 + (localContactLines.length * 5);
    
    // Check if contact block would overlap signature
    currentY = checkAndAddPage(contactBlockHeight, currentY);
    
    doc.setDrawColor(226, 232, 240);
    const preContactSeparatorY = currentY;
    doc.line(margin, preContactSeparatorY, pageWidth - margin, preContactSeparatorY);

    const contactBlockY = preContactSeparatorY + 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...primaryColor);
    doc.text('Billed By:', margin, contactBlockY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const billedByTextY = contactBlockY + 4;
    doc.text(billedByLines, margin, billedByTextY);
    const billedByBottom = billedByTextY + billedByLines.length * 4.5;

    const contactDetailsY = billedByBottom + 2;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...primaryColor);
    doc.text('Local Contact Address:', margin, contactDetailsY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const localContactTextY = contactDetailsY + 4;
    doc.text(localContactLines, margin, localContactTextY);

    // Footer with signature and enquiries is already drawn by drawFooter() in didDrawPage callback
    
    return doc;
}

export function DownloadInvoiceButton({ invoice }: { invoice: Invoice }) {
  const [showConfirm, setShowConfirm] = useState(false)

  const downloadPdf = async () => {
    const doc = await generateInvoicePDF(invoice)
    const clientName = invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase()
    doc.save(`${clientName}_invoice.pdf`)
    setShowConfirm(false)
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setShowConfirm(true)} className="flex items-center gap-1">
        <Download className="h-4 w-4 mr-1" />
        Download Invoice
      </Button>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Download Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to download the invoice for <strong>{invoice.clientName}</strong>?
              <br />
              <span className="text-sm text-muted-foreground mt-2 block">
                File: {invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_invoice.pdf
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

export function PreviewInvoiceButton({ invoice }: { invoice: Invoice }) {
  const [showPreview, setShowPreview] = useState(false)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)

  const handlePreview = async () => {
    const doc = await generateInvoicePDF(invoice)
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
        className="flex items-center gap-1"
      >
        <Eye className="h-4 w-4 mr-1" />
        Preview
      </Button>

      <Dialog open={showPreview} onOpenChange={handleClose}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle>Invoice Preview - {invoice.clientName}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 w-full overflow-hidden">
            {pdfUrl && (
              <iframe
                src={pdfUrl}
                className="w-full h-full border-0"
                title="Invoice Preview"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SendEmailInvoiceButton({ invoice, onEmailSent }: { invoice: Invoice; onEmailSent?: () => void }) {
  const [showEmailDialog, setShowEmailDialog] = useState(false);

  const handleSendEmail = async (emailData: { to: string; subject: string; message: string }) => {
    try {
      // Generate PDF
      const doc = await generateInvoicePDF(invoice);
      const pdfBuffer = doc.output('arraybuffer');
      const base64Pdf = Buffer.from(pdfBuffer).toString('base64');
      
      const clientName = invoice.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const filename = `${clientName}_invoice.pdf`;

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
          documentType: 'invoice',
          documentId: invoice._id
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

  const invoiceNumber = invoice.invoiceNumber || `INV${invoice._id?.slice(-6).toUpperCase()}`;

  return (
    <>
      <Button 
        size="sm" 
        variant="outline"
        onClick={() => setShowEmailDialog(true)}
        className="flex items-center gap-1"
      >
        <Mail className="h-4 w-4 mr-1" />
        Send Email
      </Button>

      <SendEmailDialog
        open={showEmailDialog}
        onOpenChange={setShowEmailDialog}
        documentType="invoice"
        clientName={invoice.clientName}
        clientEmail={invoice.clientEmail || ''}
        documentNumber={invoiceNumber}
        onSend={handleSendEmail}
      />
    </>
  );
}
