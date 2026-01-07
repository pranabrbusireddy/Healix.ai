# LLM API Costs & Pricing Analysis

## Overview

This document outlines all LLM and API costs that will hit the Maya AI account, along with a detailed pricing strategy to ensure profitability while remaining competitive.

---

## 1. API Cost Breakdown

### Google Gemini API Costs

| Model | Use Case | Input Price | Output Price | Typical Usage |
|-------|----------|-------------|--------------|---------------|
| Gemini 2.5 Flash | Voice Agent (Real-time) | $0.15/1M tokens | $0.60/1M tokens | ~500-1000 tokens/call |
| Gemini 2.0 Flash | Chat Agent | $0.10/1M tokens | $0.40/1M tokens | ~300-600 tokens/session |
| Gemini 1.5 Pro | Complex reasoning (if needed) | $1.25/1M tokens | $5.00/1M tokens | Reserved for edge cases |

**Audio Processing (Gemini Live API):**
- Audio input: ~$0.00025 per second of audio
- Typical voice call: 2-5 minutes = $0.03 - $0.075 per call

### Estimated Cost Per Interaction

| Interaction Type | Tokens Used | Gemini Cost | Audio Cost | Total Cost |
|------------------|-------------|-------------|------------|------------|
| **Voice Call** (3 min avg) | ~800 tokens | $0.0005 | $0.045 | **~$0.05** |
| **Chat Session** (5 messages) | ~500 tokens | $0.0003 | $0.00 | **~$0.001** |
| **Complex Chat** (15 messages) | ~1500 tokens | $0.0009 | $0.00 | **~$0.002** |

### Firebase Costs

| Service | Free Tier | Overage Cost |
|---------|-----------|--------------|
| Firestore Reads | 50,000/day | $0.06/100K reads |
| Firestore Writes | 20,000/day | $0.18/100K writes |
| Firestore Storage | 1 GB | $0.18/GB/month |
| Auth (if enabled) | 50K MAU | $0.0055/MAU |

**Estimated Firebase cost per user:** $0.50 - $2.00/month (depends on activity)

### Other API Costs

| Service | Cost |
|---------|------|
| Google Calendar API | Free (generous quota) |
| Stripe API | 2.9% + $0.30 per transaction |

---

## 2. Competitor Pricing Analysis

### Market Research Summary

| Competitor | Starting Price | Model | Key Features |
|------------|----------------|-------|--------------|
| **Viva AI** | ~$150-300/mo* | Credit-based (Gold/Platinum/Diamond) | Voice + Chat, Multi-channel |
| **Dentina AI** | Custom (demo required) | Flat rate | 24/7 scheduling, PMS integration |
| **Denota.ai** | $49-99/mo | Subscription | Basic ($49), Unlimited ($99) |
| **Generic AI Receptionists** | $25-600/mo | Tiered | Basic to Enterprise |
| **Legacy Dental Software** | $200-400/mo | Per-seat licensing | Limited AI |

*Viva AI uses a credit system similar to ours, with tiered plans

### Competitive Positioning

Maya AI targets **50-70% lower pricing** than legacy providers while offering:
- True conversational AI (voice + chat)
- Credit-based pay-per-use model
- Modern tech stack
- Transparent pricing

---

## 3. Credit System Economics

### Cost to Maya per Credit

| Action | Credits | Our Cost | Revenue per Credit |
|--------|---------|----------|-------------------|
| Voice Call | 3 credits | $0.05 | $0.15 at $0.05/credit |
| Chat Session | 1 credit | $0.002 | $0.05 at $0.05/credit |
| Analytics Refresh | 1 credit | $0.001 | $0.05 at $0.05/credit |

### Margin Analysis

**At $0.05/credit (Starter tier effective rate):**
- Voice call: $0.15 revenue - $0.05 cost = **67% margin**
- Chat session: $0.05 revenue - $0.002 cost = **96% margin**
- Blended margin (assuming 30% voice, 70% chat): **~87% margin**

**At $0.099/credit (pack_1000 rate):**
- Voice call: $0.297 revenue - $0.05 cost = **83% margin**
- Chat session: $0.099 revenue - $0.002 cost = **98% margin**

---

## 4. Subscription Tier Profitability

### Free Trial (100 credits, 14 days)
- **Revenue:** $0
- **Max Cost:** ~$2.00 (if all credits used on voice)
- **Purpose:** Customer acquisition

### Starter Plan ($49/mo, 500 credits)
- **Revenue:** $49
- **Max Cost:** ~$8.33 (all voice) or ~$1.00 (all chat)
- **Expected Cost:** ~$3.00 (mixed usage)
- **Profit Margin:** **~94%**

