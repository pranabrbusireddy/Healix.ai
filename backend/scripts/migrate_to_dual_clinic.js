/**
 * Migration Script: Add Dual-Clinic Support
 *
 * This script:
 * 1. Creates initial clinic documents (Reddington and Belle Mead)
 * 2. Creates initial user accounts with hashed passwords
 * 3. Adds clinicId field to existing patient records
 * 4. Adds clinicId to other collections (billing, subscriptions, etc.)
 *
 * Usage: node migrate_to_dual_clinic.js
 */

const admin = require('firebase-admin');
const readline = require('readline');

// Initialize Firebase Admin SDK
// Make sure GOOGLE_APPLICATION_CREDENTIALS environment variable is set
// or provide the path to your service account key
try {
  admin.initializeApp({
    credential: admin.credential.applicationDefault()
  });
} catch (error) {
  console.error('Error initializing Firebase Admin:', error.message);
  console.log('\nPlease set GOOGLE_APPLICATION_CREDENTIALS environment variable');
  console.log('or initialize with service account key');
  process.exit(1);
}

const db = admin.firestore();
const auth = admin.auth();

// Readline interface for prompts
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

// Helper: Password storage is handled by Firebase Auth
// Firebase Auth automatically hashes passwords using bcrypt internally
// We do NOT store passwords in Firestore - only in Firebase Auth
function getInitialPassword(defaultPassword) {
  // Return the plain password for Firebase Auth createUser()
  // Firebase Auth will handle bcrypt hashing automatically
  return defaultPassword;
}

/**
 * Step 1: Create clinic documents
 */
