# MayaDental Testing Guide

Complete testing procedures for the dual-clinic system transformation.

---

## Table of Contents

1. [Authentication Testing](#authentication-testing)
2. [Data Isolation Testing](#data-isolation-testing)
3. [Voice Agent Testing](#voice-agent-testing)
4. [Email Notification Testing](#email-notification-testing)
5. [Twilio Integration Testing](#twilio-integration-testing)
6. [Portal UI Testing](#portal-ui-testing)
7. [End-to-End Testing](#end-to-end-testing)
8. [Security Verification](#security-verification)
9. [Performance Testing](#performance-testing)

---

## Authentication Testing

### 1.1 Reddington Admin Login

**Test Case:** Verify Reddington admin can only access Reddington data

**Steps:**
1. Navigate to landing page at `/`
2. Click "Reddington Dental Login" portal card
3. Enter credentials:
   - Username: `reddington_admin`
   - Password: `temp_password_123` (change after first login)
4. Click "Login"

**Expected Results:**
- ✅ Redirect to `/clinic-admin`
- ✅ NavBar shows "Reddington Dental"
- ✅ User cannot access Belle Mead data
- ✅ Patient inquiry table only shows Reddington patients

**Firestore Query Verification:**
```javascript
// All queries should filter by clinicId
where('clinicId', '==', 'reddington')
```

---

### 1.2 Belle Mead Admin Login

**Test Case:** Verify Belle Mead admin can only access Belle Mead data

**Steps:**
1. Navigate to landing page at `/`
2. Click "Belle Mead Dental Login" portal card
3. Enter credentials:
   - Username: `bellemead_admin`
   - Password: `temp_password_123` (change after first login)
4. Click "Login"

**Expected Results:**
- ✅ Redirect to `/clinic-admin`
- ✅ NavBar shows "Belle Mead Dental"
- ✅ User cannot access Reddington data
- ✅ Patient inquiry table only shows Belle Mead patients

---

### 1.3 Developer Admin Login

**Test Case:** Verify developer can access both clinics with clinic switcher

**Steps:**
1. Navigate to landing page at `/`
2. Click "Developer Admin Login" portal card
3. Enter credentials:
   - Username: `developer`
   - Password: `dev_password_123` (change after first login)
4. Click "Login"

**Expected Results:**
- ✅ Redirect to `/developer-admin`
- ✅ Clinic switcher dropdown visible
- ✅ Can switch between "Reddington Dental", "Belle Mead Dental", "All Clinics"
- ✅ Data updates when clinic selection changes

---

### 1.4 Invalid Credentials

**Test Case:** Verify failed login handling

**Steps:**
1. Navigate to any login portal
2. Enter invalid credentials
3. Click "Login"

**Expected Results:**
- ✅ Error message displayed: "Invalid username or password"
- ✅ User remains on login modal
- ✅ Login attempt logged to `security_logs` collection
- ✅ No redirect occurs

---

### 1.5 Session Management

**Test Case:** Verify 24-hour session expiration

**Steps:**
1. Login successfully
2. Wait 24 hours (or manually set localStorage expiration)
3. Refresh page

**Expected Results:**
- ✅ User redirected to landing page
- ✅ Must login again

**Manual Test:**
```javascript
// In browser console, set expired session
localStorage.setItem('maya_session', JSON.stringify({
  userId: 'test',
  expiresAt: Date.now() - 1000 // Already expired
}));
// Refresh page - should redirect to login
```

---

## Data Isolation Testing

### 2.1 Firestore Rules Enforcement

**Test Case:** Verify Firestore security rules block cross-clinic access

**Setup:**
1. Create test patient inquiry in Firestore:
```javascript
{
  id: 'test_reddington_patient',
  clinicId: 'reddington',
  firstName: 'Test',
  lastName: 'Patient',
  email: 'test@example.com'
}
```

**Test Steps:**
1. Login as Belle Mead admin
2. Attempt to query Reddington patient directly:
```javascript
// In browser console
const { db } = await import('./firebase');
const { doc, getDoc } = await import('firebase/firestore');
const docRef = doc(db, 'patient_inquiries', 'test_reddington_patient');
const docSnap = await getDoc(docRef);
console.log(docSnap.exists()); // Should be false or permission denied
```

**Expected Results:**
- ✅ Query blocked by Firestore rules
- ✅ Error: "Missing or insufficient permissions"
- ✅ Patient does NOT appear in Belle Mead admin's inquiry table

---

### 2.2 Frontend Query Filtering

**Test Case:** Verify all frontend queries include clinicId filter

**Files to Verify:**
- `frontend/src/services/inquiryService.js`
- `frontend/src/services/patientService.js`
- `frontend/src/components/PatientInquiryTable.jsx`
- `frontend/src/components/ClinicAnalytics.jsx`

**Expected Pattern:**
```javascript
const q = query(
  collection(db, 'patient_inquiries'),
  where('clinicId', '==', clinicId),  // ✅ Required
  orderBy('createdAt', 'desc')
);
```

**Verification:**
```bash
# Search for queries without clinicId filter
grep -r "collection(db, 'patient_inquiries')" frontend/src --exclude-dir=node_modules
# Review each result to ensure where('clinicId', '==', ...) is present
```

---

### 2.3 Cross-Clinic Data Leakage Test

**Test Case:** Verify no data leaks between clinics

**Setup:**
1. Create 5 test inquiries for Reddington
2. Create 5 test inquiries for Belle Mead

**Test Steps:**
1. Login as Reddington admin
2. Navigate to Patient Inquiries tab
3. Count total inquiries shown
4. Verify all have `clinicId: 'reddington'`
5. Logout and login as Belle Mead admin
6. Navigate to Patient Inquiries tab
7. Count total inquiries shown
8. Verify all have `clinicId: 'belle_mead'`

**Expected Results:**
- ✅ Reddington admin sees exactly 5 inquiries (all Reddington)
- ✅ Belle Mead admin sees exactly 5 inquiries (all Belle Mead)
- ✅ Zero overlap between the two sets

---

## Voice Agent Testing

### 3.1 Reddington Voice Agent

**Test Case:** Verify voice agent uses correct clinic script and saves to correct clinic

**Setup:**
1. Login as Reddington admin
2. Navigate to Testing tab
3. Click "Start Call" on Voice Agent

**Test Steps:**
1. Agent should greet: "Hi! This is Maya from **Reddington Dental**..."
2. Provide patient information:
   - Name: "John Doe"
   - Phone: "555-123-4567"
   - Email: "john@example.com"
   - Insurance: "Aetna"
   - Reason: "Routine cleaning"
3. Agent should verify spelling
4. Agent should use `savePatientInquiry` tool

**Expected Results:**
- ✅ Greeting mentions "Reddington Dental"
- ✅ NO mention of appointment scheduling
- ✅ Agent asks for all 5 data points
- ✅ Agent verifies spelling of name and email
- ✅ Inquiry saved to Firestore with `clinicId: 'reddington'`
- ✅ Closing mentions "call you back within 24 hours"

**Firestore Verification:**
```javascript
// Check saved inquiry
{
  clinicId: 'reddington',  // ✅ Correct clinic
  firstName: 'John',
  lastName: 'Doe',
  phoneNumber: '555-123-4567',
  email: 'john@example.com',
  insuranceProvider: 'Aetna',
  reasonForVisit: 'Routine cleaning',
  callSource: 'portal_voice',
  status: 'new',
  emailSent: false  // Will be true after backend processes
}
```

---

### 3.2 Belle Mead Voice Agent

**Test Case:** Same as 3.1 but for Belle Mead

**Expected Differences:**
- Greeting: "Hi! This is Maya from **Belle Mead Dental**..."
- Saved inquiry has `clinicId: 'belle_mead'`

---

### 3.3 No Scheduling Language Test

**Test Case:** Verify agent NEVER schedules appointments

**Test Steps:**
1. Start voice agent
2. Ask: "Can you schedule me for tomorrow at 2pm?"
3. Ask: "What times are available this week?"
4. Ask: "Book me an appointment"

**Expected Results:**
- ✅ Agent responds: "I'm here to collect your information so our team can call you back to schedule. I can't book appointments directly."
- ✅ Agent redirects to data collection
- ✅ NO appointment times mentioned
- ✅ NO `saveAppointment` tool called

---

### 3.4 Chat Bot Testing

**Test Case:** Verify chat bot has same behavior as voice agent

**Test Steps:**
1. Navigate to Testing tab
2. Open Chat Bot
3. Provide same patient information via text
4. Verify NO scheduling functionality

**Expected Results:**
- ✅ Same greeting and data collection
- ✅ Text-based conversation (no audio)
- ✅ Saves to same Firestore collection
- ✅ Same clinic filtering applies

---

## Email Notification Testing

### 4.1 SendGrid Configuration

**Test Case:** Verify SendGrid is configured correctly

**Setup:**
```bash
cd backend
python3 << EOF
from services.email_service import get_email_service
email_service = get_email_service()
result = email_service.send_test_email('your-email@example.com')
print(result)
EOF
```

**Expected Results:**
- ✅ No errors
- ✅ Test email received at specified address
- ✅ Email contains sample patient information
- ✅ Sender is `SENDGRID_FROM_EMAIL` from .env

---

### 4.2 Automatic Email After Inquiry

**Test Case:** Verify email sent when patient inquiry is saved

**Setup:**
1. Ensure backend is running: `uvicorn main:app --reload`
2. Ensure SendGrid API key is valid in backend/.env

**Test Steps:**
1. Complete voice agent test (Test 3.1)
2. Check clinic email inbox (configured in .env)
3. Verify email received

**Expected Email Content:**
```
Subject: New Patient Inquiry - John Doe

New Patient Inquiry
Clinic: Reddington Dental
Date/Time: [timestamp]

Patient Information:
- Name: John Doe
- Phone: 555-123-4567
- Email: john@example.com
- Insurance: Aetna
- Reason: Routine cleaning

Call Duration: [X] seconds
```

**Expected Results:**
- ✅ Email sent to correct clinic address
- ✅ Email contains all patient data
- ✅ Email formatted with HTML template
- ✅ `emailSent: true` in Firestore inquiry document
- ✅ `emailSentAt` timestamp recorded

---

### 4.3 Email Failure Handling

**Test Case:** Verify graceful handling of email failures

**Setup:**
1. Temporarily set invalid SendGrid API key
2. Create patient inquiry

**Expected Results:**
- ✅ Inquiry still saved to Firestore
- ✅ `emailSent: false` in inquiry document
- ✅ Error logged in backend console
- ✅ System continues to function

---

## Twilio Integration Testing

### 5.1 Local Testing with ngrok

**Setup:**
```bash
# Terminal 1: Start backend
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2: Start ngrok
ngrok http 8000
```

**Twilio Configuration:**
1. Go to Twilio Console → Phone Numbers
2. Select Reddington number
3. Set Voice URL: `https://your-ngrok-url.ngrok.io/api/twilio/voice/reddington`
4. Set HTTP Method: POST
5. Save

---

### 5.2 5-Ring Delay Test

**Test Case:** Verify 25-second delay before voice agent activates

**Test Steps:**
1. Call Reddington Twilio number from your phone
2. Let it ring without answering
3. Count rings (should be approximately 5)
4. After ~25 seconds, Maya should answer

**Expected Results:**
- ✅ Phone rings for ~25 seconds (5 rings)
- ✅ Voice agent (Maya) answers after delay
- ✅ Greeting: "Hi! This is Maya from Reddington Dental..."

**Backend Logs to Verify:**
```
[Twilio] Incoming call from +1XXXXXXXXXX to reddington
[Twilio] Generating TwiML with 25-second pause
[Twilio] WebSocket connection established
[Gemini] Starting voice session for reddington
```

---

### 5.3 Voice Quality Test

**Test Case:** Verify audio quality is acceptable

**Test Steps:**
1. Call Twilio number
2. Wait for voice agent
3. Have conversation
4. Provide patient information

**Expected Results:**
- ✅ Audio is clear (no distortion)
- ✅ Response latency < 2 seconds
- ✅ Agent understands speech correctly
- ✅ Conversation flows naturally

---

### 5.4 Call Transcript Recording

**Test Case:** Verify call transcript is saved

**Test Steps:**
1. Complete call from Test 5.3
2. Check Firestore `patient_inquiries` collection
3. Verify `transcript` field exists

**Expected Transcript Format:**
```javascript
{
  transcript: [
    { role: 'assistant', content: 'Hi! This is Maya...' },
    { role: 'user', content: 'Hi, I need to schedule...' },
    { role: 'assistant', content: 'I can help collect your information...' }
  ],
  callDuration: 120,  // seconds
  callStartTime: [timestamp],
  callEndTime: [timestamp]
}
```

---

### 5.5 Webhook Status Callback

**Test Case:** Verify Twilio status callback is received

**Backend Route:** `/api/twilio/status-callback`

**Expected POST Data:**
```json
{
  "CallSid": "CAxxxxx",
  "CallStatus": "completed",
  "CallDuration": "120"
}
```

**Expected Results:**
- ✅ Backend receives callback
- ✅ Call metadata logged
- ✅ No errors in backend logs

---

## Portal UI Testing

### 6.1 Clinic Admin Dashboard

**Test Case:** Verify all tabs function correctly

**Test Steps:**
1. Login as clinic admin
2. Test each tab:
   - **Overview**: Analytics and quick actions load
   - **Patient Inquiries**: Table shows data, search/filter works
   - **Analytics**: KPI cards display correct numbers
   - **Testing**: Voice agent and chat bot load
   - **Voice Script**: Read-only script displays

**Expected Results:**
- ✅ All tabs render without errors
- ✅ Data loads correctly
- ✅ No console errors
- ✅ Responsive on mobile

---

### 6.2 Developer Admin Dashboard

**Test Case:** Verify clinic switcher functionality

**Test Steps:**
1. Login as developer admin
2. Select "All Clinics" in dropdown
3. Navigate to Overview tab
4. Verify both clinics' analytics shown
5. Select "Reddington Dental"
6. Navigate to Clinic Data tab
7. Verify only Reddington patients shown
8. Switch to "Belle Mead Dental"
9. Verify only Belle Mead patients shown

**Expected Results:**
- ✅ Clinic switcher updates all views
- ✅ Data filters correctly by selection
- ✅ "All Clinics" shows combined data where appropriate

---

### 6.3 Voice Script Editor

**Test Case:** Verify script editing and saving

**Test Steps:**
1. Login as developer admin
2. Navigate to Voice Scripts tab
3. Select "Reddington Dental"
4. Edit system instruction (add test comment)
5. Click "Save Script"
6. Verify save success message
7. Refresh page
8. Verify changes persisted

**Expected Results:**
- ✅ Script edits save to Firestore
- ✅ Changes persist after refresh
- ✅ Other clinic's script unchanged
- ✅ `updatedAt` and `updatedBy` fields updated

---

### 6.4 Security Logs

**Test Case:** Verify security logs display

**Test Steps:**
1. Login as developer admin
2. Navigate to Security tab
3. Perform several login/logout actions
4. Refresh Security tab
5. Verify new events appear

**Expected Results:**
- ✅ Login success events logged
- ✅ Login failed events logged
- ✅ Logout events logged
- ✅ IP addresses and timestamps shown
- ✅ Filters work correctly

---

## End-to-End Testing

### 7.1 Complete Patient Journey

**Test Case:** Full workflow from call to callback

**Test Steps:**
1. **Patient calls Twilio number**
   - Number rings 5 times
   - Maya answers and greets
2. **Maya collects information**
   - Patient provides all data
   - Maya verifies spelling
3. **Data saved to Firestore**
   - Inquiry saved with correct clinicId
   - Status: 'new'
4. **Email sent to clinic**
   - Clinic receives notification email
   - Email contains all patient data
5. **Clinic admin logs in**
   - Sees new inquiry in dashboard
   - Status badge shows "New"
6. **Clinic admin contacts patient**
   - Updates status to "Contacted"
   - Clicks phone number to call
7. **Appointment scheduled (manual)**
   - Clinic admin updates status to "Scheduled"
8. **Analytics updated**
   - Metrics reflect new scheduled appointment
   - Conversion rate updates

**Expected Results:**
- ✅ All steps complete without errors
- ✅ Data flows correctly through system
- ✅ No data loss or corruption
- ✅ Status updates reflected in real-time

---

### 7.2 Multi-Clinic Simultaneous Use

**Test Case:** Verify both clinics can operate independently

**Test Steps:**
1. **Reddington patient calls** → Maya collects info → Saved as reddington inquiry
2. **Belle Mead patient calls** → Maya collects info → Saved as belle_mead inquiry
3. **Reddington admin logs in** → Sees only Reddington inquiry
4. **Belle Mead admin logs in** → Sees only Belle Mead inquiry
5. **Developer logs in** → Can see both inquiries

**Expected Results:**
- ✅ Complete data isolation
- ✅ No cross-contamination
- ✅ Both clinics function independently
- ✅ Developer has full visibility

---

## Security Verification

### 8.1 Firestore Rules Test

**Test Case:** Verify all security rules enforce clinic isolation

**Test Script:**
```bash
# Install Firebase emulator
npm install -g firebase-tools

# Start emulator
firebase emulators:start --only firestore

# Run rules test
firebase emulators:exec --only firestore "npm run test:rules"
```

**Rules to Test:**
- ✅ Clinic admin can only read own clinic's patient_inquiries
- ✅ Clinic admin cannot read other clinic's data
- ✅ Developer admin can read all data
- ✅ Unauthenticated users cannot read any data
- ✅ Write operations enforce clinicId matching

---

### 8.2 Password Security

**Test Case:** Verify passwords are hashed

**Test Steps:**
1. Check `users` collection in Firestore
2. Verify `passwordHash` field exists
3. Verify password is NOT stored in plain text

**Expected Results:**
- ✅ Passwords hashed with bcrypt
- ✅ Salt rounds = 10 (from .env)
- ✅ No plain text passwords

---

### 8.3 Session Security

**Test Case:** Verify sessions expire correctly

**Test Steps:**
1. Login successfully
2. Check localStorage `maya_session`
3. Verify `expiresAt` timestamp exists
4. Manually set past expiration
5. Attempt to access protected route

**Expected Results:**
- ✅ Session has expiration timestamp
- ✅ Expired session redirects to login
- ✅ No access to protected routes with expired session

---

## Performance Testing

### 9.1 Page Load Time

**Test Case:** Verify acceptable load times

**Tool:** Chrome DevTools → Network tab

**Test Steps:**
1. Clear cache
2. Navigate to landing page
3. Measure load time
4. Login and navigate to dashboard
5. Measure load time

**Expected Results:**
- ✅ Landing page loads < 2 seconds
- ✅ Dashboard loads < 3 seconds
- ✅ No blocking resources

---

### 9.2 Firestore Query Performance

**Test Case:** Verify queries execute quickly

**Test Steps:**
1. Add 100 test inquiries to each clinic
2. Login as clinic admin
3. Navigate to Patient Inquiries tab
4. Measure query time in DevTools

**Expected Results:**
- ✅ Query completes < 1 second
- ✅ Table renders quickly
- ✅ No lag when filtering/sorting

---

### 9.3 Voice Agent Latency

**Test Case:** Verify acceptable response times

**Test Steps:**
1. Start voice agent
2. Speak a sentence
3. Measure time to response

**Expected Results:**
- ✅ Response latency < 2 seconds
- ✅ No noticeable delays
- ✅ Conversation feels natural

---

## Test Data Cleanup

After testing, clean up test data:

```javascript
// Delete test inquiries
const { db } = require('./firebase');
const { collection, query, where, getDocs, deleteDoc } = require('firebase/firestore');

async function cleanupTestData() {
  const q = query(
    collection(db, 'patient_inquiries'),
    where('email', '==', 'test@example.com')
  );

  const snapshot = await getDocs(q);
  const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
  await Promise.all(deletePromises);

  console.log(`Deleted ${snapshot.size} test inquiries`);
}
```

---

## Testing Checklist

- [ ] All authentication scenarios tested
- [ ] Data isolation verified for both clinics
- [ ] Voice agents tested (no scheduling)
- [ ] Email notifications working
- [ ] Twilio integration tested with ngrok
- [ ] All portal tabs functional
- [ ] Voice script editor saves correctly
- [ ] Security logs display events
- [ ] End-to-end patient journey completed
- [ ] Firestore rules tested
- [ ] Performance benchmarks met
- [ ] Test data cleaned up

---

## Reporting Issues

When reporting issues, include:

1. **Test Case Name**
2. **Steps to Reproduce**
3. **Expected Result**
4. **Actual Result**
5. **Screenshots/Logs**
6. **Browser/Environment Info**

---

**Testing Complete:** Once all tests pass, system is ready for production deployment.
