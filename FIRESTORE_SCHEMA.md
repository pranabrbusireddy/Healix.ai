# Firestore Collections Schema

This document defines the structure of all Firestore collections in the MayaDental dual-clinic system.

---

## Core Collections

### `clinics`

Stores information about each dental clinic.

```javascript
{
  id: "reddington" | "belle_mead",  // Document ID
  name: "Reddington Dental" | "Belle Mead Dental",
  displayName: string,
  phone: string,
  address: string,
  emailNotification: string,  // Email address for patient inquiry notifications
  twilioNumber: string,        // Twilio phone number for voice agent
  settings: {
    businessHours: {
      monday: { open: string, close: string },
      tuesday: { open: string, close: string },
      wednesday: { open: string, close: string },
      thursday: { open: string, close: string },
      friday: { open: string, close: string },
      saturday: { open: string, close: string },
      sunday: { open: string, close: string }
    },
    enabledFeatures: string[]  // ['voice_agent', 'chat_bot', 'email_notifications']
  },
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

---

### `users`

Stores user accounts for authentication and authorization.

**NOTE**: Users are also created in Firebase Auth with email/password. This Firestore collection stores additional profile data.

```javascript
{
  id: string,  // Document ID = Firebase Auth UID
  username: string,
  passwordHash: string,  // Stored in Firebase Auth, this field is legacy
  email: string,
  role: "clinic_admin" | "developer_admin",
  clinicId: "reddington" | "belle_mead" | null,  // null for developer_admin
  permissions: {
    canViewData: boolean,
    canEditData: boolean,
    canTestAgents: boolean,
    canEditScripts: boolean,
    canAccessBothClinics: boolean
  },
  active: boolean,
  lastLogin: Timestamp,
  createdAt: Timestamp
}
```

**Firebase Auth Custom Claims:**
```javascript
{
  role: "clinic_admin" | "developer_admin",
  clinicId: "reddington" | "belle_mead" | null
}
```

---

### `patient_inquiries` (NEW)

Stores patient inquiries collected by voice agent or chat bot. **Replaces appointment booking functionality.**

```javascript
{
  id: string,  // Auto-generated
  clinicId: "reddington" | "belle_mead",  // REQUIRED - enables data isolation

  // Patient Data
  firstName: string,
  lastName: string,
  email: string,
  phoneNumber: string,
  insuranceProvider: string,
  reasonForVisit: string,

  // Call Metadata
  callId: string,  // Twilio call SID or generated ID
  callSource: "twilio_voice" | "portal_voice" | "portal_chat",
  callStartTime: Timestamp,
  callEndTime: Timestamp,
  callDuration: number,  // in seconds
  transcript: array[{
    role: "maya" | "user" | "system",
    text: string,
    timestamp: Timestamp
  }],

  // Notification
  emailSent: boolean,
  emailSentAt: Timestamp,
  emailError: string | null,

  // Status Tracking
  status: "new" | "contacted" | "scheduled" | "cancelled",

  // Metadata
  isTest: boolean,  // Mark as test data (from in-portal testing)
  createdAt: Timestamp,
  updatedAt: Timestamp,
  createdBy: string  // User ID
}
```

---

### `patients` (EXISTING - Updated)

Existing patient collection, now with clinic isolation.

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  // Patient Info
  firstName: string,
  lastName: string,
  email: string,
  phoneNumber: string,
  location: string,  // Legacy field, now superseded by clinicId
  insuranceProvider: string,
  reasonForCall: string,

  // Appointment Info (may be deprecated)
  appointmentDate: string,
  appointmentTime: string,
  status: string,

  // Metadata
  timestamp: Timestamp,
  createdAt: Timestamp,
  updatedAt: Timestamp,
  migratedAt: Timestamp  // Set by migration script
}
```

---

## Logging Collections

### `call_logs`

Stores detailed logs of voice agent calls.

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // REQUIRED

  // Call Details
  callId: string,  // Twilio call SID
  fromNumber: string,
  toNumber: string,
  startTime: Timestamp,
  endTime: Timestamp,
  duration: number,  // seconds
  status: "completed" | "failed" | "busy" | "no-answer",

  // Voice Agent Data
  voiceModel: string,  // e.g., "gemini-2.5-flash-native-audio-preview"
  systemPrompt: string,  // Snapshot of system instruction used
  transcript: array,
  toolCallsMade: array,

  // Patient Inquiry Link
  patientInquiryId: string | null,  // Link to patient_inquiries collection

  // Metadata
  createdAt: Timestamp
}
```

---

### `chat_logs`

Stores chat bot interaction logs.

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // REQUIRED

  // Session Details
  sessionId: string,
  startTime: Timestamp,
  endTime: Timestamp,
  messageCount: number,

  // Chat Data
  messages: array[{
    role: "user" | "model",
    content: string,
    timestamp: Timestamp
  }],
  toolCallsMade: array,

  // Patient Inquiry Link
  patientInquiryId: string | null,

  // Metadata
  createdAt: Timestamp
}
```

---

### `email_logs`

