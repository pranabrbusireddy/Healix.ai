# MayaDental Deployment Guide

Complete deployment instructions for production environment.

---

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Environment Setup](#environment-setup)
3. [Firebase/Firestore Configuration](#firebasefirestore-configuration)
4. [Twilio Setup](#twilio-setup)
5. [SendGrid Email Setup](#sendgrid-email-setup)
6. [Backend Deployment](#backend-deployment)
7. [Frontend Deployment](#frontend-deployment)
8. [Post-Deployment Verification](#post-deployment-verification)
9. [Monitoring & Maintenance](#monitoring--maintenance)

---

## Pre-Deployment Checklist

Before deploying, ensure you have:

- [ ] Firebase project created
- [ ] Twilio account with phone numbers for both clinics
- [ ] SendGrid account with verified sender email
- [ ] Production domain name (for webhooks)
- [ ] SSL certificate (for HTTPS)
- [ ] Email addresses for both clinics
- [ ] Completed all testing (see TESTING_GUIDE.md)

---

## Environment Setup

### 1. Clone Repository

```bash
git clone https://github.com/your-repo/MayaDental.git
cd MayaDental
```

### 2. Install Dependencies

**Backend:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**Frontend:**
```bash
cd frontend
npm install
```

---

## Firebase/Firestore Configuration

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add project"
3. Enter project name: "MayaDental Production"
4. Enable Google Analytics (optional)
5. Create project

### 2. Enable Firestore Database

1. In Firebase Console, go to "Firestore Database"
2. Click "Create database"
3. Select "Start in production mode"
4. Choose location (e.g., `us-central1`)
5. Click "Enable"

### 3. Enable Authentication

1. Go to "Authentication" → "Sign-in method"
2. Enable "Email/Password"
3. Save

### 4. Generate Service Account Key

1. Go to Project Settings → Service Accounts
2. Click "Generate new private key"
3. Download JSON file
4. Save as `backend/serviceAccountKey.json`
5. **IMPORTANT:** Add to `.gitignore`

### 5. Update Firestore Security Rules

1. Go to Firestore → Rules
2. Copy content from `/firestore.rules`
3. Paste into Firestore rules editor
4. Click "Publish"

**Verify rules are active:**
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAuthenticated() {
      return request.auth != null;
    }
    // ... rest of rules
  }
}
```

### 6. Run Migration Script

**Create initial data:**
```bash
cd backend
node scripts/migrate_to_dual_clinic.js
```

**This creates:**
- `clinics` collection (reddington, belle_mead)
- `users` collection (3 initial users)
- `voice_flow_configs` collection (default scripts)

**Initial User Credentials:**
```
reddington_admin / temp_password_123
bellemead_admin / temp_password_123
developer / dev_password_123
```

**IMPORTANT:** Change these passwords immediately after first login!

---

## Twilio Setup

### 1. Create Twilio Account

1. Sign up at [Twilio](https://www.twilio.com/try-twilio)
2. Verify your email and phone
3. Note your Account SID and Auth Token

### 2. Purchase Phone Numbers

1. Go to Phone Numbers → Buy a Number
2. Purchase two numbers:
   - One for Reddington Dental
   - One for Belle Mead Dental
3. Note the phone numbers

### 3. Configure Environment Variables

Add to `backend/.env`:
```bash
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_REDDINGTON_NUMBER=+15551234567
TWILIO_BELLE_MEAD_NUMBER=+15559876543
```

### 4. Configure Webhooks (Production)

**IMPORTANT:** Requires deployed backend with HTTPS

1. Go to Phone Numbers → Manage → Active numbers
2. Click on Reddington number
3. Under "Voice & Fax":
   - **A CALL COMES IN:** Webhook
   - **URL:** `https://your-domain.com/api/twilio/voice/reddington`
   - **HTTP Method:** POST
4. Under "Status Callback":
   - **URL:** `https://your-domain.com/api/twilio/status-callback`
   - **HTTP Method:** POST
5. Save

Repeat for Belle Mead number with `/api/twilio/voice/belle_mead`

### 5. Test with ngrok (Development)

**For local testing before production deployment:**

```bash
# Terminal 1: Start backend
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2: Start ngrok
ngrok http 8000
```

Use ngrok URL (e.g., `https://abc123.ngrok.io`) for Twilio webhooks during testing.

---

## SendGrid Email Setup

### 1. Create SendGrid Account

1. Sign up at [SendGrid](https://sendgrid.com/)
2. Complete sender verification
3. Create API Key

### 2. Verify Sender Email

**Option A: Single Sender Verification**
1. Go to Settings → Sender Authentication
2. Click "Verify a Single Sender"
3. Enter `noreply@yourdomain.com`
4. Verify email

**Option B: Domain Authentication (Recommended)**
1. Go to Settings → Sender Authentication
2. Click "Authenticate Your Domain"
3. Follow DNS configuration steps
4. Verify domain

### 3. Create API Key

1. Go to Settings → API Keys
2. Click "Create API Key"
3. Name: "MayaDental Production"
4. Permissions: "Full Access"
5. Create & View
6. **Copy API key immediately** (won't be shown again)

### 4. Configure Environment Variables

Add to `backend/.env`:
```bash
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxx
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
REDDINGTON_EMAIL=admin@reddingtondentalexample.com
BELLE_MEAD_EMAIL=admin@bellemeaddentalexample.com
```

**IMPORTANT:** Use real clinic email addresses for production!

### 5. Test Email Service

```bash
cd backend
python3 << EOF
from services.email_service import get_email_service
email_service = get_email_service()
result = email_service.send_test_email('your-email@example.com')
print(result)
EOF
```

Expected output: `Email sent successfully`

---

## Backend Deployment

### Option 1: Deploy to Railway

1. Install Railway CLI:
```bash
npm install -g @railway/cli
```

2. Login:
```bash
railway login
```

3. Initialize project:
```bash
cd backend
railway init
```

4. Add environment variables:
```bash
railway variables set GEMINI_API_KEY=your_key
railway variables set TWILIO_ACCOUNT_SID=your_sid
railway variables set TWILIO_AUTH_TOKEN=your_token
# ... add all variables from .env
```

5. Deploy:
```bash
railway up
```

6. Get deployment URL:
```bash
railway status
```

---

### Option 2: Deploy to Google Cloud Run

1. Install gcloud CLI:
```bash
# Follow: https://cloud.google.com/sdk/docs/install
```

2. Build container:
```bash
cd backend
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/mayadental-backend
```

3. Deploy:
```bash
gcloud run deploy mayadental-backend \
  --image gcr.io/YOUR_PROJECT_ID/mayadental-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars="$(cat .env | grep -v '^#' | xargs)"
```

4. Note the service URL

---

### Option 3: Deploy to Your Own Server

**Requirements:**
- Ubuntu 20.04+ or similar
- Python 3.8+
- Nginx
- SSL certificate (Let's Encrypt)

**Steps:**

1. SSH into server:
```bash
ssh user@your-server.com
```

2. Install dependencies:
```bash
sudo apt update
sudo apt install python3-pip python3-venv nginx certbot python3-certbot-nginx
```

3. Clone repository:
```bash
cd /var/www
git clone https://github.com/your-repo/MayaDental.git
cd MayaDental/backend
```

4. Create virtual environment:
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

5. Create .env file with production variables

6. Create systemd service:
```bash
sudo nano /etc/systemd/system/mayadental.service
```

```ini
[Unit]
Description=MayaDental Backend
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/MayaDental/backend
Environment="PATH=/var/www/MayaDental/backend/venv/bin"
ExecStart=/var/www/MayaDental/backend/venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

7. Start service:
```bash
sudo systemctl daemon-reload
sudo systemctl start mayadental
sudo systemctl enable mayadental
```

8. Configure Nginx:
```bash
sudo nano /etc/nginx/sites-available/mayadental
```

```nginx
server {
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket support for Twilio
    location /api/twilio/voice-stream/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }
}
```

9. Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/mayadental /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

10. Get SSL certificate:
```bash
sudo certbot --nginx -d api.yourdomain.com
```

---

## Frontend Deployment

### Option 1: Deploy to Vercel (Recommended)

1. Install Vercel CLI:
```bash
npm install -g vercel
```

2. Login:
```bash
vercel login
```

3. Configure environment:
```bash
cd frontend
```

Create `.env.production`:
```bash
VITE_API_URL=https://api.yourdomain.com
VITE_GEMINI_API_KEY=your_gemini_key
```

4. Deploy:
```bash
vercel --prod
```

5. Set custom domain (optional):
```bash
vercel domains add yourdomain.com
```

---

### Option 2: Deploy to Netlify

1. Build production:
```bash
cd frontend
npm run build
```

2. Install Netlify CLI:
```bash
npm install -g netlify-cli
```

3. Login:
```bash
netlify login
```

4. Deploy:
```bash
netlify deploy --prod --dir=dist
```

5. Set environment variables in Netlify dashboard

---

### Option 3: Deploy to Firebase Hosting

1. Install Firebase CLI:
```bash
npm install -g firebase-tools
```

2. Login:
```bash
firebase login
```

3. Initialize:
```bash
cd frontend
firebase init hosting
```

4. Build:
```bash
npm run build
```

5. Deploy:
```bash
firebase deploy --only hosting
```

---

## Post-Deployment Verification

### 1. Check Backend Health

```bash
curl https://api.yourdomain.com/health
```

Expected: `{"status": "healthy"}`

### 2. Test Frontend Access

1. Navigate to `https://yourdomain.com`
2. Verify landing page loads
3. Check browser console for errors

### 3. Test Authentication

1. Login as each user type
2. Verify redirects work
3. Check data isolation

### 4. Test Twilio Integration

1. Call Reddington number
2. Verify 5-ring delay
3. Verify voice agent answers
4. Complete patient info collection
5. Check Firestore for saved inquiry

### 5. Test Email Notifications

1. Complete Twilio test
2. Check clinic email inbox
3. Verify email received with correct data

### 6. Test Voice Script Editor

1. Login as developer
2. Edit voice script
3. Save changes
4. Call Twilio number
5. Verify new script is used

---

## Production Configuration Changes

### 1. Update CORS Origins

**backend/main.py:**
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://yourdomain.com",  # Production frontend
        "https://www.yourdomain.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### 2. Update Firebase Config

**frontend/src/firebase.js:**
```javascript
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "mayadental-prod.firebaseapp.com",
  projectId: "mayadental-prod",
  storageBucket: "mayadental-prod.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};
```

### 3. Set Production Environment Variables

**Backend (.env):**
```bash
DEBUG=false
PORT=8000
HOST=0.0.0.0
PUBLIC_URL=https://api.yourdomain.com

# Gemini API
GEMINI_API_KEY=production_key

# Firebase
GOOGLE_APPLICATION_CREDENTIALS=/path/to/production/serviceAccountKey.json

# Twilio
TWILIO_ACCOUNT_SID=production_sid
TWILIO_AUTH_TOKEN=production_token
TWILIO_REDDINGTON_NUMBER=+1...
TWILIO_BELLE_MEAD_NUMBER=+1...

# SendGrid
SENDGRID_API_KEY=production_key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
REDDINGTON_EMAIL=admin@reddingtondentalexample.com
BELLE_MEAD_EMAIL=admin@bellemeaddentalexample.com

# Authentication
BCRYPT_SALT_ROUNDS=12
SESSION_EXPIRY_HOURS=24
```

**Frontend (.env.production):**
```bash
VITE_API_URL=https://api.yourdomain.com
VITE_GEMINI_API_KEY=production_key
```

---

## Monitoring & Maintenance

### 1. Set Up Logging

**Backend logging to file:**
```python
# backend/main.py
import logging

logging.basicConfig(
    filename='/var/log/mayadental/backend.log',
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
```

**Monitor logs:**
```bash
tail -f /var/log/mayadental/backend.log
```

### 2. Set Up Error Monitoring

**Option: Sentry**
```bash
pip install sentry-sdk
```

```python
# backend/main.py
import sentry_sdk

sentry_sdk.init(
    dsn="your_sentry_dsn",
    environment="production"
)
```

### 3. Set Up Uptime Monitoring

Use services like:
- [UptimeRobot](https://uptimerobot.com/)
- [Pingdom](https://www.pingdom.com/)
- [StatusCake](https://www.statuscake.com/)

Monitor:
- Frontend: `https://yourdomain.com`
- Backend: `https://api.yourdomain.com/health`

### 4. Database Backups

**Firestore automated backups:**
```bash
gcloud firestore export gs://your-backup-bucket/firestore-backups
```

Set up cron job:
```bash
# Daily backup at 2 AM
0 2 * * * gcloud firestore export gs://your-backup-bucket/$(date +\%Y-\%m-\%d)
```

### 5. Regular Maintenance Tasks

**Weekly:**
- [ ] Review error logs
- [ ] Check email delivery rates
- [ ] Verify Twilio call success rates

**Monthly:**
- [ ] Review security logs
- [ ] Update dependencies
- [ ] Test disaster recovery
- [ ] Review user access

**Quarterly:**
- [ ] Security audit
- [ ] Performance optimization
- [ ] Backup restoration test

---

## Rollback Procedure

If deployment fails:

### 1. Rollback Backend

**Railway:**
```bash
railway rollback
```

**Google Cloud Run:**
```bash
gcloud run services update-traffic mayadental-backend \
  --to-revisions=PREVIOUS_REVISION=100
```

**Own Server:**
```bash
cd /var/www/MayaDental
git checkout <previous-commit-hash>
sudo systemctl restart mayadental
```

### 2. Rollback Frontend

**Vercel:**
```bash
vercel rollback
```

**Netlify:**
- Go to Netlify dashboard
- Click "Deploys"
- Find previous deploy
- Click "Publish deploy"

### 3. Rollback Firestore Rules

1. Go to Firestore → Rules
2. Click "History"
3. Select previous version
4. Click "Publish"

---

## Security Hardening

### 1. Enable Firewall

```bash
sudo ufw allow 22    # SSH
sudo ufw allow 80    # HTTP
sudo ufw allow 443   # HTTPS
sudo ufw enable
```

### 2. Restrict SSH Access

```bash
sudo nano /etc/ssh/sshd_config
```

```
PermitRootLogin no
PasswordAuthentication no
AllowUsers your-username
```

### 3. Set Up fail2ban

```bash
sudo apt install fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 4. Regular Updates

```bash
sudo apt update && sudo apt upgrade -y
```

---

## Deployment Checklist

- [ ] Firebase project created and configured
- [ ] Firestore security rules deployed
- [ ] Migration script executed
- [ ] Initial users created
- [ ] Twilio account configured
- [ ] Twilio phone numbers purchased
- [ ] Twilio webhooks configured
- [ ] SendGrid account configured
- [ ] Sender email verified
- [ ] Backend deployed
- [ ] Backend health check passes
- [ ] Frontend deployed
- [ ] Frontend accessible
- [ ] CORS configured correctly
- [ ] SSL certificates installed
- [ ] Environment variables set
- [ ] Authentication tested
- [ ] Data isolation verified
- [ ] Email notifications working
- [ ] Voice agent tested
- [ ] Monitoring configured
- [ ] Backups scheduled
- [ ] Documentation updated
- [ ] Team trained on system

---

## Support & Troubleshooting

### Common Issues

**Issue:** Twilio webhook returns 404
- **Solution:** Check PUBLIC_URL in backend .env matches deployed URL

**Issue:** Email not sending
- **Solution:** Verify SendGrid API key and sender email verification

**Issue:** Firestore permission denied
- **Solution:** Check security rules are deployed correctly

**Issue:** Voice agent not responding
- **Solution:** Check Gemini API key is valid and has quota

**Issue:** Frontend blank screen
- **Solution:** Check browser console for errors, verify API_URL in .env

---

## Contact

For deployment support:
- Email: support@yourdomain.com
- Documentation: https://docs.yourdomain.com

---

**Deployment Complete:** System is now live in production!
