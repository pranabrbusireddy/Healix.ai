#!/usr/bin/env python3
"""
Environment Configuration Checker
Validates all required environment variables are set for MayaDental backend
"""

import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load .env file
env_path = Path(__file__).parent.parent / '.env'
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
    print(f"✓ Loaded .env from {env_path}\n")
else:
    print(f"⚠️  No .env file found at {env_path}")
    print("   Create one from .env.example\n")

# Required environment variables
REQUIRED_VARS = {
    # Gemini API
    'GEMINI_API_KEY': {
        'description': 'Google Gemini API key for voice agent',
        'example': 'AIza...',
        'validation': lambda v: v.startswith('AIza') or v.startswith('...'),
    },

    # Firebase
    'GOOGLE_APPLICATION_CREDENTIALS': {
        'description': 'Path to Firebase service account JSON',
        'example': '/path/to/serviceAccountKey.json',
        'validation': lambda v: Path(v).exists() if v else False,
    },

    # Twilio
    'TWILIO_ACCOUNT_SID': {
        'description': 'Twilio Account SID',
        'example': 'ACxxxxxxxxxxxxxxxxxxxxx',
        'validation': lambda v: v.startswith('AC') and len(v) == 34,
    },
    'TWILIO_AUTH_TOKEN': {
        'description': 'Twilio Auth Token',
        'example': 'your_auth_token',
        'validation': lambda v: len(v) == 32,
    },
    'TWILIO_REDDINGTON_NUMBER': {
        'description': 'Twilio phone number for Reddington Dental',
        'example': '+15551234567',
        'validation': lambda v: v.startswith('+1') and len(v) >= 12,
    },
    'TWILIO_BELLE_MEAD_NUMBER': {
        'description': 'Twilio phone number for Belle Mead Dental',
        'example': '+15559876543',
        'validation': lambda v: v.startswith('+1') and len(v) >= 12,
    },

    # SendGrid
    'SENDGRID_API_KEY': {
        'description': 'SendGrid API key for email notifications',
        'example': 'SG.xxxxxxxxxxxxxxxxxxxxx',
        'validation': lambda v: v.startswith('SG.'),
    },
    'SENDGRID_FROM_EMAIL': {
        'description': 'Verified sender email for notifications',
        'example': 'noreply@yourdomain.com',
        'validation': lambda v: '@' in v,
    },
    'REDDINGTON_EMAIL': {
        'description': 'Email address for Reddington Dental notifications',
        'example': 'admin@reddingtondentalexample.com',
        'validation': lambda v: '@' in v,
    },
    'BELLE_MEAD_EMAIL': {
        'description': 'Email address for Belle Mead Dental notifications',
        'example': 'admin@bellemeaddentalexample.com',
        'validation': lambda v: '@' in v,
    },
}

# Optional environment variables
OPTIONAL_VARS = {
    'BCRYPT_SALT_ROUNDS': {
        'description': 'Bcrypt salt rounds for password hashing',
        'default': '12',
    },
    'SESSION_EXPIRY_HOURS': {
        'description': 'Session expiration time in hours',
        'default': '24',
    },
    'DEBUG': {
        'description': 'Enable debug mode',
        'default': 'false',
    },
    'PORT': {
        'description': 'Backend server port',
        'default': '8000',
    },
    'HOST': {
        'description': 'Backend server host',
        'default': '0.0.0.0',
    },
    'PUBLIC_URL': {
        'description': 'Public URL for production (for webhooks)',
        'default': 'http://localhost:8000',
    },
}


def check_required_vars():
    """Check all required environment variables"""
    print("=" * 70)
    print("REQUIRED ENVIRONMENT VARIABLES")
    print("=" * 70)

    all_present = True
    all_valid = True

    for var_name, var_info in REQUIRED_VARS.items():
        value = os.getenv(var_name)

        # Check if set
        if not value:
            print(f"\n❌ {var_name}")
            print(f"   Description: {var_info['description']}")
            print(f"   Example: {var_info['example']}")
            print(f"   Status: NOT SET")
            all_present = False
            continue

        # Check if valid
        is_valid = var_info['validation'](value)

        if is_valid:
            # Mask sensitive values
            if 'KEY' in var_name or 'TOKEN' in var_name:
                display_value = value[:10] + '...' + value[-4:] if len(value) > 14 else value[:4] + '...'
            else:
                display_value = value

            print(f"\n✓ {var_name}")
            print(f"   Value: {display_value}")
        else:
            print(f"\n⚠️  {var_name}")
            print(f"   Value: {value[:20]}...")
            print(f"   Status: SET BUT INVALID")
            print(f"   Expected: {var_info['example']}")
            all_valid = False

    return all_present and all_valid


def check_optional_vars():
    """Check optional environment variables"""
    print("\n\n" + "=" * 70)
    print("OPTIONAL ENVIRONMENT VARIABLES")
    print("=" * 70)

    for var_name, var_info in OPTIONAL_VARS.items():
        value = os.getenv(var_name)

        if value:
            print(f"\n✓ {var_name}")
            print(f"   Value: {value}")
        else:
            print(f"\nⓘ {var_name}")
            print(f"   Description: {var_info['description']}")
            print(f"   Default: {var_info['default']}")


