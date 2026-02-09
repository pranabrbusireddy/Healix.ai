# Production Deployment Checklist

Quick reference checklist for deploying MayaDental to production.

---

## Pre-Deployment

### Environment Setup

- [ ] **Firebase Project Created**
  - Project name: `mayadental-production`
  - Firestore enabled
  - Authentication enabled (Email/Password)
  - Service account key downloaded

- [ ] **Twilio Account Configured**
  - Account SID obtained
  - Auth Token obtained
  - Reddington phone number purchased: `_______________`
  - Belle Mead phone number purchased: `_______________`

- [ ] **SendGrid Account Configured**
  - API key created
  - Sender email verified: `_______________`
  - Reddington notification email: `_______________`
  - Belle Mead notification email: `_______________`

- [ ] **Production Domain**
  - Frontend domain: `_______________`
  - Backend API domain: `_______________`
  - SSL certificates obtained/configured

### Code Preparation

- [ ] **Backend Environment Variables** (`backend/.env`)
  ```bash
  GEMINI_API_KEY=_______________
  GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json
  TWILIO_ACCOUNT_SID=_______________
  TWILIO_AUTH_TOKEN=_______________
  TWILIO_REDDINGTON_NUMBER=_______________
  TWILIO_BELLE_MEAD_NUMBER=_______________
  SENDGRID_API_KEY=_______________
  SENDGRID_FROM_EMAIL=_______________
  REDDINGTON_EMAIL=_______________
  BELLE_MEAD_EMAIL=_______________
  BCRYPT_SALT_ROUNDS=12
  SESSION_EXPIRY_HOURS=24
  DEBUG=false
  PUBLIC_URL=https://api.yourdomain.com
  ```

- [ ] **Frontend Environment Variables** (`frontend/.env.production`)
  ```bash
  VITE_API_URL=https://api.yourdomain.com
  VITE_GEMINI_API_KEY=_______________
  ```

- [ ] **CORS Configuration Updated** (`backend/main.py`)
  - Production frontend URL added to `allow_origins`
  - Wildcard (`*`) removed

- [ ] **Firebase Config Updated** (`frontend/src/firebase.js`)
  - Production Firebase config values

### Database Setup

- [ ] **Firestore Security Rules Deployed**
  ```bash
  firebase deploy --only firestore:rules
  ```
  - Rules match `/firestore.rules`
  - Test rules with Firebase emulator

- [ ] **Migration Script Executed**
  ```bash
  cd backend
  node scripts/migrate_to_dual_clinic.js
  ```
  - Clinic documents created (reddington, belle_mead)
  - Initial users created (3 accounts)
  - Voice flow configs created
  - Default passwords noted for change after first login

- [ ] **Firestore Indexes Created** (if needed)
  - Composite indexes for queries
  - Check Firestore console for index requirements

---

## Deployment

### Backend Deployment

**Option 1: Railway**
- [ ] Railway account created
- [ ] Project initialized: `railway init`
- [ ] Environment variables set in Railway dashboard
- [ ] Deployed: `railway up`
- [ ] Service URL obtained: `_______________`

**Option 2: Google Cloud Run**
- [ ] Container built: `gcloud builds submit`
- [ ] Service deployed: `gcloud run deploy`
- [ ] Environment variables configured
- [ ] Service URL obtained: `_______________`

