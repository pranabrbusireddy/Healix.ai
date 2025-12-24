# Firebase Integration Setup Guide

## 🔥 Firebase Configuration Complete

The MayaDental project has been successfully migrated from Supabase to Firebase with all Maya AI agent prompts and code from MayaDentalNew.

## 📋 Environment Variables Setup

### Frontend Environment Variables

Create a `.env` file in the `/frontend` directory with the following variables:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=AIzaSyCCLRnKDSxcri6IVT3hwlkpcuBfJ3pR_6E
VITE_FIREBASE_AUTH_DOMAIN=maya-ai-bdcdc.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=maya-ai-bdcdc
VITE_FIREBASE_STORAGE_BUCKET=maya-ai-bdcdc.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=159562152840
VITE_FIREBASE_APP_ID=1:159562152840:web:47d9c4859ccb169446583d
VITE_FIREBASE_MEASUREMENT_ID=G-GDSSB0ME6Y

# Gemini API Key (REQUIRED - Add your own key)
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

### Backend Environment Variables (Optional)

Create a `.env` file in the `/backend` directory with:

```env
# Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here
```

## 🚀 Installation & Running

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Configure Environment

Copy the Firebase credentials above into `frontend/.env` and add your Gemini API key.

### 3. Start Development Server

```bash
npm run dev
```

## ✅ What's Been Migrated

### Components Created:
- ✅ **VoiceAgent.jsx** - Voice-based Maya AI with full conversation flow
- ✅ **ChatBot.jsx** - Text-based Maya AI assistant
- ✅ **StaffPortal.jsx** - Staff authentication and patient data viewing
- ✅ **NavBar.jsx** - Navigation component

### Services Created:
- ✅ **firebaseConfig.js** - Firebase initialization
- ✅ **patientService.js** - Firestore patient data operations
- ✅ **audioUtils.js** - Audio processing utilities for voice agent

### Maya AI Prompts:
- ✅ Full conversation flow (Introduction → Location → Reason → Details)
- ✅ Spelling verification for names and email
- ✅ English-only language requirement
- ✅ Professional and empathetic tone
- ✅ Function calling for patient data storage

### Integration Status:
- ✅ Firebase Firestore for data storage
- ✅ Gemini 2.5 Flash for voice AI
- ✅ Gemini 3 Flash for chat AI
- ❌ Supabase disabled (marked with comments)

## 🎨 Features

### Voice Agent (Maya)
- Real-time voice conversation
- Audio visualization
- Automatic patient data collection
- Spelling verification for accuracy

### Chat Bot
- Text-based conversation
- Same Maya personality and flow
- Function calling for data storage

### Staff Portal
- Password-protected access (Password: `Jackfrost2408`)
- View all collected patient data
- Email report functionality
- Patient status tracking

## 📦 Dependencies Added

The following packages have been added to `package.json`:

```json
{
  "dependencies": {
    "firebase": "^12.7.0",
    "@google/genai": "^1.34.0",
    "lucide-react": "^0.562.0"
  }
}
```

## 🔒 Firebase Security

The Firebase credentials provided are from the original MayaDentalNew project. Ensure you:

1. Review Firebase security rules in your Firebase console
2. Set up proper authentication if needed
3. Configure Firestore rules for the `patients` collection

## 📝 Data Structure

Patient data stored in Firestore:

```javascript
{
  id: string,
  firstName: string,
  lastName: string,
  email: string,
  phoneNumber: string,
  location: string, // "Belle Mead Dental" or "Reddington Dental"
  insuranceProvider: string,
  reasonForCall: string,
  timestamp: string (ISO),
  status: 'new' | 'reviewed' | 'emailed'
}
```

## 🎯 Next Steps

1. Add your Gemini API key to the environment variables
2. Run `npm install` in the frontend directory
3. Start the development server with `npm run dev`
4. Test voice and chat functionality
5. Review collected data in the Staff Portal

## 🆘 Troubleshooting

### "API Key not found in environment"
- Ensure `.env` file exists in the frontend directory
- Verify `VITE_GEMINI_API_KEY` is set correctly
- Restart the development server after adding env variables

### Firebase Connection Issues
- Check Firebase console for project status
- Verify all Firebase config values are correct
- Ensure Firestore is enabled in your Firebase project

### Audio Issues in Voice Agent
- Grant microphone permissions in your browser
- Use HTTPS or localhost (required for microphone access)
- Check browser console for specific errors

## 📧 Support

For issues or questions, contact the development team or refer to:
- [Firebase Documentation](https://firebase.google.com/docs)
- [Gemini AI Documentation](https://ai.google.dev/docs)

