DENTAL_KEYWORDS = {
    "emergency": ["pain", "blood", "broken", "hurts", "swollen", "accident", "knocked out", "severe"],
    "checkup": ["checkup", "cleaning", "exam", "teeth clean"],
    "consultation": ["whitening", "braces", "invisalign", "cosmetic", "crown"],
    "general": ["appointment", "schedule", "book", "see a dentist"]
}

def detect_intent(text: str) -> str:
    text = text.lower()
    for intent, keywords in DENTAL_KEYWORDS.items():
        if any(keyword in text for keyword in keywords):
            return intent
    return "unknown"
