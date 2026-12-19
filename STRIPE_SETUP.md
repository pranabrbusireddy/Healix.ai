# Taking subscription payments with Stripe

Plans and prices live in `backend/services/stripe_service.py` (`PLAN_PRICES_INR`) and are
shown by `frontend/src/components/ClinicBilling.jsx`. Change both together. Nothing needs
to be created in Stripe for each plan.

1. In the Stripe dashboard, copy the secret key into `STRIPE_SECRET_KEY` on the backend.
2. Add a webhook to `https://<backend address>/api/stripe/webhook` for these events:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
3. Copy the webhook's signing secret into `STRIPE_WEBHOOK_SECRET` on the backend.
4. Turn on the customer portal in Stripe so clinics can change their card or cancel.

Use Stripe's test mode keys first.
