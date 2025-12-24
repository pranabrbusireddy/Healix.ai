from .subagents.name_agent import NameAgent
from .subagents.patient_agent import PatientAgent
from .subagents.scheduler_agent import SchedulerAgent
from .subagents.insurance_agent import InsuranceAgent
from ..services.gemini_service import GeminiService
import json

class Orchestrator:
    def __init__(self):
        self.context = {"state": "INITIAL", "transcript": []}
        self.patient_agent = PatientAgent()
        self.gemini = GeminiService()
        
    def process_input(self, text: str):
        self.context["transcript"].append({"role": "user", "content": text})
        
        # Hybrid Approach:
        # Use simple regex/agents for specific data extraction (Name/Insurance) if needed,
        # but let Gemini handle the conversation flow.
        
        # Check for side-effects (function calling simulation)
        system_injection = None
        
        # Example: If Gemini determines we need to check the patient DB, it could output a special tag.
        # For now, let's just do a naive check if we see a name-like pattern or if we are in a state.
        
        # Let's trust Gemini to ask for the name.
        # If the user provides a name (heuristic), check DB.
        # This is where 'Function Calling' would be ideal properly. 
        # For this POC, we will rely on the LLM's response or pre-processing.
        
        # Simple heuristic: If the user message is short and looks like a name, check DB? 
        # Or, we can have a specialized prompt to extract entities.
        
        response_text = self.gemini.generate_response(text, context={"system_injection": system_injection})
        
        # Post-processing: Check if Gemini is asking for something specific or if we can extract data.
        
        self.context["transcript"].append({"role": "assistant", "content": response_text})
        return {"response": response_text, "state": self.context["state"]}
