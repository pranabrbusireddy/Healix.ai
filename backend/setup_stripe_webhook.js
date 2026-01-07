#!/usr/bin/env node
/**
 * Stripe Webhook Setup Script
 *
 * Creates a webhook endpoint in Stripe for handling payment events
 */

require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const WEBHOOK_EVENTS = [
    'checkout.session.completed',
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'invoice.paid',
    'invoice.payment_failed'
];

async function setupWebhook() {
    try {
        // Get the backend URL from env or use default
        const backendUrl = process.env.VITE_API_URL || 'https://mayadental.onrender.com';
        const webhookUrl = `${backendUrl}/api/stripe/webhook`;

        console.log(`🔧 Setting up Stripe webhook at: ${webhookUrl}\n`);

        // List existing webhooks to avoid duplicates
        const existingWebhooks = await stripe.webhookEndpoints.list({ limit: 100 });
        const existingEndpoint = existingWebhooks.data.find(wh => wh.url === webhookUrl);

        if (existingEndpoint) {
            console.log('⚠️  Webhook endpoint already exists:');
            console.log(`   ID: ${existingEndpoint.id}`);
            console.log(`   URL: ${existingEndpoint.url}`);
            console.log(`   Secret: ${existingEndpoint.secret}`);
            console.log(`\n📝 Add this to backend/.env:`);
            console.log(`STRIPE_WEBHOOK_SECRET=${existingEndpoint.secret}`);
            return;
        }

        // Create new webhook
        const webhook = await stripe.webhookEndpoints.create({
            url: webhookUrl,
            enabled_events: WEBHOOK_EVENTS,
            description: 'Maya Dental AI - Payment Events'
        });

        console.log('✅ Webhook endpoint created successfully!\n');
        console.log('Webhook Details:');
        console.log(`  ID: ${webhook.id}`);
        console.log(`  URL: ${webhook.url}`);
        console.log(`  Status: ${webhook.status}`);
        console.log(`  Events: ${webhook.enabled_events.join(', ')}`);
        console.log(`\n🔑 Webhook Signing Secret: ${webhook.secret}`);

        console.log(`\n📝 Add this to backend/.env:`);
        console.log(`STRIPE_WEBHOOK_SECRET=${webhook.secret}`);

        console.log('\n✅ Setup complete!');
        console.log('\n⚠️  Important: Update your backend/.env file with the webhook secret above');

    } catch (error) {
        console.error('❌ Error setting up webhook:', error.message);
        if (error.type === 'StripeInvalidRequestError') {
            console.error('\n💡 Tip: Make sure your backend URL is accessible from the internet');
            console.error('   For local development, use a tool like ngrok to expose your localhost');
        }
        process.exit(1);
    }
}

setupWebhook();
