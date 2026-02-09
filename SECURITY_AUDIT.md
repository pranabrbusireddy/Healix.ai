# MayaDental Security Audit Checklist

Comprehensive security review for the dual-clinic system.

---

## Table of Contents

1. [Data Isolation & Privacy](#data-isolation--privacy)
2. [Authentication & Authorization](#authentication--authorization)
3. [Firestore Security Rules](#firestore-security-rules)
4. [HIPAA Compliance](#hipaa-compliance)
5. [API Security](#api-security)
6. [Session Management](#session-management)
7. [Password Security](#password-security)
8. [Network Security](#network-security)
9. [Third-Party Services](#third-party-services)
10. [Vulnerability Assessment](#vulnerability-assessment)

---

## Data Isolation & Privacy

### Critical Requirement
**Reddington Dental and Belle Mead Dental data must be completely isolated.**

### Audit Steps

#### 1. Firestore Collections Review

**Check all collections for `clinicId` field:**

```bash
# Collections that MUST have clinicId
- patient_inquiries
- patients (if exists)
- billing_accounts (if exists)
- subscriptions (if exists)
- transactions (if exists)
```

**Verification:**
```javascript
// In Firestore console
db.collection('patient_inquiries').get().then(snapshot => {
  snapshot.docs.forEach(doc => {
    const data = doc.data();
    if (!data.clinicId) {
      console.error(`Missing clinicId in document ${doc.id}`);
    }
  });
});
```

**Expected Result:**
- [ ] ✅ ALL documents have `clinicId` field
- [ ] ✅ `clinicId` is either 'reddington' or 'belle_mead'
- [ ] ✅ No documents missing clinic assignment

---

#### 2. Frontend Query Audit

**Files to inspect:**
- `frontend/src/services/inquiryService.js`
- `frontend/src/services/patientService.js`
- `frontend/src/components/PatientInquiryTable.jsx`
- `frontend/src/components/ClinicAnalytics.jsx`

**Search for queries:**
```bash
cd frontend/src
grep -r "collection(db," . | grep -v "node_modules"
```

**For each query, verify:**
```javascript
// ✅ CORRECT - Has clinicId filter
const q = query(
  collection(db, 'patient_inquiries'),
  where('clinicId', '==', clinicId),  // Required
  orderBy('createdAt', 'desc')
);

// ❌ INCORRECT - Missing clinicId filter
const q = query(
  collection(db, 'patient_inquiries'),
  orderBy('createdAt', 'desc')  // Missing where clause!
);
```

**Audit Result:**
- [ ] ✅ All queries include `clinicId` filter
- [ ] ✅ No queries fetch all documents without filtering
- [ ] ✅ Developer admin queries filter when clinic is selected

---

#### 3. Cross-Clinic Access Test

**Test Case: Attempt unauthorized access**

1. Login as Reddington admin
2. Open browser DevTools console
3. Attempt to query Belle Mead data:

```javascript
import { db } from './firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

// Try to get Belle Mead data while logged in as Reddington admin
const q = query(
  collection(db, 'patient_inquiries'),
  where('clinicId', '==', 'belle_mead')
);

try {
  const snapshot = await getDocs(q);
  console.log('SECURITY BREACH:', snapshot.size, 'documents accessible');
} catch (error) {
  console.log('✅ Access correctly denied:', error.message);
}
```

**Expected Result:**
- [ ] ✅ Query fails with "Missing or insufficient permissions"
- [ ] ✅ Zero Belle Mead documents accessible
- [ ] ✅ Firestore rules enforce isolation

---

## Authentication & Authorization

### Audit Steps

#### 1. User Role Verification

**Check `users` collection structure:**

```javascript
// Expected user document structure
{
  id: "unique_user_id",
  username: "reddington_admin",
  email: "admin@reddington.example.com",
  passwordHash: "$2b$10$...",  // bcrypt hash
  role: "clinic_admin",  // or "developer_admin"
  clinicId: "reddington",  // null for developer
  permissions: {
    canViewData: true,
    canEditScripts: false,  // true for developer only
    canAccessBothClinics: false  // true for developer only
  },
  active: true,
  createdAt: timestamp,
  lastLogin: timestamp
}
```

**Verification:**
- [ ] ✅ All users have `role` field
- [ ] ✅ Clinic admins have correct `clinicId`
- [ ] ✅ Developer admin has `clinicId: null`
- [ ] ✅ Permissions match role

---

#### 2. Protected Routes Audit

**Files to inspect:**
- `frontend/src/components/ProtectedRoute.jsx`
- `frontend/src/App.jsx`

**Verify route protection:**

```javascript
// ✅ CORRECT - Role-based protection
<Route path="/clinic-admin" element={
  <ProtectedRoute allowedRoles={['clinic_admin']}>
    <ClinicAdminDashboard />
  </ProtectedRoute>
} />

<Route path="/developer-admin" element={
  <ProtectedRoute allowedRoles={['developer_admin']}>
    <DeveloperAdminDashboard />
  </ProtectedRoute>
} />
```

**Test:**
1. Login as clinic admin
2. Manually navigate to `/developer-admin`
3. Should be redirected or see "Access Denied"

**Expected Result:**
- [ ] ✅ Clinic admin cannot access developer portal
- [ ] ✅ Unauthenticated users redirect to login
- [ ] ✅ All protected routes require authentication

---

#### 3. API Endpoint Authorization

**Backend routes to audit:**
- `backend/routes/twilio_routes.py`
- `backend/routes/auth_routes.py` (if exists)
- `backend/main.py`

**Verify:**
```python
# ✅ CORRECT - Requires authentication
@router.get("/inquiries/{clinic_id}")
async def get_inquiries(clinic_id: str, user: dict = Depends(get_current_user)):
    # Verify user has access to clinic
    if user['role'] == 'clinic_admin' and user['clinicId'] != clinic_id:
        raise HTTPException(status_code=403, detail="Access denied")
    # ... fetch data
```

**Expected Result:**
- [ ] ✅ All data endpoints require authentication
- [ ] ✅ Clinic ID access is verified
- [ ] ✅ No public endpoints expose sensitive data

---

## Firestore Security Rules

### Audit Steps

#### 1. Rules Deployment Verification

**Check active rules:**
1. Go to Firestore Console → Rules
2. Verify rules match `/firestore.rules`

**Key rule functions:**
```javascript
function isAuthenticated() {
  return request.auth != null;
}

function getUserData() {
  return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
}

function isDeveloperAdmin() {
  return isAuthenticated() && getUserData().role == 'developer_admin';
}

function isClinicAdmin(clinicId) {
  return isAuthenticated() &&
         getUserData().role == 'clinic_admin' &&
         getUserData().clinicId == clinicId;
}

function canAccessClinic(clinicId) {
  return isDeveloperAdmin() || isClinicAdmin(clinicId);
}
```

**Expected Result:**
- [ ] ✅ Helper functions defined
- [ ] ✅ All collection rules use `canAccessClinic()`
- [ ] ✅ No collections allow public access

---

#### 2. Collection Rules Audit

**Verify each collection:**

```javascript
// patient_inquiries
match /patient_inquiries/{inquiryId} {
  allow read: if canAccessClinic(resource.data.clinicId);
  allow create: if isAuthenticated() &&
                   canAccessClinic(request.resource.data.clinicId);
  allow update, delete: if canAccessClinic(resource.data.clinicId);
}

// voice_flow_configs
match /voice_flow_configs/{clinicId} {
  allow read: if canAccessClinic(clinicId);
  allow write: if isDeveloperAdmin();  // Only developer can edit
}

// security_logs
match /security_logs/{logId} {
  allow read: if isDeveloperAdmin();  // Only developer can view
  allow create: if isAuthenticated();
  allow update, delete: if false;  // Logs are immutable
}

// users
match /users/{userId} {
  allow read: if isAuthenticated() &&
              (request.auth.uid == userId || isDeveloperAdmin());
  allow write: if isDeveloperAdmin();
}
```

**Expected Result:**
- [ ] ✅ All reads require clinic access verification
- [ ] ✅ All writes enforce clinic ID matching
- [ ] ✅ Voice scripts editable only by developer
- [ ] ✅ Security logs immutable after creation

---

#### 3. Rules Testing

**Use Firebase Emulator:**

```bash
npm install -g firebase-tools
firebase emulators:start --only firestore
```

**Test script:**
```javascript
// test/firestore-rules.test.js
describe('Firestore Rules', () => {
  it('should deny cross-clinic access', async () => {
    // Simulate Reddington admin
    const reddingtonContext = {
      auth: { uid: 'reddington_admin_uid' }
    };

    // Try to read Belle Mead data
    await firebase.assertFails(
      testDb.collection('patient_inquiries')
        .doc('belle_mead_patient')
        .get()
    );
  });
});
```

**Expected Result:**
- [ ] ✅ All security tests pass
- [ ] ✅ Cross-clinic access denied
- [ ] ✅ Unauthenticated access denied

---

## HIPAA Compliance

### Requirements for Protected Health Information (PHI)

#### 1. Encryption

**Data at Rest:**
- [ ] ✅ Firestore encrypts data at rest (automatic)
- [ ] ✅ Firebase Storage uses encryption (automatic)
- [ ] ✅ No PHI stored in plain text files

**Data in Transit:**
- [ ] ✅ HTTPS enforced for all connections
- [ ] ✅ WebSocket connections use WSS (TLS)
- [ ] ✅ No HTTP allowed in production

**Verify HTTPS:**
```bash
curl -I https://yourdomain.com
# Should return: Strict-Transport-Security header
```

---

#### 2. Access Controls

**Minimum Necessary Principle:**
- [ ] ✅ Clinic admins only see own clinic's patients
- [ ] ✅ Developer admin access logged
- [ ] ✅ Voice scripts don't expose other clinic's data

**Access Logging:**
- [ ] ✅ Authentication attempts logged
- [ ] ✅ Data access tracked (via Firestore audit logs)
- [ ] ✅ Security logs collection populated

**Enable Firestore Audit Logs:**
```bash
# Google Cloud Console
# IAM & Admin → Audit Logs → Cloud Firestore API
# Enable: Admin Read, Data Read, Data Write
```

---

#### 3. Data Retention & Disposal

**Retention Policy:**
- [ ] Document how long patient inquiries are kept
- [ ] Implement automatic deletion after retention period
- [ ] Provide manual deletion capability

**Deletion Script:**
```javascript
// backend/scripts/delete_old_inquiries.js
const RETENTION_DAYS = 365 * 7;  // 7 years

async function deleteOldInquiries() {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - RETENTION_DAYS);

  const q = query(
    collection(db, 'patient_inquiries'),
    where('createdAt', '<', cutoffDate)
  );

  const snapshot = await getDocs(q);
  snapshot.docs.forEach(doc => deleteDoc(doc.ref));
}
```

**Expected Result:**
- [ ] ✅ Retention policy documented
- [ ] ✅ Deletion capability implemented
- [ ] ✅ Deletion logged

---

#### 4. Business Associate Agreement (BAA)

**Required BAAs:**
- [ ] ✅ Google Cloud (Firebase/Firestore) - [Sign BAA](https://cloud.google.com/terms/hipaa-compliance)
- [ ] ✅ Twilio - [Sign BAA](https://www.twilio.com/legal/tos)
- [ ] ✅ SendGrid - [Sign BAA](https://sendgrid.com/legal/hipaa/)

**Action:** Contact each vendor to execute BAA

---

#### 5. Breach Notification Procedures

**Document breach response:**
1. Detect breach (monitoring, alerts)
2. Assess scope (how many patients affected)
3. Notify affected individuals (within 60 days)
4. Notify HHS if >500 individuals
5. Document incident

**Expected Result:**
- [ ] ✅ Breach response plan documented
- [ ] ✅ Notification templates prepared
- [ ] ✅ Contact list maintained

---

## API Security

### Audit Steps

#### 1. CORS Configuration

**File:** `backend/main.py`

```python
# ✅ CORRECT - Specific origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://yourdomain.com",
        "https://www.yourdomain.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ❌ INCORRECT - Allows all origins
allow_origins=["*"]  # NEVER use in production
```

**Expected Result:**
- [ ] ✅ Only production domains allowed
- [ ] ✅ No wildcard origins
- [ ] ✅ Credentials enabled for authenticated requests

---

#### 2. Rate Limiting

**Implement rate limiting for auth endpoints:**

```python
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

@router.post("/login")
@limiter.limit("5/minute")  # Max 5 login attempts per minute
async def login(request: Request, credentials: dict):
    # ... login logic
```

**Expected Result:**
- [ ] ✅ Login endpoint rate-limited
- [ ] ✅ Password reset rate-limited
- [ ] ✅ API endpoints have reasonable limits

---

#### 3. Input Validation

**Verify all inputs validated:**

```python
from pydantic import BaseModel, EmailStr, constr

class PatientInquiry(BaseModel):
    firstName: constr(min_length=1, max_length=50)
    lastName: constr(min_length=1, max_length=50)
    email: EmailStr
    phoneNumber: constr(regex=r'^\+?1?\d{10,15}$')
    insuranceProvider: constr(max_length=100)
    reasonForVisit: constr(max_length=500)
```

**Expected Result:**
- [ ] ✅ All inputs have validation
- [ ] ✅ Email addresses validated
- [ ] ✅ Phone numbers validated
- [ ] ✅ SQL injection prevented (using Firestore ORM)
- [ ] ✅ XSS prevented (React escapes by default)

---

#### 4. Twilio Webhook Validation

**Verify Twilio signatures:**

```python
from twilio.request_validator import RequestValidator

validator = RequestValidator(os.getenv('TWILIO_AUTH_TOKEN'))

@router.post("/twilio/voice/{clinic_id}")
async def handle_call(request: Request, clinic_id: str):
    # Get Twilio signature
    signature = request.headers.get('X-Twilio-Signature')
    url = str(request.url)
    params = await request.form()

    # Validate signature
    if not validator.validate(url, params, signature):
        raise HTTPException(status_code=403, detail="Invalid signature")

    # ... handle call
```

**Expected Result:**
- [ ] ✅ All Twilio webhooks validate signatures
- [ ] ✅ Invalid signatures rejected
- [ ] ✅ Prevents webhook spoofing

---

## Session Management

### Audit Steps

#### 1. Session Storage

**File:** `frontend/src/services/authService.js`

```javascript
// ✅ CORRECT - Includes expiration
const session = {
  userId: user.id,
  username: user.username,
  role: user.role,
  clinicId: user.clinicId,
  expiresAt: Date.now() + (24 * 60 * 60 * 1000)  // 24 hours
};
localStorage.setItem('maya_session', JSON.stringify(session));

// Validate expiration on page load
function getSession() {
  const session = JSON.parse(localStorage.getItem('maya_session'));
  if (session && session.expiresAt < Date.now()) {
    localStorage.removeItem('maya_session');
    return null;  // Expired
  }
  return session;
}
```

**Expected Result:**
- [ ] ✅ Sessions have expiration timestamp
- [ ] ✅ Expired sessions cleared on access
- [ ] ✅ Session expiry enforced (24 hours)

---

#### 2. Logout Functionality

**Verify complete cleanup:**

```javascript
function logout() {
  // Clear all session data
  localStorage.removeItem('maya_session');
  localStorage.removeItem('maya_selected_clinic');

  // Redirect to login
  navigate('/');
}
```

**Expected Result:**
- [ ] ✅ All session data removed
- [ ] ✅ User redirected to login
- [ ] ✅ Protected routes inaccessible after logout

---

#### 3. Automatic Timeout

**Test:**
1. Login
2. Wait 24 hours (or manually expire session)
3. Refresh page

**Expected Result:**
- [ ] ✅ User redirected to login
- [ ] ✅ Session data cleared
- [ ] ✅ Must re-authenticate

---

## Password Security

### Audit Steps

#### 1. Password Hashing

**File:** `backend/services/authService.js` or `backend/scripts/migrate_to_dual_clinic.js`

```javascript
import bcrypt from 'bcryptjs';

// ✅ CORRECT - Using bcrypt with salt
const SALT_ROUNDS = 12;  // From .env or default
const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

// Store in Firestore
await setDoc(doc(db, 'users', userId), {
  username: 'reddington_admin',
  passwordHash: passwordHash,  // Hashed, not plain text
  // ... other fields
});
```

**Verify in Firestore:**
1. Go to Firestore → users collection
2. Check `passwordHash` field
3. Should start with `$2b$` (bcrypt identifier)

**Expected Result:**
- [ ] ✅ Passwords hashed with bcrypt
- [ ] ✅ Salt rounds ≥ 10 (12 recommended)
- [ ] ✅ No plain text passwords

---

#### 2. Password Policy

**Current:** No password complexity requirements

**Recommended Enhancement:**
```javascript
function validatePassword(password) {
  const minLength = 12;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*]/.test(password);

  if (password.length < minLength) {
    return 'Password must be at least 12 characters';
  }
  if (!(hasUpper && hasLower && hasNumber && hasSpecial)) {
    return 'Password must include uppercase, lowercase, number, and special character';
  }
  return null;  // Valid
}
```

**Action:**
- [ ] Implement password policy
- [ ] Force password change on first login
- [ ] Require password change every 90 days (optional)

---

#### 3. Password Reset

**If implemented, verify:**
- [ ] Reset tokens expire (15 minutes max)
- [ ] Tokens are single-use
- [ ] Old password required for change
- [ ] Email verification required

---

## Network Security

### Audit Steps

#### 1. HTTPS Enforcement

**Frontend:**
```nginx
# nginx config - Force HTTPS
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}
```

**Backend:**
```python
# Enforce HTTPS in production
if not request.url.scheme == 'https' and not app.debug:
    return RedirectResponse(
        url=request.url.replace(scheme='https')
    )
```

**Expected Result:**
- [ ] ✅ HTTP redirects to HTTPS
- [ ] ✅ HSTS header present
- [ ] ✅ SSL certificate valid

---

#### 2. WebSocket Security

**Twilio voice streaming:**
- [ ] ✅ Uses WSS (WebSocket Secure)
- [ ] ✅ TLS 1.2 or higher
- [ ] ✅ Connection authenticated

**Verify:**
```javascript
// Should use wss://, not ws://
const websocket = new WebSocket('wss://yourdomain.com/voice-stream');
```

---

#### 3. Content Security Policy

**Add CSP headers:**
```python
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline';"
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response
```

**Expected Result:**
- [ ] ✅ CSP headers present
- [ ] ✅ X-Frame-Options prevents clickjacking
- [ ] ✅ X-Content-Type-Options prevents MIME sniffing

---

## Third-Party Services

### Audit API Keys

**Environment variables to check:**
```bash
# backend/.env
GEMINI_API_KEY=         # ✅ Set and valid
TWILIO_ACCOUNT_SID=     # ✅ Set and valid
TWILIO_AUTH_TOKEN=      # ✅ Set and valid
SENDGRID_API_KEY=       # ✅ Set and valid
```

**Verify:**
- [ ] ✅ Keys not committed to git (.gitignore configured)
- [ ] ✅ Keys stored in environment variables only
- [ ] ✅ Production keys different from development
- [ ] ✅ Keys rotated regularly

---

### Dependency Audit

**Frontend:**
```bash
cd frontend
npm audit
npm audit fix
```

**Backend:**
```bash
cd backend
pip-audit  # or: pip install pip-audit
```

**Expected Result:**
- [ ] ✅ No critical vulnerabilities
- [ ] ✅ All dependencies up to date
- [ ] ✅ Known vulnerabilities patched

---

## Vulnerability Assessment

### Penetration Testing

**Tools to use:**
- [OWASP ZAP](https://www.zaproxy.org/) - Web application scanner
- [Burp Suite](https://portswigger.net/burp) - Security testing
- [nmap](https://nmap.org/) - Network scanner

**Test for:**
- [ ] SQL injection (N/A - using Firestore)
- [ ] XSS attacks
- [ ] CSRF attacks
- [ ] Authentication bypass
- [ ] Session hijacking
- [ ] Directory traversal

---

### Code Review

**Security-focused review:**
- [ ] Review all authentication code
- [ ] Review all data access code
- [ ] Review all user input handling
- [ ] Review environment variable usage
- [ ] Review error handling (no sensitive data in errors)

---

## Security Audit Summary

**Overall Status:**
- [ ] ✅ Data isolation verified
- [ ] ✅ Authentication secure
- [ ] ✅ Firestore rules enforced
- [ ] ✅ HIPAA requirements met
- [ ] ✅ API security implemented
- [ ] ✅ Session management secure
- [ ] ✅ Passwords properly hashed
- [ ] ✅ Network security configured
- [ ] ✅ Third-party services secured
- [ ] ✅ No critical vulnerabilities

**Risk Level:** Low / Medium / High

**Required Actions:**
1. [List any issues found]
2. [Remediation steps]
3. [Timeline for fixes]

**Audit Conducted By:** _________________
**Date:** _________________
**Next Audit Date:** _________________

---

**Security is an ongoing process. Conduct regular audits (quarterly recommended).**
