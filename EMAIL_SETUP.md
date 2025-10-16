# Email Setup Guide

This guide will help you set up email functionality to send quotations, invoices, and receipts directly to clients.

## Features

- **Send Email Button**: Available for quotations, invoices, and receipts in the employee dashboard
- **Professional Email Templates**: Pre-formatted professional emails for each document type
- **PDF Attachments**: Automatically attaches the generated PDF to the email
- **Customizable**: Edit email subject and message before sending
- **Reusable**: Send multiple emails for the same document

## Setup Instructions

### 1. Install Dependencies

Run the following command to install nodemailer:

```bash
npm install
```

### 2. Configure SMTP Settings

#### For Gmail:

1. **Enable 2-Factor Authentication**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable 2-Step Verification

2. **Generate App Password**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" and "Other (Custom name)"
   - Enter "Invoice App" as the name
   - Click "Generate"
   - Copy the 16-character password

3. **Update .env.local**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your_email@gmail.com
   SMTP_PASS=your_16_character_app_password
   ```

#### For Outlook/Hotmail:

```env
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@outlook.com
SMTP_PASS=your_password
```

#### For Yahoo:

```env
SMTP_HOST=smtp.mail.yahoo.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@yahoo.com
SMTP_PASS=your_app_password
```

### 3. Restart Development Server

After updating `.env.local`, restart your development server:

```bash
npm run dev
```

## Usage

### Sending Emails

1. **Navigate to Employee Dashboard**
   - Go to "My Quotations", "My Invoices", or "Payment Receipts" tab

2. **Locate the Document**
   - Find the approved quotation, invoice, or receipt you want to send

3. **Click "Send Email" Button**
   - The button appears next to Preview and Download buttons
   - Only visible for approved documents

4. **Customize Email**
   - **To**: Pre-filled with client email (editable)
   - **Subject**: Professional subject line (editable)
   - **Message**: Professional message template (editable)

5. **Send**
   - Click "Send Email" button
   - Wait for confirmation message
   - Email can be sent multiple times if needed

### Email Templates

#### Quotation Email
```
Subject: Quotation QUO123456 from FortuMars AI Technologies

Dear [Client Name],

Thank you for your interest in our services. Please find attached 
the quotation QUO123456 as requested.

This quotation is valid for 7 days from the date of issue...
```

#### Invoice Email
```
Subject: Invoice INV123456 from FortuMars AI Technologies

Dear [Client Name],

Thank you for your business. Please find attached the invoice 
INV123456 for your recent purchase.

Payment is due within 30 days from the date of invoice...
```

#### Receipt Email
```
Subject: Receipt REC123456 from FortuMars AI Technologies

Dear [Client Name],

Thank you for your payment. Please find attached the receipt 
REC123456 confirming your payment.

This receipt serves as proof of payment for your records...
```

## Troubleshooting

### Email Not Sending

1. **Check SMTP Credentials**
   - Verify SMTP_USER and SMTP_PASS in `.env.local`
   - For Gmail, ensure you're using App Password, not regular password

2. **Check Network Connection**
   - Ensure your server can connect to the SMTP server
   - Check firewall settings

3. **Check Console Logs**
   - Open browser console for error messages
   - Check server logs for detailed error information

### Gmail Specific Issues

- **"Invalid credentials"**: Use App Password, not regular password
- **"Less secure apps"**: Not needed with App Passwords
- **"Daily limit exceeded"**: Gmail has sending limits (500 emails/day for free accounts)

### Common Errors

- **ECONNREFUSED**: SMTP server unreachable - check host and port
- **EAUTH**: Authentication failed - check credentials
- **ETIMEDOUT**: Connection timeout - check network/firewall

## Security Best Practices

1. **Never commit .env.local** - Already in .gitignore
2. **Use App Passwords** - Don't use your main email password
3. **Rotate credentials** - Change passwords periodically
4. **Monitor usage** - Check for unauthorized email sending
5. **Rate limiting** - Consider implementing rate limits for production

## API Endpoint

The email functionality uses `/api/send-email` endpoint:

```typescript
POST /api/send-email
Content-Type: application/json

{
  "to": "client@example.com",
  "subject": "Invoice INV123456",
  "html": "<div>Email content</div>",
  "pdfBuffer": "base64_encoded_pdf",
  "pdfFilename": "invoice.pdf",
  "documentType": "invoice"
}
```

## Support

For issues or questions:
- Email: info@fortumars.com
- Phone: +91 78069 66379
