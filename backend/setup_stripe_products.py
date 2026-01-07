#!/usr/bin/env python3
"""
Stripe Product Setup Script

Creates all required products and prices for Maya Dental AI
Run this once to set up your Stripe account with the correct products.
"""

import os
import stripe
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
stripe.api_key = os.getenv('STRIPE_SECRET_KEY')

if not stripe.api_key:
    print("❌ Error: STRIPE_SECRET_KEY not found in .env file")
    exit(1)

print("🔧 Setting up Stripe products and prices...\n")

# Store the created price IDs
price_ids = {}

# 1. Starter Plan (Subscription)
print("Creating Starter Plan...")
starter_product = stripe.Product.create(
    name="Starter Plan",
    description="500 credits/month - Perfect for solo practices",
    metadata={
        'tier': 'starter',
        'credits': '500'
    }
)
starter_price = stripe.Price.create(
    product=starter_product.id,
    unit_amount=4900,  # $49.00
    currency='usd',
    recurring={'interval': 'month'},
    nickname='Starter Monthly'
)
price_ids['starter'] = starter_price.id
print(f"✅ Created: {starter_price.id}")

# 2. Professional Plan (Subscription)
print("Creating Professional Plan...")
professional_product = stripe.Product.create(
    name="Professional Plan",
    description="2,000 credits/month - Best for growing practices",
    metadata={
        'tier': 'professional',
        'credits': '2000'
    }
)
professional_price = stripe.Price.create(
    product=professional_product.id,
    unit_amount=14900,  # $149.00
    currency='usd',
    recurring={'interval': 'month'},
    nickname='Professional Monthly'
)
price_ids['professional'] = professional_price.id
print(f"✅ Created: {professional_price.id}")

# 3. Enterprise Plan (Subscription)
print("Creating Enterprise Plan...")
enterprise_product = stripe.Product.create(
    name="Enterprise Plan",
    description="10,000 credits/month - For DSOs and large groups",
    metadata={
        'tier': 'enterprise',
        'credits': '10000'
    }
)
enterprise_price = stripe.Price.create(
    product=enterprise_product.id,
    unit_amount=49900,  # $499.00
    currency='usd',
    recurring={'interval': 'month'},
    nickname='Enterprise Monthly'
)
price_ids['enterprise'] = enterprise_price.id
print(f"✅ Created: {enterprise_price.id}")

# 4. 100 Credits Pack (One-time)
print("Creating 100 Credits Pack...")
pack100_product = stripe.Product.create(
    name="100 Credits Pack",
    description="100 credits one-time purchase",
    metadata={
        'credits': '100',
        'type': 'one_time'
    }
)
pack100_price = stripe.Price.create(
    product=pack100_product.id,
    unit_amount=1500,  # $15.00
    currency='usd',
    nickname='100 Credits'
)
price_ids['pack_100'] = pack100_price.id
print(f"✅ Created: {pack100_price.id}")

# 5. 500 Credits Pack (One-time)
print("Creating 500 Credits Pack...")
pack500_product = stripe.Product.create(
    name="500 Credits Pack",
    description="500 credits one-time purchase",
    metadata={
        'credits': '500',
        'type': 'one_time'
    }
)
pack500_price = stripe.Price.create(
    product=pack500_product.id,
    unit_amount=5900,  # $59.00
    currency='usd',
    nickname='500 Credits'
)
price_ids['pack_500'] = pack500_price.id
print(f"✅ Created: {pack500_price.id}")

# 6. 1000 Credits Pack (One-time)
print("Creating 1000 Credits Pack...")
pack1000_product = stripe.Product.create(
    name="1000 Credits Pack",
    description="1000 credits one-time purchase",
    metadata={
        'credits': '1000',
        'type': 'one_time'
    }
)
pack1000_price = stripe.Price.create(
    product=pack1000_product.id,
    unit_amount=9900,  # $99.00
    currency='usd',
    nickname='1000 Credits'
)
price_ids['pack_1000'] = pack1000_price.id
print(f"✅ Created: {pack1000_price.id}")

print("\n" + "="*60)
print("✅ All products and prices created successfully!")
print("="*60)

print("\n📋 Price IDs to update in your code:\n")
print("Backend (backend/services/stripe_service.py):")
print(f"  'price_starter_monthly': '{price_ids['starter']}'")
print(f"  'price_professional_monthly': '{price_ids['professional']}'")
print(f"  'price_enterprise_monthly': '{price_ids['enterprise']}'")
print(f"  'price_credits_100': '{price_ids['pack_100']}'")
print(f"  'price_credits_500': '{price_ids['pack_500']}'")
print(f"  'price_credits_1000': '{price_ids['pack_1000']}'")

print("\nFrontend (frontend/src/services/stripeService.js):")
print(f"  STARTER.priceId: '{price_ids['starter']}'")
print(f"  PROFESSIONAL.priceId: '{price_ids['professional']}'")
print(f"  ENTERPRISE.priceId: '{price_ids['enterprise']}'")
print(f"  CREDITS_100.priceId: '{price_ids['pack_100']}'")
print(f"  CREDITS_500.priceId: '{price_ids['pack_500']}'")
print(f"  CREDITS_1000.priceId: '{price_ids['pack_1000']}'")

print("\n💡 Saving price IDs to price_ids.txt for reference...")
with open('price_ids.txt', 'w') as f:
    f.write("# Stripe Price IDs\n")
    f.write("# Generated: " + __import__('datetime').datetime.now().isoformat() + "\n\n")
    for key, value in price_ids.items():
        f.write(f"{key}={value}\n")

print("✅ Saved to backend/price_ids.txt")
print("\n🎉 Setup complete! Now update your code with these price IDs.")
