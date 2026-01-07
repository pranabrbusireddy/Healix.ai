#!/usr/bin/env node
/**
 * Stripe Product Setup Script
 *
 * Creates all required products and prices for Maya Dental AI
 * Run this once to set up your Stripe account with the correct products.
 */

require('dotenv').config();
const fs = require('fs');

// Check for Stripe key
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!STRIPE_SECRET_KEY) {
    console.error('❌ Error: STRIPE_SECRET_KEY not found in .env file');
    process.exit(1);
}

const stripe = require('stripe')(STRIPE_SECRET_KEY);

console.log('🔧 Setting up Stripe products and prices...\n');

const priceIds = {};

async function createProducts() {
    try {
        // 1. Starter Plan (Subscription)
        console.log('Creating Starter Plan...');
        const starterProduct = await stripe.products.create({
            name: 'Starter Plan',
            description: '500 credits/month - Perfect for solo practices',
            metadata: {
                tier: 'starter',
                credits: '500'
            }
        });
        const starterPrice = await stripe.prices.create({
            product: starterProduct.id,
            unit_amount: 4900,  // $49.00
            currency: 'usd',
            recurring: { interval: 'month' },
            nickname: 'Starter Monthly'
        });
        priceIds.starter = starterPrice.id;
        console.log(`✅ Created: ${starterPrice.id}`);

        // 2. Professional Plan (Subscription)
        console.log('Creating Professional Plan...');
        const professionalProduct = await stripe.products.create({
            name: 'Professional Plan',
            description: '2,000 credits/month - Best for growing practices',
            metadata: {
                tier: 'professional',
                credits: '2000'
            }
        });
        const professionalPrice = await stripe.prices.create({
            product: professionalProduct.id,
            unit_amount: 14900,  // $149.00
            currency: 'usd',
            recurring: { interval: 'month' },
            nickname: 'Professional Monthly'
        });
        priceIds.professional = professionalPrice.id;
        console.log(`✅ Created: ${professionalPrice.id}`);

        // 3. Enterprise Plan (Subscription)
        console.log('Creating Enterprise Plan...');
        const enterpriseProduct = await stripe.products.create({
            name: 'Enterprise Plan',
            description: '10,000 credits/month - For DSOs and large groups',
            metadata: {
                tier: 'enterprise',
                credits: '10000'
            }
        });
        const enterprisePrice = await stripe.prices.create({
            product: enterpriseProduct.id,
            unit_amount: 49900,  // $499.00
            currency: 'usd',
            recurring: { interval: 'month' },
            nickname: 'Enterprise Monthly'
        });
        priceIds.enterprise = enterprisePrice.id;
        console.log(`✅ Created: ${enterprisePrice.id}`);

        // 4. 100 Credits Pack (One-time)
        console.log('Creating 100 Credits Pack...');
        const pack100Product = await stripe.products.create({
            name: '100 Credits Pack',
            description: '100 credits one-time purchase',
            metadata: {
                credits: '100',
                type: 'one_time'
            }
        });
        const pack100Price = await stripe.prices.create({
            product: pack100Product.id,
            unit_amount: 1500,  // $15.00
            currency: 'usd',
            nickname: '100 Credits'
        });
        priceIds.pack_100 = pack100Price.id;
        console.log(`✅ Created: ${pack100Price.id}`);

        // 5. 500 Credits Pack (One-time)
        console.log('Creating 500 Credits Pack...');
        const pack500Product = await stripe.products.create({
            name: '500 Credits Pack',
            description: '500 credits one-time purchase',
            metadata: {
                credits: '500',
                type: 'one_time'
            }
        });
        const pack500Price = await stripe.prices.create({
            product: pack500Product.id,
            unit_amount: 5900,  // $59.00
            currency: 'usd',
            nickname: '500 Credits'
        });
        priceIds.pack_500 = pack500Price.id;
        console.log(`✅ Created: ${pack500Price.id}`);

        // 6. 1000 Credits Pack (One-time)
        console.log('Creating 1000 Credits Pack...');
        const pack1000Product = await stripe.products.create({
            name: '1000 Credits Pack',
            description: '1000 credits one-time purchase',
            metadata: {
                credits: '1000',
                type: 'one_time'
            }
        });
        const pack1000Price = await stripe.prices.create({
            product: pack1000Product.id,
            unit_amount: 9900,  // $99.00
            currency: 'usd',
            nickname: '1000 Credits'
        });
        priceIds.pack_1000 = pack1000Price.id;
        console.log(`✅ Created: ${pack1000Price.id}`);

        console.log('\n' + '='.repeat(60));
        console.log('✅ All products and prices created successfully!');
        console.log('='.repeat(60));

        console.log('\n📋 Price IDs to update in your code:\n');
        console.log('Backend (backend/services/stripe_service.py):');
        console.log(`  'price_starter_monthly': '${priceIds.starter}'`);
        console.log(`  'price_professional_monthly': '${priceIds.professional}'`);
        console.log(`  'price_enterprise_monthly': '${priceIds.enterprise}'`);
        console.log(`  'price_credits_100': '${priceIds.pack_100}'`);
        console.log(`  'price_credits_500': '${priceIds.pack_500}'`);
        console.log(`  'price_credits_1000': '${priceIds.pack_1000}'`);

        console.log('\nFrontend (frontend/src/services/stripeService.js):');
        console.log(`  STARTER.priceId: '${priceIds.starter}'`);
        console.log(`  PROFESSIONAL.priceId: '${priceIds.professional}'`);
        console.log(`  ENTERPRISE.priceId: '${priceIds.enterprise}'`);
        console.log(`  CREDITS_100.priceId: '${priceIds.pack_100}'`);
        console.log(`  CREDITS_500.priceId: '${priceIds.pack_500}'`);
        console.log(`  CREDITS_1000.priceId: '${priceIds.pack_1000}'`);

        console.log('\n💡 Saving price IDs to price_ids.txt for reference...');
        const content = `# Stripe Price IDs
# Generated: ${new Date().toISOString()}

starter=${priceIds.starter}
professional=${priceIds.professional}
enterprise=${priceIds.enterprise}
pack_100=${priceIds.pack_100}
pack_500=${priceIds.pack_500}
pack_1000=${priceIds.pack_1000}
`;
        fs.writeFileSync('price_ids.txt', content);
        console.log('✅ Saved to backend/price_ids.txt');

        console.log('\n🎉 Setup complete! Now updating your code files...');
        return priceIds;

    } catch (error) {
        console.error('❌ Error creating products:', error.message);
        process.exit(1);
    }
}

