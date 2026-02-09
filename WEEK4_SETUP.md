# Week 4 Setup Guide: Email & Twilio Integration

This guide covers setting up the backend services for email notifications and Twilio phone integration.

---

## Prerequisites

- Python 3.8+ installed
- Twilio account with phone numbers
- SendGrid account
- Firebase project set up

---

## 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

This installs:
- `sendgrid` - Email service
- `twilio` - Phone integration
- `websockets` - Real-time voice streaming

---

## 2. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Then fill in the required values:

### Twilio Configuration

1. **Get Twilio Credentials:**
   - Go to [Twilio Console](https://console.twilio.com/)
   - Copy Account SID and Auth Token
   - Note your phone numbers for each clinic

2. **Add to `.env`:**
   ```
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your_auth_token
   TWILIO_REDDINGTON_NUMBER=+15551234567
   TWILIO_BELLE_MEAD_NUMBER=+15559876543
   ```

### SendGrid Configuration

1. **Get SendGrid API Key:**
   - Go to [SendGrid Dashboard](https://app.sendgrid.com/)
   - Create API key with "Mail Send" permissions
   - Set up sender email (verify domain)

2. **Add to `.env`:**
   ```
   SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxx
   SENDGRID_FROM_EMAIL=noreply@mayadental.com
   REDDINGTON_EMAIL=admin@reddington.dental
   BELLE_MEAD_EMAIL=admin@bellemead.dental
   ```

### Other Configuration

- `GEMINI_API_KEY` - From Google AI Studio
- `GOOGLE_APPLICATION_CREDENTIALS` - Path to Firebase service account JSON
- `STRIPE_SECRET_KEY` - From Stripe Dashboard (if using billing)

---

## 3. Test Email Service

Test that SendGrid is configured correctly:

```python
# Run in Python shell
from services.email_service import get_email_service

email_service = get_email_service()
result = email_service.send_test_email('your-email@example.com')
print(result)
```

You should receive a test email with sample patient information.

---

## 4. Configure Twilio Webhooks

### For Local Development (with ngrok)

1. **Install ngrok:**
   ```bash
   npm install -g ngrok
   ```

2. **Start backend server:**
   ```bash
   uvicorn main:app --reload --port 8000
   ```

3. **Start ngrok tunnel:**
   ```bash
   ngrok http 8000
   ```

4. **Configure Twilio webhooks:**
   - Go to Twilio Console → Phone Numbers
   - For each clinic's number, set:
     - **Voice URL:** `https://your-ngrok-url.ngrok.io/api/twilio/voice/reddington`
     - **Voice Method:** POST
     - **Status Callback:** `https://your-ngrok-url.ngrok.io/api/twilio/status-callback`

### For Production

Replace ngrok URL with your production domain:

```
https://your-domain.com/api/twilio/voice/reddington
https://your-domain.com/api/twilio/voice/belle_mead
```

---

## 5. Test Twilio Integration

### Test Incoming Call

1. Call one of your Twilio numbers
2. Wait 5 rings (25 seconds)
3. Voice agent (Maya) should answer
4. Provide patient information
5. Check that email notification is sent

### Test Direct Voice Agent

For immediate connection without delay:

- Use endpoint: `/api/twilio/voice-direct/{clinic_id}`

---

## 6. Verify Configuration

Run the configuration check script:

```python
from config.clinic_config import check_environment, get_missing_env_vars

# Check all required environment variables
env_status = check_environment()
print("Environment Status:", env_status)

# List missing variables
missing = get_missing_env_vars()
if missing:
    print("Missing variables:", missing)
else:
    print("All environment variables configured!")
```

---

## 7. How It Works

### Incoming Call Flow

```
1. Patient calls Twilio number
2. Twilio webhook → /api/twilio/voice/{clinic_id}
3. TwiML response with 25-second pause (5 rings)
4. If unanswered, connect to WebSocket
5. Voice streaming: Twilio ↔ Backend ↔ Gemini
6. AI collects patient information
7. Data saved to Firestore
8. Email sent to clinic notification address
```

### Email Notification Flow

```
1. Voice agent calls savePatientInquiry tool
2. Backend creates inquiry in Firestore
3. Email service triggered automatically
4. SendGrid sends formatted email
5. Clinic receives patient information
6. Email includes: name, phone, email, insurance, reason
```

---

## 8. Troubleshooting

### Email Not Sending

- Check SendGrid API key is valid
- Verify sender email is verified in SendGrid
- Check logs for errors: `tail -f backend.log`
- Test with `send_test_email()` function

### Twilio Not Connecting

- Verify webhook URLs are correct in Twilio console
- Check ngrok tunnel is running (for local development)
- Ensure WebSocket connection is working
- Check Twilio debugger for error details

### Voice Agent Not Responding

- Verify Gemini API key is valid
- Check voice script is loaded correctly
- Review WebSocket connection logs
- Ensure audio format conversion is working

---

## 9. Production Deployment

### Required Changes

1. **Update CORS origins in `main.py`:**
   ```python
   allow_origins=[
       "https://your-frontend-domain.com"
   ]
   ```

2. **Use production URLs for Twilio webhooks**

3. **Enable HTTPS/WSS for WebSocket connections**

4. **Set up monitoring and logging:**
   - Track email delivery rates
   - Monitor call success/failure
   - Log all patient inquiries

5. **Configure rate limiting** (if needed)

---

## 10. Next Steps

After Week 4 is complete:

- **Week 5:** Build full Clinic Admin Portal with inquiry management
- **Week 6:** Build Developer Admin Portal with advanced features
- **Week 7:** Testing, security audit, and optimization

---

## Useful Commands

```bash
# Start backend server
uvicorn main:app --reload --port 8000

# Start ngrok tunnel
ngrok http 8000

# Install dependencies
pip install -r requirements.txt

# Test email
python -c "from services.email_service import get_email_service; print(get_email_service().send_test_email('test@example.com'))"

# Check configuration
python -c "from config.clinic_config import check_environment; print(check_environment())"
```

---

## Environment Variables Checklist

- [ ] `TWILIO_ACCOUNT_SID`
- [ ] `TWILIO_AUTH_TOKEN`
- [ ] `TWILIO_REDDINGTON_NUMBER`
- [ ] `TWILIO_BELLE_MEAD_NUMBER`
- [ ] `SENDGRID_API_KEY`
- [ ] `SENDGRID_FROM_EMAIL`
- [ ] `REDDINGTON_EMAIL`
- [ ] `BELLE_MEAD_EMAIL`
- [ ] `GEMINI_API_KEY`
- [ ] `GOOGLE_APPLICATION_CREDENTIALS`

---

**Questions or Issues?**

Check the logs in `backend/logs/` or contact support.
