# Maya Dental AI - Business Plan

## Executive Summary

**Maya Dental AI** is a SaaS platform that provides AI-powered voice and chat scheduling assistants specifically designed for dental practices. By leveraging Google Gemini's advanced conversational AI, we automate patient appointment scheduling, reduce no-shows, and improve chair utilization for dental clinics of all sizes.

### Value Proposition
- **24/7 Availability**: Never miss a patient call, even after hours
- **30-Second Average Booking**: Faster than human receptionists
- **98% Accuracy Rate**: Reliable appointment handling
- **Reduced Labor Costs**: Save $40,000-$60,000/year on front desk staffing

---

## Market Analysis

### Target Market
| Segment | Size (US) | Characteristics |
|---------|-----------|-----------------|
| Solo Practitioners | ~120,000 | 1 dentist, 1-2 staff, budget-conscious |
| Small Group Practices | ~45,000 | 2-5 dentists, growing, need efficiency |
| DSOs (Dental Service Orgs) | ~400+ | Multiple locations, enterprise needs |

### Total Addressable Market (TAM)
- **165,000+ dental practices** in the United States
- Average practice handles **3,500 calls/year** for scheduling
- Market opportunity: **$500M+** in dental practice automation

### Pain Points We Solve
1. **Missed Calls = Lost Revenue**: 35% of calls to dental offices go unanswered
2. **High Staffing Costs**: Front desk staff costs $35,000-$50,000/year + benefits
3. **Scheduling Inefficiency**: Manual booking takes 3-5 minutes per call
4. **No-Show Rates**: Average 20% no-show rate costs practices $150,000/year
5. **After-Hours Demand**: 40% of patients prefer booking outside business hours

---

## Product Overview

### Core Features
| Feature | Description | Credit Cost |
|---------|-------------|-------------|
| **Voice Scheduling** | AI voice agent handles inbound calls | 3 credits/call |
| **Chat Scheduling** | Website chat widget for online booking | 1 credit/session |
| **Calendar Sync** | Bi-directional Google Calendar integration | Free |
| **Analytics Dashboard** | Chair utilization, peak hours, predictions | 1 credit/refresh |
| **Patient Records** | CRM for collected patient information | Included |
| **Multi-Location** | Support for multiple practice locations | Pro+ plans |

### Integrations
- Google Calendar (active)
- Dentrix (planned Q2 2025)
- Eaglesoft (planned Q3 2025)
- Open Dental (planned Q4 2025)

---

## Revenue Model: Credit-Based Pricing

### Why Credits?
Credit-based pricing aligns our revenue with our costs (API usage) while providing customers flexibility and transparency. Practices only pay for what they use.

### Pricing Tiers

| Plan | Monthly Price | Credits | Cost per Credit | Target Customer |
|------|---------------|---------|-----------------|-----------------|
| **Starter** | $49 | 500 | $0.098 | Solo practitioners |
| **Professional** | $149 | 2,000 | $0.075 | Small group practices |
| **Enterprise** | $499 | 10,000 | $0.050 | DSOs, multi-location |

### Credit Economics

| Action | Credits | Our Cost | Customer Pays | Margin |
|--------|---------|----------|---------------|--------|
| Voice Call (3 credits) | 3 | ~$0.003 | ~$0.15-$0.30 | 95%+ |
| Chat Session (1 credit) | 1 | ~$0.001 | ~$0.05-$0.10 | 95%+ |
| Analytics Refresh | 1 | ~$0.001 | ~$0.05-$0.10 | 95%+ |

### Cost Structure

| Expense | Monthly Cost | Notes |
|---------|--------------|-------|
| Gemini API | Variable (~$0.001/call) | Per-use, scales with customers |
| Supabase | $25-$600 | Database, auth, storage |
| Hosting (Vercel) | $20-$400 | Frontend + serverless functions |
| Google Cloud | $50-$500 | Calendar API, other services |
| **Total Fixed** | ~$100-$1,500 | Scales with usage |

### Revenue Projections

| Year | Customers | MRR | ARR |
|------|-----------|-----|-----|
| Year 1 | 100 | $12,000 | $144,000 |
| Year 2 | 500 | $60,000 | $720,000 |
| Year 3 | 2,000 | $240,000 | $2,880,000 |

---

## Go-to-Market Strategy

### Phase 1: Early Adopters (Months 1-6)
**Target**: 50-100 solo practitioners

**Channels**:
1. **Direct Outreach**: Cold email/call to local dental offices
2. **LinkedIn**: Content marketing targeting dental practice owners
3. **Dental Forums**: Dentaltown, Reddit r/Dentistry
4. **Partnerships**: Local dental supply companies

**Offer**: 14-day free trial + onboarding call

### Phase 2: Growth (Months 6-18)
**Target**: 500 practices (mix of solo + small groups)

**Channels**:
1. **SEO**: Target "dental scheduling software", "dental AI assistant"
2. **Google Ads**: Intent-based keywords
3. **Referral Program**: $100 credit for successful referrals
4. **Dental Conferences**: ADA, CDA, state conferences
5. **Case Studies**: Publish ROI data from Phase 1 customers

### Phase 3: Scale (Months 18-36)
**Target**: 2,000+ practices including DSOs