### Professional Plan ($149/mo, 2,000 credits)
- **Revenue:** $149
- **Max Cost:** ~$33.33 (all voice) or ~$4.00 (all chat)
- **Expected Cost:** ~$12.00 (mixed usage)
- **Profit Margin:** **~92%**

### Enterprise Plan ($499/mo, 10,000 credits)
- **Revenue:** $499
- **Max Cost:** ~$166.67 (all voice) or ~$20.00 (all chat)
- **Expected Cost:** ~$60.00 (mixed usage)
- **Profit Margin:** **~88%**
- **Note:** Includes dedicated support overhead

### Credit Pack Profitability

| Pack | Price | Credits | Cost/Credit | Our Cost (max) | Margin |
|------|-------|---------|-------------|----------------|--------|
| 100 credits | $15 | 100 | $0.15 | $1.67 | **89%** |
| 500 credits | $59 | 500 | $0.118 | $8.33 | **86%** |
| 1,000 credits | $99 | 1000 | $0.099 | $16.67 | **83%** |

---

## 5. Pricing Recommendations

### Finalized Pricing Structure

#### Subscription Tiers

| Tier | Monthly Price | Credits | Effective Rate | Target Customer |
|------|---------------|---------|----------------|-----------------|
| **Free Trial** | $0 | 100 | N/A | Prospects |
| **Starter** | $49 | 500 | $0.098/credit | Solo practices |
| **Professional** | $149 | 2,000 | $0.075/credit | Growing practices (2-3 locations) |
| **Enterprise** | $499 | 10,000 | $0.050/credit | DSOs, large groups |

#### Add-on Credit Packs

| Pack | Price | Credits | Per Credit |
|------|-------|---------|------------|
| Small | $15 | 100 | $0.15 |
| Medium | $59 | 500 | $0.118 |
| Large | $99 | 1,000 | $0.099 |

### Why This Works

1. **Competitive vs. Market:** Our $49 starting price is 50-70% below legacy providers ($200-400/mo)
2. **Matches Viva AI model:** Credit-based, tiered plans - industry standard
3. **High margins:** 83-94% gross margin on all plans
4. **Volume incentives:** Better per-credit rate encourages upgrades
5. **Enterprise value:** $0.05/credit makes high-volume usage attractive

---

## 6. Break-Even Analysis

### Customer Acquisition Cost (CAC) Recovery

Assuming $50 CAC per customer:
- **Starter:** Recovered in month 1 ($49 - $3 cost = $46 profit)
- **Professional:** Recovered in month 1 ($149 - $12 cost = $137 profit)
- **Enterprise:** Recovered in month 1 ($499 - $60 cost = $439 profit)

### Monthly Costs at Scale

| Customers | Tier Mix | Monthly Revenue | Monthly API Cost | Net Profit |
|-----------|----------|-----------------|------------------|------------|
| 100 | 70/20/10 | $11,580 | ~$960 | **$10,620** |
| 500 | 60/30/10 | $53,450 | ~$4,360 | **$49,090** |
| 1,000 | 50/35/15 | $113,850 | ~$9,460 | **$104,390** |

*Assumes Starter/Professional/Enterprise split and typical usage patterns*

---

## 7. Risk Mitigation

### Cost Controls

1. **Rate limiting:** Prevent API abuse
2. **Credit caps:** Users can't exceed purchased credits
3. **Usage monitoring:** Alert on abnormal patterns
4. **Model optimization:** Use cheapest model that meets quality bar

### Price Adjustment Triggers

Consider price changes if:
- Gemini API prices change by >20%
- Gross margin falls below 70%
- Competitor pricing shifts significantly
- Customer acquisition costs exceed $100

---

## 8. Stripe Fee Impact

### Payment Processing Costs

| Transaction | Stripe Fee | Net Revenue |
|-------------|------------|-------------|
| $15 (pack) | $0.74 (4.9%) | $14.26 |
| $49 (starter) | $1.72 (3.5%) | $47.28 |
| $59 (pack) | $2.01 (3.4%) | $56.99 |
| $99 (pack) | $3.17 (3.2%) | $95.83 |
| $149 (pro) | $4.62 (3.1%) | $144.38 |
| $499 (enterprise) | $14.77 (3.0%) | $484.23 |

**Impact on margins:** ~3-5% reduction, still highly profitable

---

## Summary

| Metric | Value |
|--------|-------|
| **Target Gross Margin** | 85%+ |
| **Competitive Price Position** | 50-70% below legacy |
| **CAC Recovery** | Month 1 |
| **Break-even Customers** | 10-20 |
| **Path to $100K MRR** | ~1,000 customers |

This pricing model ensures Maya AI remains competitive while maintaining strong profitability across all tiers and usage patterns.
