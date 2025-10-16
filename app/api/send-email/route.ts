import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { connectDB } from '@/lib/db';
import { QuotationModel } from '@/lib/models/Quotation';
import { InvoiceModel } from '@/lib/models/Invoice';
import { ReceiptModel } from '@/lib/models/Receipt';

export async function POST(request: NextRequest) {
  try {
    const { to, subject, html, pdfBuffer, pdfFilename, documentType, documentId } = await request.json();

    // Validate required fields
    if (!to || !subject || !html || !pdfBuffer || !pdfFilename) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    // Convert base64 buffer back to Buffer
    const pdfBufferData = Buffer.from(pdfBuffer, 'base64');

    // Send email
    await transporter.sendMail({
      from: `"FortuMars AI Technologies" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      attachments: [
        {
          filename: pdfFilename,
          content: pdfBufferData,
          contentType: 'application/pdf',
        },
      ],
    });

    // Mark document as emailSent in database
    if (documentId && documentType) {
      console.log('Updating document:', documentType, documentId);
      await connectDB();
      
      let result;
      if (documentType === 'quotation') {
        result = await QuotationModel.findByIdAndUpdate(documentId, { emailSent: true }, { new: true });
      } else if (documentType === 'invoice') {
        result = await InvoiceModel.findByIdAndUpdate(documentId, { emailSent: true }, { new: true });
      } else if (documentType === 'receipt') {
        result = await ReceiptModel.findByIdAndUpdate(documentId, { emailSent: true }, { new: true });
      }
      console.log('Document updated:', result?.emailSent);
    }

    return NextResponse.json({ success: true, message: 'Email sent successfully' });
  } catch (error: any) {
    console.error('Email sending error:', error);
    return NextResponse.json(
      { error: 'Failed to send email', details: error.message },
      { status: 500 }
    );
  }
}
