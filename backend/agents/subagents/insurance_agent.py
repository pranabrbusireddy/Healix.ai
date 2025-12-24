class InsuranceAgent:
    def process(self, context: dict, text: str) -> dict:
        # Simple extraction
        if "insurance" in text.lower():
             return {
                 "response": "Thank you. I have noted your insurance.",
                 "updates": {"insurance_provider": text} # Simplify
             }
        return {"response": "Which insurance provider do you have?"}
