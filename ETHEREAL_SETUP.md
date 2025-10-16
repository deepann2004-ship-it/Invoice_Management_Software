# Ethereal Email Setup (For Testing)

Ethereal is a fake SMTP service perfect for testing email functionality without sending real emails.

## Quick Setup (2 minutes)

1. **Get Free Test Account**
   - Go to: https://ethereal.email/create
   - Click "Create Ethereal Account"
   - Copy the credentials shown

2. **Update .env.local**
   ```env
   SMTP_HOST=smtp.ethereal.email
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your_ethereal_username@ethereal.email
   SMTP_PASS=your_ethereal_password
   ```

3. **Restart Server**
   ```bash
   npm run dev
   ```

4. **Test Email**
   - Send an email from your app
   - Go to: https://ethereal.email/messages
   - View your sent email (with PDF attachment!)

## Benefits

✅ No Gmail setup hassle
✅ No 2FA required
✅ See emails instantly in browser
✅ Perfect for development/testing
✅ Free forever

## For Production

Once you're ready for production, switch back to Gmail or use:
- SendGrid (free tier: 100 emails/day)
- Mailgun (free tier: 5000 emails/month)
- AWS SES (very cheap)
