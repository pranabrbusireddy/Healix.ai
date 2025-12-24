# 🚀 Quick Start Guide - Maya Dental AI

## ⚡ Fast Setup (3 Steps)

### Step 1: Create Environment File

Create a file named `.env` in the `frontend` directory:

```bash
cd /Users/sunk/Documents/MayaDental/frontend
touch .env
```

Add this content to `frontend/.env`:

```env
VITE_FIREBASE_API_KEY=AIzaSyCCLRnKDSxcri6IVT3hwlkpcuBfJ3pR_6E
VITE_FIREBASE_AUTH_DOMAIN=maya-ai-bdcdc.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=maya-ai-bdcdc
VITE_FIREBASE_STORAGE_BUCKET=maya-ai-bdcdc.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=159562152840
VITE_FIREBASE_APP_ID=1:159562152840:web:47d9c4859ccb169446583d
VITE_FIREBASE_MEASUREMENT_ID=G-GDSSB0ME6Y
VITE_GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
```

⚠️ **IMPORTANT:** Replace `YOUR_GEMINI_API_KEY_HERE` with your actual Gemini API key!

### Step 2: Install Dependencies

```bash
cd /Users/sunk/Documents/MayaDental/frontend
npm install
```

### Step 3: Run the App

```bash
npm run dev
```

Then open http://localhost:5173 in your browser! 🎉

---

## 🎯 What You'll See

### Home Page
- Beautiful dark theme with animated dental-themed background
- Two main options:
  - **Meet Maya** (Voice Agent)
  - **Start Chat** (Text Chat)
- **Staff Portal** button in navigation

### Voice Agent (Meet Maya)
1. Click "Meet Maya"
2. Click "Start Conversation"
3. Allow microphone access
4. Talk to Maya naturally!
5. Maya will collect:
   - Location (Belle Mead or Reddington Dental)
   - Reason for call
   - First name (with spelling)
   - Last name (with spelling)
   - Email (with spelling)
   - Phone number
   - Insurance provider

### Chat Bot
1. Click "Start Chat"
2. Type your messages
3. Same conversation flow as voice agent
4. Data automatically saved to Firebase

### Staff Portal
1. Click "Staff Portal" in navigation
2. Enter password: `Jackfrost2408`
3. View all collected patient data
4. Click "Email Report" to send summary

---

## 🔑 Get Your Gemini API Key

1. Go to https://aistudio.google.com/app/apikey
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy the key and paste it in your `.env` file

---

## ✅ Testing Checklist

After setup, test these features:

- [ ] Voice Agent: Start conversation and complete intake
- [ ] Chat Bot: Send messages and complete intake
- [ ] Staff Portal: View saved patient data
- [ ] Firebase: Check Firestore console for saved data

---

## 🆘 Quick Troubleshooting

**"API Key not found"**
- Make sure `.env` file exists in `frontend` folder
- Restart dev server: Stop (Ctrl+C) and run `npm run dev` again

**Microphone not working**
- Allow microphone permission in browser
- Use Chrome or Edge (best compatibility)
- Must use localhost or HTTPS

**Firebase connection error**
- Check all env variables are correct
- Make sure no extra spaces in `.env` file
- Verify Firebase project is active

**npm install fails**
- Try: `sudo npm install`
- Or fix npm permissions

---

## 📱 Features Overview

### Maya AI Personality
- Warm and professional
- English only
- Asks for spelling verification
- Structured conversation flow
- Saves data automatically

### Dental Locations
- Belle Mead Dental
- Reddington Dental

### Data Collected
- Patient name
- Contact info (email, phone)
- Insurance provider
- Reason for visit
- Preferred location

### Staff Features
- Password-protected portal
- Real-time data view
- Email report generation
- Patient status tracking

---

## 📚 More Documentation

- `FIREBASE_SETUP.md` - Detailed Firebase configuration
- `MIGRATION_COMPLETE.md` - Full migration details
- See `frontend/src/components/` for component code

---

**Need help?** Check the browser console (F12) for error messages!