def test_firebase_connection():
    """Test Firebase connection"""
    print("\n\n" + "=" * 70)
    print("FIREBASE CONNECTION TEST")
    print("=" * 70)

    try:
        import firebase_admin
        from firebase_admin import credentials, firestore

        cred_path = os.getenv('GOOGLE_APPLICATION_CREDENTIALS')
        if not cred_path:
            print("\n❌ Cannot test - GOOGLE_APPLICATION_CREDENTIALS not set")
            return False

        if not Path(cred_path).exists():
            print(f"\n❌ Service account file not found: {cred_path}")
            return False

        # Initialize Firebase (if not already initialized)
        if not firebase_admin._apps:
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)

        # Test Firestore connection
        db = firestore.client()

        # Try to list collections
        collections = list(db.collections())

        print(f"\n✓ Firebase connected successfully")
        print(f"   Project: {firebase_admin.get_app().project_id}")
        print(f"   Collections found: {len(collections)}")
        if collections:
            print(f"   Collections: {', '.join([c.id for c in collections[:5]])}")

        return True

    except Exception as e:
        print(f"\n❌ Firebase connection failed: {str(e)}")
        return False


def test_sendgrid_key():
    """Test SendGrid API key"""
    print("\n\n" + "=" * 70)
    print("SENDGRID API TEST")
    print("=" * 70)

    api_key = os.getenv('SENDGRID_API_KEY')
    if not api_key:
        print("\n⚠️  Cannot test - SENDGRID_API_KEY not set")
        return False

    try:
        import sendgrid
        sg = sendgrid.SendGridAPIClient(api_key=api_key)

        # Test by getting API key info (doesn't send email)
        response = sg.client.api_keys.get()

        if response.status_code == 200:
            print("\n✓ SendGrid API key valid")
            print(f"   Status: Connected")
            return True
        else:
            print(f"\n❌ SendGrid API key invalid")
            print(f"   Status code: {response.status_code}")
            return False

    except Exception as e:
        print(f"\n⚠️  SendGrid test failed: {str(e)}")
        print("   This might be normal if sendgrid package not installed")
        return False


def test_twilio_credentials():
    """Test Twilio credentials"""
    print("\n\n" + "=" * 70)
    print("TWILIO API TEST")
    print("=" * 70)

    account_sid = os.getenv('TWILIO_ACCOUNT_SID')
    auth_token = os.getenv('TWILIO_AUTH_TOKEN')

    if not account_sid or not auth_token:
        print("\n⚠️  Cannot test - Twilio credentials not set")
        return False

    try:
        from twilio.rest import Client
        client = Client(account_sid, auth_token)

        # Test by getting account info
        account = client.api.accounts(account_sid).fetch()

        print(f"\n✓ Twilio credentials valid")
        print(f"   Account: {account.friendly_name}")
        print(f"   Status: {account.status}")

        # Check phone numbers
        reddington_number = os.getenv('TWILIO_REDDINGTON_NUMBER')
        bellemead_number = os.getenv('TWILIO_BELLE_MEAD_NUMBER')

        if reddington_number:
            print(f"   Reddington number: {reddington_number}")
        if bellemead_number:
            print(f"   Belle Mead number: {bellemead_number}")

        return True

    except Exception as e:
        print(f"\n❌ Twilio test failed: {str(e)}")
        return False


def main():
    """Main function"""
    print("\n")
    print("╔" + "=" * 68 + "╗")
    print("║" + " " * 15 + "MAYADENTAL ENVIRONMENT CHECKER" + " " * 23 + "║")
    print("╚" + "=" * 68 + "╝")
    print()

    # Check required variables
    required_ok = check_required_vars()

    # Check optional variables
    check_optional_vars()

    # Run connection tests
    if required_ok:
        firebase_ok = test_firebase_connection()
        sendgrid_ok = test_sendgrid_key()
        twilio_ok = test_twilio_credentials()
    else:
        firebase_ok = False
        sendgrid_ok = False
        twilio_ok = False

    # Summary
    print("\n\n" + "=" * 70)
    print("SUMMARY")
    print("=" * 70)

    if required_ok:
        print("\n✓ All required environment variables are set and valid")
    else:
        print("\n❌ Some required environment variables are missing or invalid")
        print("   Review the output above and update your .env file")

    print("\nConnection Tests:")
    print(f"  Firebase: {'✓ Connected' if firebase_ok else '❌ Failed'}")
    print(f"  SendGrid: {'✓ Valid' if sendgrid_ok else '⚠️  Not tested'}")
    print(f"  Twilio: {'✓ Valid' if twilio_ok else '⚠️  Not tested'}")

    print("\n" + "=" * 70)

    if required_ok and firebase_ok:
        print("\n✅ Environment configuration is complete!")
        print("   You can now run: uvicorn main:app --reload")
        return 0
    else:
        print("\n⚠️  Please fix the issues above before deploying")
        print("   See DEPLOYMENT.md for setup instructions")
        return 1


if __name__ == '__main__':
    sys.exit(main())
