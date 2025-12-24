class SchedulerAgent:
    def process(self, context: dict) -> dict:
        return {
            "response": "I can help you schedule an appointment. Please visit our calendar here: [Calendly Link]",
            "action": "send_link"
        }
