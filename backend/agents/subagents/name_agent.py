import re

class NameAgent:
    def process(self, context: dict, text: str) -> dict:
        # State: identifying_name -> confirming_name -> identifying_email -> completed
        sub_state = context.get("name_agent_state", "identifying_name")
        
        if sub_state == "identifying_name":
            # Simple assumption: Input is the name
            name = text.strip()
            if len(name.split()) < 2:
                 return {
                     "response": "Could you please provide your full first and last name?",
                     "name_agent_state": "identifying_name"
                 }
            
            return {
                "response": f"I heard {name}. Is that correct?",
                "name_agent_state": "confirming_name",
                "updates": {"temp_name": name}
            }

        elif sub_state == "confirming_name":
            if "yes" in text.lower() or "correct" in text.lower():
                return {
                    "response": "Great. And what is your email address for our records?",
                    "name_agent_state": "identifying_email",
                    "updates": {"name": context.get("temp_name")}
                }
            else:
                return {
                    "response": "My apologies. Could you please spell out your full name?",
                    "name_agent_state": "identifying_name"
                }
        
        elif sub_state == "identifying_email":
            # Simple regex for email
            email_match = re.search(r'[\w\.-]+@[\w\.-]+', text)
            if email_match:
                email = email_match.group(0)
                return {
                    "response": f"Thank you. I've noted {email}. Let me check our records.",
                    "name_agent_state": "completed",
                    "updates": {"email": email},
                    "next_agent": "patient_check" # signal to orchestrator
                }
            else:
                 return {
                     "response": "I didn't quite catch that. Could you please say your email address again?",
                     "name_agent_state": "identifying_email"
                 }
        
        return {"response": "Error in name flow."}
