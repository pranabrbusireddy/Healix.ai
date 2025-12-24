from ...services.supabase_client import get_supabase_client

class PatientAgent:
    def __init__(self):
        self.supabase = get_supabase_client()

    def check_existing(self, name: str) -> dict:
        # Check Supabase
        # Mock logic for now if no DB connection
        try:
            # This is where we would query
            # response = self.supabase.table("patients").select("*").eq("name", name).execute()
            # if response.data: return ...
            return {"exists": False, "details": None}
        except Exception as e:
            return {"exists": False, "error": str(e)}

    def create_patient(self, patient_data: dict):
        # Insert into Supabase
        pass