Tracks email notifications sent to clinics.

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // REQUIRED

  // Email Details
  to: string,  // Recipient email
  from: string,  // Sender email
  subject: string,
  body: string,
  sentAt: Timestamp,
  status: "sent" | "failed" | "bounced",
  error: string | null,

  // Related Entity
  patientInquiryId: string | null,

  // Email Service Details
  emailServiceProvider: "sendgrid",
  messageId: string,  // Provider's message ID

  // Metadata
  createdAt: Timestamp
}
```

---

### `security_logs`

Stores security-related events (developer admin only).

```javascript
{
  id: string,

  // Event Details
  eventType: "login_success" | "login_failed" | "logout" | "unauthorized_access",
  userId: string | null,
  username: string | null,
  ipAddress: string,
  userAgent: string,

  // Context
  attemptedClinicId: string | null,
  errorMessage: string | null,

  // Metadata
  timestamp: Timestamp
}
```

---

### `database_logs`

Stores database operation logs for auditing (developer admin only).

```javascript
{
  id: string,

  // Operation Details
  operation: "read" | "write" | "update" | "delete",
  collection: string,
  documentId: string,
  userId: string,
  userRole: string,

  // Data Context
  clinicId: string | null,
  changes: object | null,  // For updates

  // Metadata
  timestamp: Timestamp
}
```

---

## Configuration Collections

### `voice_flow_configs`

Stores voice agent configuration for each clinic (editable by developer admin).

```javascript
{
  clinicId: "reddington" | "belle_mead",  // Document ID

  // Voice Configuration
  systemInstruction: string,  // Full system prompt
  voiceName: string,  // e.g., "Kore"
  model: string,  // e.g., "gemini-2.5-flash-native-audio-preview"

  // Tool Definitions
  tools: array[{
    name: string,
    description: string,
    parameters: object
  }],

  // Metadata
  version: number,
  createdAt: Timestamp,
  updatedAt: Timestamp,
  updatedBy: string  // User ID
}
```

---

## Billing Collections (Clinic Isolated)

### `billing_accounts`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  // Account Details
  userId: string,
  email: string,
  practiceName: string,
  tier: "free_trial" | "starter" | "professional" | "enterprise",

  // Credits
  credits: number,
  creditsUsed: number,
  monthlyCredits: number,
  rolloverCredits: number,

  // Stripe
  stripeCustomerId: string,
  stripeSubscriptionId: string,

  // Metadata
  createdAt: Timestamp,
  updatedAt: Timestamp,
  migratedAt: Timestamp  // Set by migration script
}
```

---

### `subscriptions`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  userId: string,
  stripeSubscriptionId: string,
  stripePriceId: string,
  status: string,

  currentPeriodStart: Timestamp,
  currentPeriodEnd: Timestamp,

  createdAt: Timestamp,
  updatedAt: Timestamp,
  migratedAt: Timestamp
}
```

---

### `transactions`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  userId: string,
  type: "credit_purchase" | "subscription_renewal" | "refund",
  amount: number,
  credits: number,
  source: string,

  stripePaymentIntentId: string,

  timestamp: Timestamp,
  migratedAt: Timestamp
}
```

---

### `credit_usage`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  userId: string,
  action: "VOICE_CALL" | "CHAT_SESSION" | "ANALYTICS_REFRESH",
  credits: number,

  metadata: {
    callDuration: number,
    messageCount: number,
    // ... other action-specific data
  },

  timestamp: Timestamp,
  migratedAt: Timestamp
}
```

---

### `invoices`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED

  userId: string,
  stripeInvoiceId: string,
  amount: number,
  status: string,

  invoiceDate: Timestamp,
  dueDate: Timestamp,
  paidAt: Timestamp,

  createdAt: Timestamp,
  migratedAt: Timestamp
}
```

---

## System Collections

### `system_metrics`

Stores system health and performance metrics (developer admin only).

```javascript
{
  id: string,

  // Metric Type
  metricType: "api_uptime" | "error_rate" | "response_time" | "call_volume",

  // Values
  value: number,
  unit: string,

  // Context
  clinicId: string | null,
  service: string,  // "backend" | "gemini" | "twilio" | "firebase"

  // Metadata
  timestamp: Timestamp,
  period: "minute" | "hour" | "day" | "week"
}
```

---

## Legacy Collections (May Be Deprecated)

### `timeSlots`

```javascript
{
  id: string,
  // Structure TBD - may be deprecated as scheduling is removed
}
```

### `appointments`

```javascript
{
  id: string,
  clinicId: "reddington" | "belle_mead",  // NEW - REQUIRED
  // Structure similar to patients collection
  // May be deprecated as scheduling is handled manually
}
```

---

## Data Isolation Strategy

### Clinic Isolation Rules

1. **All patient-related data MUST have `clinicId` field**
2. **Firestore security rules enforce clinic-based filtering**
3. **Clinic admins can ONLY access their clinic's data**
4. **Developer admin can access all clinics (via selected clinic)**

### Migration Checklist

When adding a new collection:
- [ ] Add `clinicId` field to schema
- [ ] Add Firestore security rules for clinic isolation
- [ ] Update service layer to filter by `clinicId`
- [ ] Add collection to this schema documentation

---

## Indexes Required

Create these composite indexes in Firebase Console:

```
patients: clinicId ASC, createdAt DESC
patient_inquiries: clinicId ASC, status ASC, createdAt DESC
call_logs: clinicId ASC, startTime DESC
chat_logs: clinicId ASC, startTime DESC
email_logs: clinicId ASC, sentAt DESC
billing_accounts: clinicId ASC
```

---

## Migration Notes

- Migration script: `/backend/scripts/migrate_to_dual_clinic.js`
- Adds `clinicId` to existing records
- Creates initial clinic documents
- Creates initial user accounts
- Creates voice flow configs
- Marks migrated records with `migratedAt` timestamp
