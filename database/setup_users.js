/**
 * Setup Script for MayaDental Supabase Users
 *
 * Run this script to create the initial test users in Supabase.
 *
 * Prerequisites:
 * 1. Run the SQL schema first in Supabase SQL Editor
 * 2. Install dependencies: npm install @supabase/supabase-js
 * 3. Run: node setup_users.js
 */

const { createClient } = require('@supabase/supabase-js');

// Supabase credentials
const SUPABASE_URL = 'https://mrphekabmvdwhxpkinuk.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY; // Get from Supabase dashboard

if (!SUPABASE_SERVICE_KEY) {
    console.error('ERROR: SUPABASE_SERVICE_KEY environment variable is required');
    console.log('\nTo get your service key:');
    console.log('1. Go to Supabase Dashboard');
    console.log('2. Settings > API > service_role key (secret)');
    console.log('3. Run: SUPABASE_SERVICE_KEY=your_key node setup_users.js');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

const users = [
    {
        email: 'admin@reddington.local',
        password: 'temp_password_123',
        profile: {
            username: 'reddington_admin',
            role: 'clinic_admin',
            clinic_id: 'reddington',
            permissions: {
                canViewData: true,
                canEditData: true,
                canTestAgents: true,
                canEditScripts: false,
                canAccessBothClinics: false
            },
            active: true
        }
    },
    {
        email: 'admin@bellemead.local',
        password: 'temp_password_123',
        profile: {
            username: 'bellemead_admin',
            role: 'clinic_admin',
            clinic_id: 'belle_mead',
            permissions: {
                canViewData: true,
                canEditData: true,
                canTestAgents: true,
                canEditScripts: false,
                canAccessBothClinics: false
            },
            active: true
        }
    },
    {
        email: 'developer@mayadental.local',
        password: 'dev_password_123',
        profile: {
            username: 'developer',
            role: 'developer_admin',
            clinic_id: null,
            permissions: {
                canViewData: true,
                canEditData: true,
                canTestAgents: true,
                canEditScripts: true,
                canAccessBothClinics: true
            },
            active: true
        }
    }
];

async function createUser(userData) {
    const { email, password, profile } = userData;

    console.log(`\nCreating user: ${email}...`);

    // Check if user already exists
    const { data: existingUser } = await supabase.auth.admin.listUsers();
    const userExists = existingUser?.users?.some(u => u.email === email);

    if (userExists) {
        console.log(`  User ${email} already exists, skipping auth creation...`);

        // Get the existing auth user
        const user = existingUser.users.find(u => u.email === email);

        // Update/create profile
        const { error: profileError } = await supabase
            .from('users')
            .upsert({
                auth_id: user.id,
                email: email,
                ...profile
            }, { onConflict: 'auth_id' });

        if (profileError) {
            console.error(`  Error updating profile: ${profileError.message}`);
        } else {
            console.log(`  Profile updated for: ${email}`);
        }
        return;
    }

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true // Auto-confirm email
    });

    if (authError) {
        console.error(`  Error creating auth user: ${authError.message}`);
        return;
    }

    console.log(`  Auth user created: ${authData.user.id}`);

    // Create user profile
    const { error: profileError } = await supabase
        .from('users')
        .insert({
            auth_id: authData.user.id,
            email: email,
            ...profile
        });

    if (profileError) {
        console.error(`  Error creating profile: ${profileError.message}`);
    } else {
        console.log(`  Profile created for: ${email}`);
    }
}

async function main() {
    console.log('========================================');
    console.log('  MayaDental User Setup');
    console.log('========================================');
    console.log('\nCreating users in Supabase...\n');

    for (const user of users) {
        await createUser(user);
    }

    console.log('\n========================================');
    console.log('  Setup Complete!');
    console.log('========================================');
    console.log('\nTest Credentials:');
    console.log('----------------------------------------');
    console.log('Reddington Admin:');
    console.log('  Email: admin@reddington.local');
    console.log('  Password: temp_password_123');
    console.log('');
    console.log('Belle Mead Admin:');
    console.log('  Email: admin@bellemead.local');
    console.log('  Password: temp_password_123');
    console.log('');
    console.log('Developer Admin:');
    console.log('  Email: developer@mayadental.local');
    console.log('  Password: dev_password_123');
    console.log('----------------------------------------');
    console.log('\nIMPORTANT: Change these passwords after first login!');
}

main().catch(console.error);
