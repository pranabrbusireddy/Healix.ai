# Stripe Setup Guide

## Current Error: 400 - Failed to create checkout session

The backend is returning a 400 error because the Stripe products haven't been created yet.

## Step 1: Deploy Firestore Security Rules

```bash
# Install Firebase CLI if needed
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize project (if not already done)
firebase init firestore
# Select your project: maya-ai-bdcdc
# Accept default firestore.rules and firestore.indexes.json

# Deploy the rules
firebase deploy --only firestore:rules
```

## Step 2: Create Stripe Products

Go to https://dashboard.stripe.com/test/products and create these products:

### Subscriptions (Recurring)

1. **Starter Plan**
   - Name: `Starter Plan`
   - Price: `$49.00 USD` / month
   - Price ID: Copy this after creation
   - Update `backend/services/stripe_service.py` line 19: Replace `price_starter_monthly` with actual price ID

2. **Professional Plan**
   - Name: `Professional Plan`
   - Price: `$149.00 USD` / month
   - Price ID: Copy this after creation
   - Update line 24: Replace `price_professional_monthly`

3. **Enterprise Plan**
   - Name: `Enterprise Plan`
   - Price: `$499.00 USD` / month
   - Price ID: Copy this after creation
   - Update line 29: Replace `price_enterprise_monthly`

### Credit Packs (One-time)

4. **100 Credits Pack**
   - Name: `100 Credits Pack`
   - Price: `$15.00 USD` (one-time)
   - Price ID: Copy this after creation
   - Update line 35: Replace `price_credits_100`

5. **500 Credits Pack**
   - Name: `500 Credits Pack`
   - Price: `$59.00 USD` (one-time)
   - Price ID: Copy this after creation
   - Update line 40: Replace `price_credits_500`

6. **1000 Credits Pack**
   - Name: `1000 Credits Pack`
   - Price: `$99.00 USD` (one-time)
   - Price ID: Copy this after creation
   - Update line 45: Replace `price_credits_1000`

## Step 3: Update Stripe Service with Real Price IDs

Edit `backend/services/stripe_service.py`:

```python
STRIPE_PRICES = {
    # Subscriptions - REPLACE WITH YOUR ACTUAL PRICE IDs
    'price_1Xxxxx': {  # Your actual Starter price ID
        'name': 'Starter Plan',
        'type': 'subscription',
        'credits': 500,
        'tier': 'starter'
    },
    'price_1Yyyyy': {  # Your actual Professional price ID
        'name': 'Professional Plan',
        'type': 'subscription',
        'credits': 2000,
        'tier': 'professional'
    },
    # ... etc
}
```

## Step 4: Also Update Frontend

Edit `frontend/src/services/stripeService.js` lines 13-50 with the same price IDs.

## Step 5: Set Up Webhook

1. Go to https://dashboard.stripe.com/test/webhooks
2. Click "Add endpoint"
3. Endpoint URL: `https://your-backend-domain.com/api/stripe/webhook`
4. Select events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
5. Copy the webhook signing secret
6. Add to `backend/.env`:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
   ```

## Step 6: Create Firebase Indexes

Click this link to create the required index:
https://console.firebase.google.com/v1/r/project/maya-ai-bdcdc/firestore/indexes?create_composite=ClJwcm9qZWN0cy9tYXlhLWFpLWJkY2RjL2RhdGFiYXNlcy8oZGVmYXVsdCkvY29sbGVjdGlvbkdyb3Vwcy9jcmVkaXRfdXNhZ2UvaW5kZXhlcy9fEAEaCgoGdXNlcklkEAEaDQoJdGltZXN0YW1wEAIaDAoIX19uYW1lX18QAg

## Step 7: Redeploy Backend

```bash
cd backend
git pull
# Redeploy to Render/Railway with updated code
```

## Testing

After setup, test in this order:

1. ✅ Free trial signup (should work immediately)
2. ✅ Credit pack purchase (opens Stripe checkout)
3. ✅ Subscription upgrade (opens Stripe checkout)
4. ✅ Webhook processing (after successful payment)

## Demo Mode Fallback

The system gracefully falls back to localStorage if:
- Backend is unreachable
- Stripe products aren't created yet
- Firebase rules block access

This allows development/testing without a full setup.