async function updateCodeFiles(priceIds) {
    // Update backend/services/stripe_service.py
    console.log('\nUpdating backend/services/stripe_service.py...');
    const stripServicePath = './services/stripe_service.py';
    let stripeServiceContent = fs.readFileSync(stripServicePath, 'utf8');

    stripeServiceContent = stripeServiceContent
        .replace(/'price_starter_monthly'/g, `'${priceIds.starter}'`)
        .replace(/'price_professional_monthly'/g, `'${priceIds.professional}'`)
        .replace(/'price_enterprise_monthly'/g, `'${priceIds.enterprise}'`)
        .replace(/'price_credits_100'/g, `'${priceIds.pack_100}'`)
        .replace(/'price_credits_500'/g, `'${priceIds.pack_500}'`)
        .replace(/'price_credits_1000'/g, `'${priceIds.pack_1000}'`);

    fs.writeFileSync(stripServicePath, stripeServiceContent);
    console.log('✅ Updated backend/services/stripe_service.py');

    // Update frontend/src/services/stripeService.js
    console.log('Updating frontend/src/services/stripeService.js...');
    const frontendStripePath = '../frontend/src/services/stripeService.js';
    let frontendStripeContent = fs.readFileSync(frontendStripePath, 'utf8');

    frontendStripeContent = frontendStripeContent
        .replace(/priceId: 'price_starter_monthly'/g, `priceId: '${priceIds.starter}'`)
        .replace(/priceId: 'price_professional_monthly'/g, `priceId: '${priceIds.professional}'`)
        .replace(/priceId: 'price_enterprise_monthly'/g, `priceId: '${priceIds.enterprise}'`)
        .replace(/priceId: 'price_credits_100'/g, `priceId: '${priceIds.pack_100}'`)
        .replace(/priceId: 'price_credits_500'/g, `priceId: '${priceIds.pack_500}'`)
        .replace(/priceId: 'price_credits_1000'/g, `priceId: '${priceIds.pack_1000}'`);

    fs.writeFileSync(frontendStripePath, frontendStripeContent);
    console.log('✅ Updated frontend/src/services/stripeService.js');

    console.log('\n🎊 All files updated with real Stripe price IDs!');
    console.log('📝 Please review the changes and commit them.');
}

// Run the setup
createProducts()
    .then(updateCodeFiles)
    .catch(error => {
        console.error('❌ Setup failed:', error);
        process.exit(1);
    });
