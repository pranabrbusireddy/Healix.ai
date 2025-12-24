# SUPABASE INTEGRATION DISABLED - NOW USING FIREBASE
# from supabase import create_client, Client
# import os

# url: str = os.environ.get("SUPABASE_URL", "")
# key: str = os.environ.get("SUPABASE_KEY", "")

# Mock client if keys are missing
class MockSupabase:
    def table(self, name):
        return self
    def select(self, *args):
        return self
    def insert(self, *args):
        return self
    def execute(self):
        return {"data": [], "error": None}

def get_supabase_client():
    print("Warning: Supabase integration is disabled. Firebase is now being used in the frontend.")
    return MockSupabase()
    # if not url or not key:
    #     print("Warning: Supabase credentials not found. Using Mock.")
    #     return MockSupabase()
    # return create_client(url, key)
