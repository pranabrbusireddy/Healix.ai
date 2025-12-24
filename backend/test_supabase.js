#!/usr/bin/env node

/**
 * Test script to verify Supabase connection and appointment insertion
 * Run with: node backend/test_supabase.js
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '../frontend/.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

console.log('=== Supabase Connection Test ===\n');
console.log('Supabase URL:', supabaseUrl);
console.log('Supabase Key:', supabaseKey ? `${supabaseKey.substring(0, 20)}...` : 'NOT SET');

if (!supabaseUrl || !supabaseKey) {
    console.error('\n❌ ERROR: Supabase credentials not found in .env');
    console.error('Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
    try {
        console.log('\n1. Testing connection...');
        const { data, error } = await supabase.from('appointments').select('count');

        if (error) {
            console.error('❌ Connection failed:', error.message);
            return false;
        }

        console.log('✅ Connection successful');
        return true;
    } catch (err) {
        console.error('❌ Connection error:', err.message);
        return false;
    }
}

async function testInsert() {
    try {
        console.log('\n2. Testing appointment insert...');

        const testAppointment = {
            full_name: 'Test User',
            email: 'test@example.com',
            phone: '555-0000',
            insurance_provider: 'Test Insurance',
            reason: 'Automated test',
            preferred_date: 'December 30, 2024',
            preferred_time: '10:00 AM',
            transcript: 'Test transcript',
            status: 'pending',
            created_at: new Date().toISOString()
        };

        console.log('Inserting:', JSON.stringify(testAppointment, null, 2));

        const { data, error } = await supabase
            .from('appointments')
            .insert(testAppointment)
            .select();

        if (error) {
            console.error('❌ Insert failed:', error.message);
            console.error('Error details:', JSON.stringify(error, null, 2));
            return false;
        }

        console.log('✅ Insert successful!');
        console.log('Inserted data:', JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('❌ Insert error:', err.message);
        return false;
    }
}

async function listAppointments() {
    try {
        console.log('\n3. Fetching all appointments...');

        const { data, error } = await supabase
            .from('appointments')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(5);

        if (error) {
            console.error('❌ Fetch failed:', error.message);
            return;
        }

        console.log(`✅ Found ${data.length} appointment(s):`);
        data.forEach((apt, idx) => {
            console.log(`\n${idx + 1}. ${apt.full_name}`);
            console.log(`   Email: ${apt.email}`);
            console.log(`   Phone: ${apt.phone}`);
            console.log(`   Date/Time: ${apt.preferred_date} at ${apt.preferred_time}`);
            console.log(`   Status: ${apt.status}`);
        });
    } catch (err) {
        console.error('❌ Fetch error:', err.message);
    }
}

async function main() {
    const connected = await testConnection();
    if (!connected) {
        console.log('\n💡 Troubleshooting tips:');
        console.log('1. Check that VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in frontend/.env');
        console.log('2. Verify the appointments table exists in Supabase');
        console.log('3. Check Row Level Security policies allow anon inserts');
        process.exit(1);
    }

    await testInsert();
    await listAppointments();

    console.log('\n=== Test Complete ===\n');
}

main();
