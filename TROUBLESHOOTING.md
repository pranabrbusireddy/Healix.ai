# MayaDental Troubleshooting Guide

Common issues and solutions for the MayaDental dual-clinic system.

---

## Table of Contents

1. [Authentication Issues](#authentication-issues)
2. [Data Access Issues](#data-access-issues)
3. [Twilio Integration Issues](#twilio-integration-issues)
4. [Email Notification Issues](#email-notification-issues)
5. [Voice Agent Issues](#voice-agent-issues)
6. [Frontend Issues](#frontend-issues)
7. [Backend Issues](#backend-issues)
8. [Database Issues](#database-issues)
9. [Deployment Issues](#deployment-issues)

---

## Authentication Issues

### Issue: Cannot login - "Invalid username or password"

**Symptoms:**
- Error message on login modal
- Unable to access any portal

**Possible Causes:**
1. Migration script not run
2. Incorrect password
3. User document missing from Firestore
4. Firebase Authentication not enabled

**Solutions:**

**Check 1: Verify migration script was run**
```bash
cd backend
node scripts/migrate_to_dual_clinic.js
```

**Check 2: Verify users exist in Firestore**
1. Go to Firebase Console → Firestore Database
2. Check `users` collection
3. Verify 3 documents exist:
   - `reddington_admin`
   - `bellemead_admin`
   - `developer`

**Check 3: Verify Firebase Authentication enabled**
1. Go to Firebase Console → Authentication
2. Sign-in method → Email/Password should be **Enabled**

**Check 4: Reset password manually**
```javascript
// In Firestore console, update user document
{
  passwordHash: "$2b$12$..." // Use bcrypt to hash new password
}
```

---

### Issue: Login succeeds but redirects to wrong portal

**Symptoms:**
- Login works but goes to wrong dashboard
- Clinic admin sees developer portal

**Possible Causes:**
- Incorrect role in user document
- Routing configuration issue

**Solutions:**

**Check user role in Firestore:**
```javascript
// Expected user document structure
{
  role: "clinic_admin",  // Should be "clinic_admin" or "developer_admin"
  clinicId: "reddington"  // Should match clinic or be null for developer
}
```

**Check routing in App.jsx:**
```javascript
// frontend/src/App.jsx
<Route path="/clinic-admin" element={
  <ProtectedRoute allowedRoles={['clinic_admin']}>
    <ClinicAdminDashboard />
  </ProtectedRoute>
} />
```

---

### Issue: Session expires immediately

**Symptoms:**
- Login works but immediately logged out on refresh
- Session doesn't persist

**Possible Causes:**
- Incorrect session expiration calculation
- localStorage not working
- Session data corrupt

**Solutions:**

**Check localStorage:**
```javascript
// In browser console
localStorage.getItem('maya_session')
// Should return session JSON
```

**Check session expiration:**
```javascript
// frontend/src/services/authService.js
const session = {
  expiresAt: Date.now() + (24 * 60 * 60 * 1000)  // Should be 24 hours from now
}
```

**Clear and retry:**
```javascript
// In browser console
localStorage.clear()
// Then login again
```

---

## Data Access Issues

### Issue: Clinic admin sees no patient data

**Symptoms:**
- Patient inquiry table is empty
- Analytics show zero patients
- "No inquiries found" message

**Possible Causes:**
1. No patient data in Firestore
2. clinicId filter incorrect
3. Firestore rules blocking access
4. User logged in to wrong clinic

**Solutions:**

**Check 1: Verify patient data exists**
1. Go to Firebase Console → Firestore
2. Check `patient_inquiries` collection
3. Verify documents have `clinicId` field matching user's clinic

**Check 2: Check clinicId in query**
```javascript
// frontend/src/services/inquiryService.js
const q = query(
  collection(db, 'patient_inquiries'),
  where('clinicId', '==', clinicId),  // Must match user's clinicId
  orderBy('createdAt', 'desc')
);
```

**Check 3: Verify user's clinicId**
```javascript
// In browser console
const session = JSON.parse(localStorage.getItem('maya_session'))
console.log('User clinicId:', session.clinicId)
// Should be 'reddington' or 'belle_mead'
```

**Check 4: Test Firestore rules**
```bash
firebase emulators:start --only firestore
# Then test queries
```

---

### Issue: Developer admin sees no data with "All Clinics" selected

**Symptoms:**
- Clinic switcher set to "All Clinics"
- No data displayed
- Tables empty

**Possible Causes:**
- Frontend filtering when clinic not selected
- Query requires clinic selection

**Solutions:**

**Check component logic:**
```javascript
// Components should show combined data when selectedClinic is null
{!selectedClinic ? (
  // Show data from both clinics
  <CombinedView />
) : (
  // Show data for selected clinic
  <FilteredView clinicId={selectedClinic} />
)}
```

**Select specific clinic:**
- Use dropdown to select "Reddington Dental" or "Belle Mead Dental"
- Some views require clinic selection

---

### Issue: "Missing or insufficient permissions" error

**Symptoms:**
- Firestore query fails with permission error
- Console shows security rule violation

**Possible Causes:**
- Firestore security rules not deployed
- User role not set correctly
- Query attempting cross-clinic access

**Solutions:**

**Check 1: Deploy Firestore rules**
```bash
firebase deploy --only firestore:rules
```

**Check 2: Verify deployed rules**
1. Go to Firebase Console → Firestore → Rules
2. Verify rules match `/firestore.rules`
3. Check publish date

**Check 3: Check user authentication**
```javascript
// In browser console
import { getAuth } from 'firebase/auth';
const auth = getAuth();
console.log('Current user:', auth.currentUser);
```

---

## Twilio Integration Issues

### Issue: Twilio webhook returns 404

**Symptoms:**
- Call doesn't connect to voice agent
- Twilio debugger shows 404 error
- Backend not receiving webhook

**Possible Causes:**
1. Incorrect webhook URL
2. Backend not deployed
3. Route not configured
4. CORS blocking request

**Solutions:**

**Check 1: Verify webhook URL in Twilio console**
- Should be: `https://api.yourdomain.com/api/twilio/voice/reddington`
- NOT: `http://` (must be HTTPS in production)
- NOT: `localhost` (unless using ngrok)

**Check 2: Test backend endpoint**
```bash
curl -X POST https://api.yourdomain.com/api/twilio/voice/reddington \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "From=+15555551234&To=+15555556789"
```

**Check 3: Verify route in backend**
```python
# backend/routes/twilio_routes.py
@router.post("/voice/{clinic_id}")
async def handle_incoming_call(clinic_id: str, request: Request):
    # Should exist
```

**Check 4: For local development, use ngrok**
```bash
ngrok http 8000
# Use ngrok URL in Twilio webhook
```

---

### Issue: Voice agent doesn't answer after 5 rings

**Symptoms:**
- Call rings indefinitely
- No voice agent activation
- Call eventually disconnects

**Possible Causes:**
- WebSocket connection failing
- TwiML pause too long
- Gemini API not responding

**Solutions:**

**Check 1: Verify TwiML delay**
```python
# backend/services/twilio_service.py
response.pause(length=25)  # Should be 25 seconds (5 rings)
```

**Check 2: Check WebSocket endpoint**
```python
# backend/routes/twilio_routes.py
@router.websocket("/voice-stream/{clinic_id}")
async def voice_stream_handler(websocket: WebSocket, clinic_id: str):
    # Should exist and accept connections
```

**Check 3: Check backend logs**
```bash
tail -f /var/log/mayadental/backend.log
# Look for WebSocket connection logs
```

**Check 4: Test with direct endpoint** (no delay)
- Configure Twilio to use `/api/twilio/voice-direct/{clinic_id}`
- Voice agent should answer immediately

---

### Issue: Audio quality is poor or garbled

**Symptoms:**
- Voice agent audio sounds robotic
- Patient speech not recognized correctly
- Connection drops frequently

**Possible Causes:**
- Audio format mismatch (μ-law vs PCM)
- Network latency issues
- Gemini API rate limiting

**Solutions:**

**Check 1: Verify audio format conversion**
```python
# Twilio uses μ-law (8kHz)
# Gemini uses PCM (24kHz)
# Conversion required in WebSocket handler
```

**Check 2: Check network latency**
```bash
ping api.yourdomain.com
# Should be < 100ms
```

**Check 3: Monitor Gemini API quota**
1. Go to Google AI Studio
2. Check API usage
3. Verify not hitting rate limits

---

## Email Notification Issues

### Issue: Emails not sending

**Symptoms:**
- Patient inquiry saved but no email
- `emailSent: false` in Firestore
- No email in clinic inbox

**Possible Causes:**
1. SendGrid API key invalid
2. Sender email not verified
3. Recipient email incorrect
4. Email service not triggered

**Solutions:**

**Check 1: Verify SendGrid API key**
```bash
# In backend/.env
SENDGRID_API_KEY=SG.xxxxx  # Should start with SG.
```

**Test API key:**
```bash
cd backend
python3 << EOF
from services.email_service import get_email_service
service = get_email_service()
result = service.send_test_email('your-email@example.com')
print(result)
EOF
```

**Check 2: Verify sender email**
1. Go to SendGrid Dashboard
2. Settings → Sender Authentication
3. Verify email is verified (green checkmark)

**Check 3: Check recipient email in .env**
```bash
REDDINGTON_EMAIL=admin@reddingtondentalexample.com
BELLE_MEAD_EMAIL=admin@bellemeaddentalexample.com
```

**Check 4: Check backend logs**
```bash
grep "email" /var/log/mayadental/backend.log
# Look for email service calls
```

---

### Issue: Emails going to spam

**Symptoms:**
- Emails sending successfully
- Not appearing in inbox
- Found in spam folder

**Possible Causes:**
- Sender email not authenticated
- SPF/DKIM records missing
- Email content flagged as spam

**Solutions:**

**Use domain authentication (not single sender):**
1. Go to SendGrid → Settings → Sender Authentication
2. Click "Authenticate Your Domain"
3. Add DNS records as instructed
4. Verify domain

**Check spam score:**
- Use https://www.mail-tester.com/
- Send test email to provided address
- Check spam score (should be > 7/10)

---

### Issue: Email template not rendering correctly

**Symptoms:**
- Email received but formatting broken
- Missing patient data in email
- HTML not rendering

**Possible Causes:**
- HTML template malformed
- Patient data missing
- Email client not supporting HTML

**Solutions:**

**Check template in email_service.py:**
```python
html_content = f"""
<h2>New Patient Inquiry</h2>
<p><strong>Name:</strong> {patient_data['firstName']} {patient_data['lastName']}</p>
# Verify all variables exist
```

**Test with multiple email clients:**
- Gmail
- Outlook
- Apple Mail
- Mobile clients

**Send plain text version:**
- Add plain text content to SendGrid message
- Some clients prefer plain text

---

## Voice Agent Issues

### Issue: Voice agent uses wrong greeting

**Symptoms:**
- Reddington agent says "Belle Mead Dental"
- Incorrect clinic name in greeting
- Wrong voice script

**Possible Causes:**
- Voice config service loading wrong script
- clinicId parameter incorrect
- Script not saved in Firestore

**Solutions:**

**Check 1: Verify voice config in Firestore**
1. Go to Firebase Console → Firestore
2. Check `voice_flow_configs` collection
3. Verify documents: `reddington`, `belle_mead`
4. Check `systemInstruction` field

**Check 2: Test voice config service**
```python
cd backend
python3 << EOF
from services.voice_config_service import get_voice_config_service
service = get_voice_config_service()
config = service.get_voice_config('reddington')
print(config['systemInstruction'][:100])
EOF
```

**Check 3: Verify clinicId in webhook**
```python
# Twilio webhook URL should include correct clinic_id
https://api.yourdomain.com/api/twilio/voice/reddington  # ← clinicId
```

---

### Issue: Voice agent tries to schedule appointments

**Symptoms:**
- Agent asks about appointment times
- Agent mentions availability
- `saveAppointment` tool mentioned

**Possible Causes:**
- Old voice script still in use
- Script not updated in Firestore
- Frontend using cached script

**Solutions:**

**Update voice script:**
1. Login as developer admin
2. Go to Voice Scripts tab
3. Select clinic
4. Verify NO scheduling language
5. Save script

**Expected script should include:**
```
DO NOT schedule appointments
DO NOT check availability
DO NOT book time slots
Collect information only
```

**Clear caches:**
```bash
# Clear browser cache
# Restart backend service
sudo systemctl restart mayadental
```

---

### Issue: Voice agent doesn't save patient data

**Symptoms:**
- Call completes successfully
- No document in `patient_inquiries`
- Email not sent

**Possible Causes:**
- Tool call not triggered
- Firestore write failed
- Backend not processing tool call

**Solutions:**

**Check 1: Verify tool in voice script**
```javascript
// frontend/src/config/voiceScripts.js
tools: [{
  name: 'savePatientInquiry',
  description: '...'
}]
```

**Check 2: Check backend logs for tool calls**
```bash
grep "savePatientInquiry" /var/log/mayadental/backend.log
```

**Check 3: Test Firestore write permissions**
```javascript
// In browser console, test write
import { collection, addDoc } from 'firebase/firestore';
const testDoc = await addDoc(collection(db, 'patient_inquiries'), {
  clinicId: 'reddington',
  test: true
});
console.log('Test write successful:', testDoc.id);
```

---

## Frontend Issues

### Issue: Frontend shows blank white screen

**Symptoms:**
- Browser shows white page
- No content visible
- Loading spinner doesn't appear

**Possible Causes:**
1. Build error
2. JavaScript error
3. API URL incorrect
4. Firebase config missing

**Solutions:**

**Check 1: Browser console errors**
- Open DevTools (F12)
- Check Console tab
- Look for red error messages

**Check 2: Verify environment variables**
```bash
# frontend/.env
VITE_API_URL=https://api.yourdomain.com
VITE_GEMINI_API_KEY=xxxxx
```

**Check 3: Rebuild frontend**
```bash
cd frontend
rm -rf node_modules dist
npm install
npm run build
npm run dev
```

**Check 4: Check Firebase config**
```javascript
// frontend/src/firebase.js
const firebaseConfig = {
  apiKey: "...",  // Should not be "undefined"
  // ... other config
}
```

---

### Issue: "Network Error" when calling API

**Symptoms:**
- Frontend loads but API calls fail
- "Network Error" in console
- Features not working

**Possible Causes:**
- Backend not running
- CORS blocking requests
- Incorrect API URL

**Solutions:**

**Check 1: Verify backend is running**
```bash
curl https://api.yourdomain.com/health
# Should return {"status": "healthy"}
```

**Check 2: Check API URL in frontend**
```javascript
// frontend/.env
VITE_API_URL=https://api.yourdomain.com  # Should match backend URL
```

**Check 3: Verify CORS configuration**
```python
# backend/main.py
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://yourdomain.com"  # Should match frontend URL
    ],
)
```

**Check 4: Check browser Network tab**
- Open DevTools → Network
- Look for failed requests
- Check request URL and response

---

## Backend Issues

### Issue: Backend won't start - Port already in use

**Symptoms:**
```
ERROR: Address already in use
```

**Solutions:**

**Find process using port:**
```bash
lsof -ti:8000
# Returns process ID
```

**Kill process:**
```bash
kill -9 $(lsof -ti:8000)
```

**Or use different port:**
```bash
uvicorn main:app --port 8001
```

---

### Issue: "ModuleNotFoundError" when starting backend

**Symptoms:**
```
ModuleNotFoundError: No module named 'fastapi'
```

**Solutions:**

**Activate virtual environment:**
```bash
cd backend
source venv/bin/activate
```

**Reinstall dependencies:**
```bash
pip install -r requirements.txt
```

**Verify Python version:**
```bash
python --version  # Should be 3.8+
```

---

### Issue: Firebase Admin SDK initialization failed

**Symptoms:**
```
Error: Could not load the default credentials
```

**Solutions:**

**Check service account key path:**
```bash
# In backend/.env
GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json
```

**Verify file exists:**
```bash
ls -l /path/to/serviceAccountKey.json
```

**Verify file permissions:**
```bash
chmod 600 /path/to/serviceAccountKey.json
```

---

## Database Issues

### Issue: Firestore queries timing out

**Symptoms:**
- Queries take > 30 seconds
- "DEADLINE_EXCEEDED" errors
- Patient table never loads

**Solutions:**

**Check 1: Create composite indexes**
1. Go to Firebase Console → Firestore → Indexes
2. Create index for common queries:
   - Collection: `patient_inquiries`
   - Fields: `clinicId` (Ascending), `createdAt` (Descending)

**Check 2: Limit query results**
```javascript
const q = query(
  collection(db, 'patient_inquiries'),
  where('clinicId', '==', clinicId),
  orderBy('createdAt', 'desc'),
  limit(100)  // Add limit
);
```

**Check 3: Check Firestore status**
- Visit https://status.firebase.google.com/

---

## Deployment Issues

### Issue: Deployment succeeds but site doesn't work

**Symptoms:**
- Deployment completes
- Site loads but features broken
- Environment variables missing

**Solutions:**

**Check environment variables in platform:**
- Vercel: Settings → Environment Variables
- Netlify: Site settings → Environment variables
- Railway: Variables tab

**Rebuild with correct env vars:**
```bash
# After adding environment variables
vercel --prod  # Redeploy
```

---

## Getting Help

If issues persist:

1. **Check Documentation:**
   - [TESTING_GUIDE.md](TESTING_GUIDE.md)
   - [DEPLOYMENT.md](DEPLOYMENT.md)
   - [SECURITY_AUDIT.md](SECURITY_AUDIT.md)

2. **Check Logs:**
   - Backend logs: `/var/log/mayadental/backend.log`
   - Browser console (F12)
   - Twilio debugger
   - SendGrid activity feed
   - Firebase logs

3. **Test in Isolation:**
   - Test each component separately
   - Use API docs (`/docs` endpoint)
   - Test Firestore rules in emulator

4. **Verify Configuration:**
   - Run environment check script
   - Verify all API keys
   - Check service account permissions

---

**Last Updated:** 2026-01-29