**Channels**:
1. **Enterprise Sales Team**: Dedicated reps for DSO accounts
2. **Channel Partners**: Dental software vendors, consultants
3. **Product Integration**: Native integrations with practice management systems

---

## Implementation Guide for Dental Clinics

### Onboarding Process (Day 1-7)

**Day 1: Setup**
1. Create Maya Dental AI account
2. Connect Google Calendar
3. Configure practice hours and locations
4. Set up staff portal access

**Day 2-3: Customization**
1. Add insurance providers accepted
2. Configure appointment types (hygiene, checkup, emergency)
3. Set scheduling rules (buffer times, max daily appointments)
4. Test voice and chat agents

**Day 4-5: Training**
1. Train front desk on Staff Portal
2. Review Analytics Dashboard
3. Set up email notifications
4. Establish escalation procedures

**Day 6-7: Go Live**
1. Soft launch with existing patients
2. Monitor first 10-20 bookings
3. Adjust configurations as needed
4. Full rollout

### Success Metrics to Track

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Booking Completion Rate | >80% | Completed bookings / Total conversations |
| Average Handle Time | <60 seconds | Time from call start to booking confirmation |
| No-Show Reduction | 30% decrease | Compare no-show rates before/after |
| After-Hours Bookings | +25% | Bookings made outside 8am-5pm |
| Patient Satisfaction | >4.5/5 | Post-booking survey |

### ROI Calculator

**Example: Solo Practice with 200 calls/month**

| Current State | With Maya AI |
|---------------|--------------|
| Full-time receptionist: $4,000/mo | Maya Professional: $149/mo |
| Missed calls (35%): 70 calls | Missed calls (5%): 10 calls |
| Lost revenue (70 × $200): $14,000 | Saved revenue: $12,000 |
| **Net Monthly Savings**: | **$15,851** |

---

## Competitive Analysis

| Competitor | Pricing | Strengths | Weaknesses |
|------------|---------|-----------|------------|
| Weave | $300+/mo | Full phone system | Expensive, complex |
| Solutionreach | $350+/mo | Established brand | No AI scheduling |
| Dentrix Voice | $200+/mo | Dentrix integration | Limited to Dentrix |
| **Maya AI** | $49-499/mo | AI-native, affordable | New entrant |

### Our Advantages
1. **AI-First**: Built for conversational AI, not retrofitted
2. **Affordable**: 50-70% cheaper than competitors
3. **Flexible**: Pay for what you use with credits
4. **Modern Stack**: Fast, reliable, easy to integrate

---

## Technical Architecture

### Infrastructure
- **Frontend**: React + Vite (hosted on Vercel)
- **Backend**: Node.js serverless functions
- **Database**: Supabase (PostgreSQL)
- **AI**: Google Gemini 2.0 Flash
- **Auth**: Supabase Auth with SSO support
- **Integrations**: Google Calendar API, Dentrix API (planned)

### Security & Compliance
- [ ] HIPAA Compliance (BAA with Supabase, Google)
- [ ] SOC 2 Type II (in progress)
- [ ] Data encryption at rest and in transit
- [ ] 99.9% uptime SLA
- [ ] Regular security audits

---

## Team & Hiring Plan

### Current Team
- Founder/CEO: Product vision, sales
- AI/ML Engineer: Gemini integration, voice AI

### Hiring Roadmap

| Role | When | Salary Range |
|------|------|--------------|
| Customer Success Manager | 100 customers | $60-80k |
| Full-Stack Developer | 200 customers | $80-120k |
| Sales Rep (Dental) | 300 customers | $50k + commission |
| Marketing Manager | 500 customers | $70-90k |

---

## Funding & Financials

### Bootstrap Path (Current)
- **Initial Investment**: $10,000 (development, infrastructure)
- **Monthly Burn**: $2,000-$5,000
- **Break-even**: ~50 paying customers at $149/mo average

### Seed Round (Future Option)
- **Target**: $500K-$1M
- **Use of Funds**:
  - Sales & Marketing: 50%
  - Product Development: 30%
  - Operations: 20%
- **Milestones**: 500 customers, Dentrix integration, HIPAA certification

---

## Risk Assessment & Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| API Cost Increases | Medium | Multi-provider strategy (OpenAI fallback) |
| Slow Adoption | High | Focus on ROI messaging, free trials |
| Competition | Medium | Differentiate on price and simplicity |
| Technical Issues | High | Robust monitoring, 24/7 on-call |
| Regulatory (HIPAA) | High | Prioritize compliance certifications |

---

## 12-Month Milestones

| Month | Milestone | Key Metric |
|-------|-----------|------------|
| 1-2 | Beta launch | 10 pilot customers |
| 3-4 | Public launch | 50 customers |
| 5-6 | Product refinement | 95% satisfaction |
| 7-8 | Referral program | 100 customers |
| 9-10 | Dentrix integration | 200 customers |
| 11-12 | Enterprise features | 5 DSO accounts |

---

## Contact & Next Steps

**Maya Dental AI**
- Website: [Coming Soon]
- Email: contact@mayadental.ai
- Demo: Schedule at [link]

### For Dental Practices
1. Sign up for 14-day free trial
2. Connect your Google Calendar
3. Start scheduling patients with AI

### For Investors/Partners
1. Review this business plan
2. Request product demo
3. Schedule call to discuss partnership

---

*Last Updated: December 2024*
*Version: 1.0*