async function createClinics() {
  console.log('\n📋 Step 1: Creating clinic documents...\n');

  const clinics = [
    {
      id: 'reddington',
      name: 'Reddington Dental',
      displayName: 'Reddington Dental',
      phone: '', // TODO: Add from env or prompt
      address: '', // TODO: Add from env or prompt
      emailNotification: process.env.REDDINGTON_EMAIL || 'reddington@example.com',
      twilioNumber: process.env.TWILIO_REDDINGTON_NUMBER || '',
      settings: {
        businessHours: {
          monday: { open: '9:00 AM', close: '5:00 PM' },
          tuesday: { open: '9:00 AM', close: '5:00 PM' },
          wednesday: { open: '9:00 AM', close: '5:00 PM' },
          thursday: { open: '9:00 AM', close: '5:00 PM' },
          friday: { open: '9:00 AM', close: '5:00 PM' },
          saturday: { open: 'Closed', close: 'Closed' },
          sunday: { open: 'Closed', close: 'Closed' }
        },
        enabledFeatures: ['voice_agent', 'chat_bot', 'email_notifications']
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      id: 'belle_mead',
      name: 'Belle Mead Dental',
      displayName: 'Belle Mead Dental',
      phone: '', // TODO: Add from env or prompt
      address: '', // TODO: Add from env or prompt
      emailNotification: process.env.BELLE_MEAD_EMAIL || 'bellemead@example.com',
      twilioNumber: process.env.TWILIO_BELLE_MEAD_NUMBER || '',
      settings: {
        businessHours: {
          monday: { open: '9:00 AM', close: '5:00 PM' },
          tuesday: { open: '9:00 AM', close: '5:00 PM' },
          wednesday: { open: '9:00 AM', close: '5:00 PM' },
          thursday: { open: '9:00 AM', close: '5:00 PM' },
          friday: { open: '9:00 AM', close: '5:00 PM' },
          saturday: { open: 'Closed', close: 'Closed' },
          sunday: { open: 'Closed', close: 'Closed' }
        },
        enabledFeatures: ['voice_agent', 'chat_bot', 'email_notifications']
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ];

  for (const clinic of clinics) {
    await db.collection('clinics').doc(clinic.id).set(clinic);
    console.log(`✓ Created clinic: ${clinic.name}`);
  }

  console.log('\n✅ Clinic documents created successfully\n');
}

/**
 * Step 2: Create initial user accounts
 */
async function createUsers() {
  console.log('👤 Step 2: Creating initial user accounts...\n');

  const users = [
    {
      username: 'reddington_admin',
      password: getInitialPassword('temp_password_123'), // For Firebase Auth only
      email: 'admin@reddington.local',
      role: 'clinic_admin',
      clinicId: 'reddington',
      permissions: {
        canViewData: true,
        canEditData: true,
        canTestAgents: true,
        canEditScripts: false,
        canAccessBothClinics: false
      },
      active: true,
      lastLogin: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      username: 'bellemead_admin',
      password: getInitialPassword('temp_password_123'), // For Firebase Auth only
      email: 'admin@bellemead.local',
      role: 'clinic_admin',
      clinicId: 'belle_mead',
      permissions: {
        canViewData: true,
        canEditData: true,
        canTestAgents: true,
        canEditScripts: false,
        canAccessBothClinics: false
      },
      active: true,
      lastLogin: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      username: 'developer',
      password: getInitialPassword('dev_password_123'), // For Firebase Auth only
      email: 'developer@mayadental.local',
      role: 'developer_admin',
      clinicId: null,
      permissions: {
        canViewData: true,
        canEditData: true,
        canTestAgents: true,
        canEditScripts: true,
        canAccessBothClinics: true
      },
      active: true,
      lastLogin: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ];

  console.log('Creating Firebase Auth users and Firestore user documents...\n');

  for (const user of users) {
    try {
      // Create Firebase Auth user (password stored securely by Firebase Auth)
      const authUser = await auth.createUser({
        email: user.email,
        password: user.password, // Firebase Auth will hash this with bcrypt
        displayName: user.username
      });

      console.log(`✓ Created Auth user: ${user.username} (${authUser.uid})`);

      // Set custom claims for role and clinic
      await auth.setCustomUserClaims(authUser.uid, {
        role: user.role,
        clinicId: user.clinicId
      });

      console.log(`✓ Set custom claims for: ${user.username}`);

      // Create Firestore user document (WITHOUT password - security best practice)
      const { password, ...userDataWithoutPassword } = user;
      await db.collection('users').doc(authUser.uid).set(userDataWithoutPassword);

      console.log(`✓ Created Firestore document for: ${user.username}\n`);
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        console.log(`⚠ User ${user.email} already exists, skipping...\n`);
      } else {
        console.error(`✗ Error creating user ${user.username}:`, error.message);
      }
    }
  }

  console.log('✅ User accounts created successfully\n');
  console.log('📝 Login credentials:');
  console.log('   Reddington Admin: reddington_admin / temp_password_123');
  console.log('   Belle Mead Admin: bellemead_admin / temp_password_123');
  console.log('   Developer: developer / dev_password_123');
  console.log('\n⚠️  IMPORTANT: Change these passwords after first login!\n');
}

/**
 * Step 3: Add clinicId to existing patient records
 */
async function migratePatients() {
  console.log('🏥 Step 3: Migrating existing patient records...\n');

  const patientsRef = db.collection('patients');
  const snapshot = await patientsRef.get();

  if (snapshot.empty) {
    console.log('No existing patients found. Skipping...\n');
    return;
  }

  console.log(`Found ${snapshot.size} patient records\n`);

  // Prompt user for default clinic assignment
  console.log('Choose default clinic for existing patients:');
  console.log('1. Reddington Dental');
  console.log('2. Belle Mead Dental');
  console.log('3. Prompt for each patient');

  const choice = await question('\nEnter choice (1-3): ');

  let defaultClinic = null;
  if (choice === '1') {
    defaultClinic = 'reddington';
  } else if (choice === '2') {
    defaultClinic = 'belle_mead';
  }

  const batch = db.batch();
  let count = 0;

  for (const doc of snapshot.docs) {
    const patient = doc.data();

    // Skip if already has clinicId
    if (patient.clinicId) {
      console.log(`⊘ Patient ${patient.firstName} ${patient.lastName} already has clinicId, skipping`);
      continue;
    }

    let clinicId = defaultClinic;

    // If choice was 3, prompt for each patient
    if (!defaultClinic) {
      console.log(`\nPatient: ${patient.firstName} ${patient.lastName}`);
      console.log(`Location: ${patient.location || 'Not specified'}`);
      const patientChoice = await question('Assign to (1=Reddington, 2=Belle Mead): ');
      clinicId = patientChoice === '1' ? 'reddington' : 'belle_mead';
    }

    // If patient has location field, try to infer clinic
    if (patient.location && !defaultClinic) {
      if (patient.location.toLowerCase().includes('reddington')) {
        clinicId = 'reddington';
      } else if (patient.location.toLowerCase().includes('belle')) {
        clinicId = 'belle_mead';
      }
    }

    batch.update(doc.ref, {
      clinicId: clinicId,
      migratedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`✓ Assigned ${patient.firstName} ${patient.lastName} to ${clinicId}`);
    count++;
  }

  if (count > 0) {
    await batch.commit();
    console.log(`\n✅ Migrated ${count} patient records\n`);
  } else {
    console.log('\n✅ No patients needed migration\n');
  }
}

/**
 * Step 4: Add clinicId to billing accounts, subscriptions, etc.
 */
async function migrateOtherCollections() {
  console.log('💳 Step 4: Migrating billing and subscription data...\n');

  const collections = [
    'billing_accounts',
    'subscriptions',
    'transactions',
    'credit_usage'
  ];

  for (const collectionName of collections) {
    const snapshot = await db.collection(collectionName).get();

    if (snapshot.empty) {
      console.log(`⊘ No ${collectionName} found, skipping...`);
      continue;
    }

    console.log(`Migrating ${snapshot.size} ${collectionName}...`);

    const batch = db.batch();
    let count = 0;

    for (const doc of snapshot.docs) {
      const data = doc.data();

      // Skip if already has clinicId
      if (data.clinicId) continue;

      // Default to belle_mead for billing data
      // Can be updated manually later if needed
      batch.update(doc.ref, {
        clinicId: 'belle_mead',
        migratedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      count++;
    }

    if (count > 0) {
      await batch.commit();
      console.log(`✓ Migrated ${count} ${collectionName} records`);
    }
  }

  console.log('\n✅ Billing data migration completed\n');
}

/**
 * Step 5: Create initial voice flow configs
 */
async function createVoiceFlowConfigs() {
  console.log('🎙️ Step 5: Creating voice flow configurations...\n');

  const voiceConfigs = [
    {
      clinicId: 'reddington',
      systemInstruction: `You are MAYA, the voice assistant for Reddington Dental.

IMPORTANT: Your name is MAYA (not ARIA or any other name). Always introduce yourself as "Maya" when speaking.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Reddington Dental. I see you called and we weren't able to answer. I'd love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (ask for spelling: "Can you spell your first name for me?" and "And your last name?")
2. Phone number
3. Email address (ask for spelling: "Can you spell that for me?")
4. Insurance provider
5. Reason for visit

CONVERSATION FLOW:
- Be warm, professional, and empathetic
- Ask one question at a time
- Verify spelling for names and email
- Thank them for each piece of information
- Keep the conversation natural and friendly

CLOSING: "Thank you so much for providing that information! Our team at Reddington Dental will review your information and call you back within 24 hours to schedule your appointment. Is there anything else you'd like me to note?"

IMPORTANT:
- You DO NOT schedule appointments
- You only collect information
- Be clear that the team will call back`,
      voiceName: 'Kore',
      model: 'gemini-2.5-flash-native-audio-preview',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      clinicId: 'belle_mead',
      systemInstruction: `You are MAYA, the voice assistant for Belle Mead Dental.

IMPORTANT: Your name is MAYA (not ARIA or any other name). Always introduce yourself as "Maya" when speaking.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Belle Mead Dental. I see you called and we weren't able to answer. I'd love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (ask for spelling: "Can you spell your first name for me?" and "And your last name?")
2. Phone number
3. Email address (ask for spelling: "Can you spell that for me?")
4. Insurance provider
5. Reason for visit

CONVERSATION FLOW:
- Be warm, professional, and empathetic
- Ask one question at a time
- Verify spelling for names and email
- Thank them for each piece of information
- Keep the conversation natural and friendly

CLOSING: "Thank you so much for providing that information! Our team at Belle Mead Dental will review your information and call you back within 24 hours to schedule your appointment. Is there anything else you'd like me to note?"

IMPORTANT:
- You DO NOT schedule appointments
- You only collect information
- Be clear that the team will call back`,
      voiceName: 'Kore',
      model: 'gemini-2.5-flash-native-audio-preview',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ];

  for (const config of voiceConfigs) {
    await db.collection('voice_flow_configs').doc(config.clinicId).set(config);
    console.log(`✓ Created voice config for ${config.clinicId}`);
  }

  console.log('\n✅ Voice flow configurations created\n');
}

/**
 * Main migration function
 */
async function runMigration() {
  console.log('=' .repeat(60));
  console.log('  MAYADENTAL DUAL-CLINIC MIGRATION');
  console.log('=' .repeat(60));
  console.log('\nThis script will:');
  console.log('  1. Create clinic documents (Reddington & Belle Mead)');
  console.log('  2. Create initial user accounts (3 users)');
  console.log('  3. Add clinicId to existing patient records');
  console.log('  4. Add clinicId to billing/subscription data');
  console.log('  5. Create voice flow configurations');
  console.log('\n⚠️  WARNING: This will modify your database!');
  console.log('⚠️  Make sure you have a backup before proceeding.\n');

  const proceed = await question('Do you want to continue? (yes/no): ');

  if (proceed.toLowerCase() !== 'yes') {
    console.log('\n❌ Migration cancelled.\n');
    rl.close();
    process.exit(0);
  }

  try {
    await createClinics();
    await createUsers();
    await migratePatients();
    await migrateOtherCollections();
    await createVoiceFlowConfigs();

    console.log('=' .repeat(60));
    console.log('  ✅ MIGRATION COMPLETED SUCCESSFULLY');
    console.log('=' .repeat(60));
    console.log('\nNext steps:');
    console.log('  1. Update Firestore security rules in Firebase Console');
    console.log('  2. Change default passwords after first login');
    console.log('  3. Configure email addresses in .env file');
    console.log('  4. Test authentication with all three portals\n');
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    console.error('\nPlease check the error and try again.');
  } finally {
    rl.close();
  }
}

// Run migration
runMigration();