**Option 3: Self-Hosted**
- [ ] Server provisioned (Ubuntu 20.04+)
- [ ] Dependencies installed (Python, nginx, certbot)
- [ ] Repository cloned
- [ ] Virtual environment created
- [ ] systemd service configured
- [ ] Nginx configured with reverse proxy
- [ ] SSL certificate obtained (Let's Encrypt)
- [ ] Service started and enabled

### Frontend Deployment

**Option 1: Vercel**
- [ ] Vercel account created
- [ ] Project imported
- [ ] Environment variables set
- [ ] Deployed: `vercel --prod`
- [ ] Custom domain configured (optional)
- [ ] Deployment URL: `_______________`

**Option 2: Netlify**
- [ ] Build created: `npm run build`
- [ ] Netlify account created
- [ ] Site deployed: `netlify deploy --prod`
- [ ] Environment variables set in Netlify dashboard
- [ ] Deployment URL: `_______________`

**Option 3: Firebase Hosting**
- [ ] Firebase initialized: `firebase init hosting`
- [ ] Build created: `npm run build`
- [ ] Deployed: `firebase deploy --only hosting`
- [ ] Deployment URL: `_______________`

### Third-Party Service Configuration

- [ ] **Twilio Webhooks Configured**
  - Reddington number webhook: `https://api.yourdomain.com/api/twilio/voice/reddington`
  - Belle Mead number webhook: `https://api.yourdomain.com/api/twilio/voice/belle_mead`
  - Status callback: `https://api.yourdomain.com/api/twilio/status-callback`
  - HTTP Method: POST
  - Media Streams enabled

- [ ] **SendGrid Sender Verified**
  - Single sender verification completed OR
  - Domain authentication completed

- [ ] **Business Associate Agreements (BAA) Signed**
  - [ ] Google Cloud (Firebase) BAA signed
  - [ ] Twilio BAA signed
  - [ ] SendGrid BAA signed

---

## Post-Deployment Verification

### Health Checks

- [ ] **Backend Health Check**
  ```bash
  curl https://api.yourdomain.com/health
  # Expected: {"status": "healthy"}
  ```

- [ ] **Frontend Accessible**
  - Navigate to `https://yourdomain.com`
  - Landing page loads
  - No console errors

- [ ] **API Documentation**
  - Navigate to `https://api.yourdomain.com/docs`
  - Swagger UI loads correctly

### Authentication Testing

- [ ] **Reddington Admin Login**
  - Username: `reddington_admin`
  - Password: `temp_password_123`
  - Redirects to `/clinic-admin`
  - Only sees Reddington data
  - **Change password immediately**

- [ ] **Belle Mead Admin Login**
  - Username: `bellemead_admin`
  - Password: `temp_password_123`
  - Redirects to `/clinic-admin`
  - Only sees Belle Mead data
  - **Change password immediately**

- [ ] **Developer Admin Login**
  - Username: `developer`
  - Password: `dev_password_123`
  - Redirects to `/developer-admin`
  - Clinic switcher visible
  - Can access both clinics
  - **Change password immediately**

### Data Isolation Testing

- [ ] **Cross-Clinic Access Blocked**
  - Login as Reddington admin
  - Attempt to query Belle Mead data (should fail)
  - Firestore rules enforce isolation

- [ ] **Frontend Queries Filtered**
  - Check browser DevTools Network tab
  - All queries include `clinicId` filter

### Twilio Integration Testing

- [ ] **Call Reddington Number**
  - Phone rings for ~25 seconds (5 rings)
  - Voice agent (Maya) answers
  - Greeting mentions "Reddington Dental"
  - Data collection works
  - No scheduling mentioned

- [ ] **Call Belle Mead Number**
  - Phone rings for ~25 seconds (5 rings)
  - Voice agent (Maya) answers
  - Greeting mentions "Belle Mead Dental"
  - Data collection works
  - No scheduling mentioned

- [ ] **Inquiry Saved to Firestore**
  - Check `patient_inquiries` collection
  - Document has correct `clinicId`
  - All patient data fields populated
  - `status: 'new'`

- [ ] **Email Notification Received**
  - Check clinic email inbox
  - Email contains patient information
  - Email formatted correctly
  - Received within 1 minute of call completion

### Voice Script Editor Testing

- [ ] **Developer Can Edit Scripts**
  - Login as developer admin
  - Navigate to Voice Scripts tab
  - Edit Reddington script
  - Save successfully
  - Changes persist after refresh

- [ ] **Updated Script Used by Voice Agent**
  - Call Reddington number
  - Voice agent uses updated script
  - Verify new greeting/behavior

### Security Verification

- [ ] **HTTPS Enforced**
  - HTTP redirects to HTTPS
  - SSL certificate valid
  - No mixed content warnings

- [ ] **Session Timeout Works**
  - Login
  - Wait 24 hours (or manually expire)
  - Refresh page
  - Redirects to login

- [ ] **Security Logs Populated**
  - Login as developer admin
  - Navigate to Security tab
  - Login attempts logged
  - IP addresses recorded
  - Timestamps correct

### Performance Testing

- [ ] **Page Load Times Acceptable**
  - Landing page: < 2 seconds
  - Dashboard: < 3 seconds
  - No blocking resources

- [ ] **Firestore Queries Fast**
  - Patient inquiry table loads < 1 second
  - Analytics load < 1 second
  - No query timeouts

- [ ] **Voice Agent Response Time**
  - Response latency < 2 seconds
  - No noticeable delays
  - Conversation feels natural

---

## Monitoring Setup

- [ ] **Error Monitoring Configured**
  - Sentry (or alternative) integrated
  - Error alerts configured
  - Team notifications set up

- [ ] **Uptime Monitoring Configured**
  - UptimeRobot (or alternative) configured
  - Frontend endpoint monitored
  - Backend `/health` endpoint monitored
  - Alert email set up

- [ ] **Log Aggregation Set Up**
  - Backend logs centralized
  - Log rotation configured
  - Log retention policy set

- [ ] **Database Backups Scheduled**
  - Firestore backup cron job created
  - Backup frequency: Daily at 2 AM
  - Backup retention: 30 days
  - Test backup restoration

---

## Security Hardening

- [ ] **Firewall Configured** (if self-hosted)
  - Only ports 22, 80, 443 open
  - SSH access restricted
  - fail2ban installed

- [ ] **SSH Hardened** (if self-hosted)
  - Root login disabled
  - Password authentication disabled
  - Key-based authentication only

- [ ] **Rate Limiting Enabled**
  - Login endpoint: 5 requests/minute
  - Password reset: 3 requests/hour
  - API endpoints: Reasonable limits

- [ ] **Content Security Policy Headers**
  - CSP headers configured
  - X-Frame-Options: DENY
  - X-Content-Type-Options: nosniff

---

## Documentation

- [ ] **Production Credentials Documented** (Securely)
  - Database credentials
  - API keys
  - Service account details
  - **Store in secure password manager**

- [ ] **Runbook Created**
  - Common issues and solutions
  - Restart procedures
  - Rollback procedures
  - Emergency contacts

- [ ] **User Training Completed**
  - Clinic admins trained on system
  - Developer admin trained on system
  - User guides provided

---

## Final Verification

- [ ] **All Tests Passed** (from TESTING_GUIDE.md)
  - Authentication tests ✓
  - Data isolation tests ✓
  - Voice agent tests ✓
  - Email notification tests ✓
  - Twilio integration tests ✓
  - Portal UI tests ✓
  - End-to-end tests ✓
  - Security tests ✓
  - Performance tests ✓

- [ ] **Security Audit Completed** (from SECURITY_AUDIT.md)
  - All 60+ checks passed
  - No critical vulnerabilities
  - HIPAA compliance verified

- [ ] **Team Sign-Off**
  - [ ] Technical lead approval
  - [ ] Security team approval
  - [ ] Clinic stakeholder approval
  - [ ] Legal/compliance approval (if required)

---

## Go-Live

- [ ] **Maintenance Window Scheduled**
  - Date: `_______________`
  - Time: `_______________`
  - Duration: `_______________`

- [ ] **Rollback Plan Ready**
  - Previous version documented
  - Rollback steps documented
  - Rollback tested in staging

- [ ] **Support Plan Active**
  - On-call engineer assigned
  - Support email monitored
  - Escalation path defined

- [ ] **System Live**
  - All services operational
  - Monitoring active
  - Team notified

---

## Post-Launch (First 48 Hours)

- [ ] **Monitor Error Logs**
  - Check every 4 hours
  - Address critical errors immediately
  - Document recurring issues

- [ ] **Monitor Call Volume**
  - Track successful calls
  - Track failed calls
  - Investigate call failures

- [ ] **Monitor Email Delivery**
  - Verify all emails sending
  - Check spam folder
  - Verify delivery rates

- [ ] **Monitor System Performance**
  - Response times acceptable
  - No memory leaks
  - No database slowdowns

- [ ] **User Feedback Collection**
  - Clinic admin feedback
  - Patient feedback (if available)
  - Developer admin feedback

---

## Maintenance Schedule

### Daily
- [ ] Check error logs
- [ ] Verify email delivery
- [ ] Check call success rate

### Weekly
- [ ] Review security logs
- [ ] Check system performance metrics
- [ ] Backup verification

### Monthly
- [ ] Update dependencies
- [ ] Security patch review
- [ ] User access review

### Quarterly
- [ ] Security audit
- [ ] Performance optimization
- [ ] Disaster recovery test

---

## Sign-Off

**Deployed By:** `_______________`
**Date:** `_______________`
**Version:** `1.0.0`

**Production URLs:**
- Frontend: `_______________`
- Backend: `_______________`

**Status:** 🟢 Live in Production

---

## Emergency Contacts

**Technical Lead:** `_______________`
**On-Call Engineer:** `_______________`
**Twilio Support:** https://www.twilio.com/help
**SendGrid Support:** https://support.sendgrid.com
**Firebase Support:** https://firebase.google.com/support

---

**Next Review Date:** `_______________`
