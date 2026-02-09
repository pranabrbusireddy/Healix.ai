#!/usr/bin/env node
/**
 * Supabase Setup Script
 *
 * This script sets up the Maya Dental database and creates the master admin user.
 *
 * REQUIREMENTS:
 * 1. Add SUPABASE_SERVICE_KEY to backend/.env
 *    Get it from: https://supabase.com/dashboard/project/mrphekabmvdwhxpkinuk/settings/api
 *    (Copy the "service_role" key, NOT the anon key)
 *
 * USAGE:
 *   node scripts/setup-supabase.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Configuration
const SUPABASE_URL = 'https://mrphekabmvdwhxpkinuk.supabase.co';
const MASTER_ADMIN_EMAIL = 'ariaclinova@gmail.com';
const MASTER_ADMIN_PASSWORD = 'admin123';

// Load service key from backend/.env
function loadServiceKey() {
    const envPath = path.join(__dirname, '..', 'backend', '.env');
    if (!fs.existsSync(envPath)) {
        console.error('❌ backend/.env not found');
        return null;
    }

    const envContent = fs.readFileSync(envPath, 'utf-8');
    const match = envContent.match(/SUPABASE_SERVICE_KEY=(.+)/);

    if (!match || !match[1] || match[1].trim() === '') {
        return null;
    }

    return match[1].trim();
}

async function main() {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 MAYA DENTAL - SUPABASE SETUP');
    console.log('='.repeat(60));

    const serviceKey = loadServiceKey();

    if (!serviceKey) {
        console.log(`
❌ SUPABASE_SERVICE_KEY not found in backend/.env

To complete setup:

1. Go to: https://supabase.com/dashboard/project/mrphekabmvdwhxpkinuk/settings/api

2. Copy the "service_role" secret key (starts with eyJ...)

3. Add it to backend/.env:
   SUPABASE_SERVICE_KEY=eyJ...your_key_here

4. Run this script again:
   node scripts/setup-supabase.js

Alternatively, you can manually set up in Supabase Dashboard:

1. Go to SQL Editor and run the migrations:
   - supabase/migrations/001_initial_schema.sql
   - supabase/migrations/002_create_admin_user.sql

2. Go to Authentication > Users and create:
   Email: ${MASTER_ADMIN_EMAIL}
   Password: ${MASTER_ADMIN_PASSWORD}
   Check: Auto Confirm User
`);
        process.exit(1);
    }

    console.log(`\n📡 Connecting to: ${SUPABASE_URL}`);

    const supabase = createClient(SUPABASE_URL, serviceKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    });

    // Step 1: Check connection
    console.log('\n📊 Checking database connection...');
    const { data: clinics, error: clinicError } = await supabase.from('clinics').select('id').limit(1);

    if (clinicError) {
        if (clinicError.code === '42P01') {
            console.log('❌ Tables do not exist. Running schema migration...');

            // Read and execute schema
            const schemaPath = path.join(__dirname, '..', 'supabase', 'migrations', '001_initial_schema.sql');
            if (fs.existsSync(schemaPath)) {
                console.log('\n⚠️  Please run the SQL migration manually in Supabase Dashboard:');
                console.log('   https://supabase.com/dashboard/project/mrphekabmvdwhxpkinuk/sql');
                console.log(`\n   File: ${schemaPath}`);
            }
            process.exit(1);
        } else {
            console.error('❌ Database error:', clinicError.message);
            process.exit(1);
        }
    }

    console.log('✅ Database connection successful');

    // Step 2: Create master admin auth user
    console.log('\n👤 Setting up master admin user...');

    // Check if user exists
    const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
        console.error('❌ Error listing users:', listError.message);
        process.exit(1);
    }

    let authUser = existingUsers?.users?.find(u => u.email === MASTER_ADMIN_EMAIL);

    if (authUser) {
        console.log(`✅ Auth user already exists: ${MASTER_ADMIN_EMAIL}`);
    } else {
        console.log(`📝 Creating auth user: ${MASTER_ADMIN_EMAIL}`);
        const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
            email: MASTER_ADMIN_EMAIL,
            password: MASTER_ADMIN_PASSWORD,
            email_confirm: true
        });

        if (createError) {
            console.error('❌ Error creating auth user:', createError.message);
            process.exit(1);
        }

        authUser = newUser.user;
        console.log(`✅ Auth user created: ${authUser.id}`);
    }

    // Step 3: Create/update user profile
    console.log('\n📝 Setting up user profile...');

    const profile = {
        auth_id: authUser.id,
        email: MASTER_ADMIN_EMAIL,
        username: 'master_admin',
        first_name: 'Master',
        last_name: 'Admin',
        role: 'master_admin',
        clinic_ids: ['reddington', 'belle_mead'],
        permissions: {
            canViewAllClinics: true,
            canEditAllClinics: true,
            canManageUsers: true,
            canEditScripts: true,
            canViewAnalytics: true
        },
        active: true
    };

    const { error: profileError } = await supabase
        .from('users')
        .upsert(profile, { onConflict: 'email' });

    if (profileError) {
        console.error('❌ Error creating profile:', profileError.message);
    } else {
        console.log('✅ User profile created/updated');
    }

    // Done
    console.log('\n' + '='.repeat(60));
    console.log('✅ SETUP COMPLETE');
    console.log('='.repeat(60));
    console.log(`
Master Admin Credentials:
  Email:    ${MASTER_ADMIN_EMAIL}
  Password: ${MASTER_ADMIN_PASSWORD}

To start the application:
  cd frontend && npm run dev

Then visit: http://localhost:5173
`);
}

main().catch(err => {
    console.error('❌ Setup failed:', err.message);
    process.exit(1);
});
