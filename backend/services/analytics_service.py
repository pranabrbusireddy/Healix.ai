"""
Analytics Service
Server-side aggregation of calls, inquiries, prescriptions, and WhatsApp data.
All methods query existing tables — no new migrations needed.
"""

import logging
from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta

from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)

_instance = None


class AnalyticsService:

    def _get_db(self):
        db = get_supabase_service()
        if not db or not db.client:
            raise RuntimeError("Database unavailable")
        return db.client

    # ------------------------------------------------------------------ #
    # Helpers
    # ------------------------------------------------------------------ #

    @staticmethod
    def _cutoff(days: int) -> str:
        return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

    @staticmethod
    def _date_str(iso: str) -> str:
        """Extract YYYY-MM-DD from an ISO timestamp string."""
        return iso[:10] if iso else ""

    @staticmethod
    def _hour(iso: str) -> int:
        try:
            return datetime.fromisoformat(iso.replace("Z", "+00:00")).hour
        except Exception:
            return 0

    @staticmethod
    def _fill_date_series(by_day: dict, days: int) -> list:
        """Return a sorted list of {date, count} for the last N days, filling gaps with 0."""
        result = []
        today = datetime.now(timezone.utc).date()
        for i in range(days - 1, -1, -1):
            d = (today - timedelta(days=i)).isoformat()
            result.append({"date": d, "count": by_day.get(d, 0)})
        return result

    # ------------------------------------------------------------------ #
    # 1. Overview
    # ------------------------------------------------------------------ #

    async def get_overview(self, location_id: str, days: int = 30) -> dict:
        db = self._get_db()
        now = datetime.now(timezone.utc)
        start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        start_of_week = (now - timedelta(days=now.weekday())).replace(
            hour=0, minute=0, second=0, microsecond=0
        ).isoformat()
        start_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()

        # Calls
        calls_today = (
            db.table("call_logs").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_today)
            .execute()
        )
        calls_week = (
            db.table("call_logs").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_week)
            .execute()
        )
        calls_month = (
            db.table("call_logs").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_month)
            .execute()
        )

        # Inquiries
        inquiries_week = (
            db.table("patient_inquiries").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_week)
            .execute()
        )
        inquiries_month = (
            db.table("patient_inquiries").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_month)
            .execute()
        )

        # Prescriptions this month
        rx_month = (
            db.table("prescriptions").select("id", count="exact")
            .eq("location_id", location_id)
            .gte("created_at", start_of_month)
            .execute()
        )

        # WhatsApp this month — need status counts + cost
        wa_month = (
            db.table("whatsapp_logs")
            .select("status, estimated_cost")
            .eq("location_id", location_id)
            .eq("direction", "outbound")
            .gte("created_at", start_of_month)
            .execute()
        )
        wa_rows = wa_month.data or []
        wa_delivered = sum(1 for r in wa_rows if r["status"] in ("delivered", "read"))
        wa_terminal = sum(1 for r in wa_rows if r["status"] in ("delivered", "read", "sent", "failed"))
        wa_cost = sum(float(r.get("estimated_cost") or 0) for r in wa_rows)

        # Emails this month
        emails = (
            db.table("email_logs").select("status")
            .eq("location_id", location_id)
            .gte("created_at", start_of_month)
            .execute()
        )
        email_rows = emails.data or []
        emails_sent = sum(1 for r in email_rows if r.get("status") == "sent")
        emails_failed = sum(1 for r in email_rows if r.get("status") == "failed")

        return {
            "callsToday": calls_today.count or 0,
            "callsThisWeek": calls_week.count or 0,
            "callsThisMonth": calls_month.count or 0,
            "inquiriesThisWeek": inquiries_week.count or 0,
            "inquiriesThisMonth": inquiries_month.count or 0,
            "prescriptionsThisMonth": rx_month.count or 0,
            "whatsappDeliveryRate": round(wa_delivered / wa_terminal, 2) if wa_terminal > 0 else 0,
            "whatsappCostThisMonth": round(wa_cost, 2),
            "emailsSent": emails_sent,
            "emailsFailed": emails_failed,
        }

    # ------------------------------------------------------------------ #
    # 2. Calls
    # ------------------------------------------------------------------ #

    async def get_call_analytics(self, location_id: str, days: int = 30) -> dict:
        db = self._get_db()
        cutoff = self._cutoff(days)

        result = (
            db.table("call_logs")
            .select("created_at, status, duration")
            .eq("location_id", location_id)
            .gte("created_at", cutoff)
            .order("created_at", desc=False)
            .execute()
        )
        rows = result.data or []

        # By day
        day_counts = Counter(self._date_str(r["created_at"]) for r in rows)
        by_day = self._fill_date_series(day_counts, days)

        # By hour
        hour_counts = Counter(self._hour(r["created_at"]) for r in rows)
        by_hour = [{"hour": h, "count": hour_counts.get(h, 0)} for h in range(24)]

        # Status breakdown
        status_counts = Counter(r.get("status") or "unknown" for r in rows)

        return {
            "byDay": by_day,
            "byHour": by_hour,
            "statusBreakdown": dict(status_counts),
        }

    # ------------------------------------------------------------------ #
    # 3. Inquiries
    # ------------------------------------------------------------------ #

    async def get_inquiry_analytics(self, location_id: str, days: int = 30) -> dict:
        db = self._get_db()
        cutoff = self._cutoff(days)

        result = (
            db.table("patient_inquiries")
            .select("created_at, status, reason_for_visit, insurance_provider")
            .eq("location_id", location_id)
            .gte("created_at", cutoff)
            .order("created_at", desc=False)
            .execute()
        )
        rows = result.data or []

        # By day
        day_counts = Counter(self._date_str(r["created_at"]) for r in rows)
        by_day = self._fill_date_series(day_counts, days)

        # Top reasons
        reasons = Counter(
            r.get("reason_for_visit") or "Not specified"
            for r in rows if r.get("reason_for_visit")
        )
        top_reasons = [
            {"reason": k, "count": v}
            for k, v in reasons.most_common(10)
        ]

        # Insurance breakdown
        providers = Counter(
            r.get("insurance_provider") or "Not specified"
            for r in rows if r.get("insurance_provider")
        )
        insurance_breakdown = [
            {"provider": k, "count": v}
            for k, v in providers.most_common(10)
        ]

        # Conversion & status
        total = len(rows)
        status_counts = Counter(r.get("status") or "new" for r in rows)
        scheduled = status_counts.get("scheduled", 0)

        return {
            "byDay": by_day,
            "topReasons": top_reasons,
            "insuranceBreakdown": insurance_breakdown,
            "conversionRate": round(scheduled / total, 2) if total > 0 else 0,
            "statusBreakdown": dict(status_counts),
        }

    # ------------------------------------------------------------------ #
    # 4. Prescriptions
    # ------------------------------------------------------------------ #

    async def get_prescription_analytics(self, location_id: str, days: int = 30) -> dict:
        db = self._get_db()
        cutoff = self._cutoff(days)

        result = (
            db.table("prescriptions")
            .select("status, doctor_name, medications")
            .eq("location_id", location_id)
            .gte("created_at", cutoff)
            .execute()
        )
        rows = result.data or []

        # By status
        by_status = dict(Counter(r.get("status") or "draft" for r in rows))

        # By doctor
        doctors = Counter(r.get("doctor_name") or "Unknown" for r in rows)
        by_doctor = [{"doctor": k, "count": v} for k, v in doctors.most_common(10)]

        # Top medications — medications is JSONB array of objects with "name" key
        med_counter = Counter()
        for r in rows:
            meds = r.get("medications") or []
            if isinstance(meds, list):
                for m in meds:
                    name = m.get("name") or m.get("medication") if isinstance(m, dict) else str(m)
                    if name:
                        med_counter[name] += 1
        top_medications = [{"name": k, "count": v} for k, v in med_counter.most_common(10)]

        return {
            "byStatus": by_status,
            "byDoctor": by_doctor,
            "topMedications": top_medications,
        }

    # ------------------------------------------------------------------ #
    # 5. WhatsApp
    # ------------------------------------------------------------------ #

    async def get_whatsapp_analytics(self, location_id: str, days: int = 30) -> dict:
        db = self._get_db()
        cutoff = self._cutoff(days)

        result = (
            db.table("whatsapp_logs")
            .select("created_at, status, direction, estimated_cost")
            .eq("location_id", location_id)
            .gte("created_at", cutoff)
            .order("created_at", desc=False)
            .execute()
        )
        rows = result.data or []

        # By day with status split
        day_data = defaultdict(lambda: {"sent": 0, "delivered": 0, "failed": 0})
        cost_by_day = defaultdict(float)
        for r in rows:
            d = self._date_str(r["created_at"])
            st = r.get("status") or "queued"
            if st in ("sent", "queued"):
                day_data[d]["sent"] += 1
            elif st in ("delivered", "read"):
                day_data[d]["delivered"] += 1
            elif st == "failed":
                day_data[d]["failed"] += 1
            cost_by_day[d] += float(r.get("estimated_cost") or 0)

        # Fill date series
        today = datetime.now(timezone.utc).date()
        by_day = []
        cost_series = []
        for i in range(days - 1, -1, -1):
            d = (today - timedelta(days=i)).isoformat()
            dd = day_data.get(d, {"sent": 0, "delivered": 0, "failed": 0})
            by_day.append({"date": d, **dd})
            cost_series.append({"date": d, "cost": round(cost_by_day.get(d, 0), 2)})

        # Direction breakdown
        direction_counts = Counter(r.get("direction") or "outbound" for r in rows)

        # Status breakdown
        status_counts = Counter(r.get("status") or "queued" for r in rows)

        total_cost = round(sum(float(r.get("estimated_cost") or 0) for r in rows), 2)

        return {
            "byDay": by_day,
            "directionBreakdown": dict(direction_counts),
            "statusBreakdown": dict(status_counts),
            "costByDay": cost_series,
            "totalCost": total_cost,
        }


def get_analytics_service() -> AnalyticsService:
    global _instance
    if _instance is None:
        _instance = AnalyticsService()
    return _instance
