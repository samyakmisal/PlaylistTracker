# DSA Tracker — Setup & Vercel Deployment Guide

Your app already includes **all 144 videos (69.6 hours)** from the Apna College C++ DSA playlist with real titles, exact durations, and YouTube thumbnails in `src/data/playlist.json`. No YouTube API key is needed!

---

## 1. Run Locally Right Now (Works Immediately in Local Mode)

```powershell
npm install
npm run dev
```

Open the URL printed in your terminal (usually `http://localhost:5173`). Even before setting up Firebase, you can check off videos, write notes, filter, and track your streak locally.

---

## 2. Set Up Firebase (Free Tier) for Google + Email Login & Cloud Sync

1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Create a project** (e.g., `dsa-tracker`). Google Analytics is optional.
2. **Enable Sign-In Methods**
   - In the left menu, click **Build → Authentication → Get started**.
   - Under **Sign-in method**, enable:
     - **Email/Password** → toggle Enable → Save.
     - **Google** → toggle Enable → select your support email → Save.
3. **Create the Cloud Database (Firestore)**
   - In the left menu, click **Build → Firestore Database → Create database**.
   - Pick **Standard edition**, choose the region closest to you (e.g., `asia-south1`), and start in **Production mode** → Create.
4. **Apply Security Rules**
   - Open **Firestore Database → Rules**.
   - Copy the contents of `firestore.rules` from this project, paste it into the editor, and click **Publish**.
   - *(This guarantees every user can only read and write their own progress document.)*
5. **Get Your Web App Config**
   - Click the **gear icon → Project settings**.
   - Scroll to **Your apps** and click the web icon `</>`.
   - Register an app name (e.g., `dsa-tracker-web`) → click **Register app**.
   - Copy the values from `firebaseConfig`.
6. **Add Keys to `.env.local`**
   - Copy `.env.example` to `.env.local` in the project root:
     ```powershell
     Copy-Item .env.example .env.local
     ```
   - Fill in all 6 `VITE_FIREBASE_*` values from step 5.
   - Restart `npm run dev`. Google login, Email/Password sign-up/sign-in, password reset, and real-time Firestore sync are now live!
   - *Tip:* If you already checked off some videos in local mode before signing in, the app will ask if you want to **merge them into your cloud account**.

---

## 3. Refresh the Playlist When Apna College Adds New Videos

Whenever new lectures are uploaded to the playlist, run:

```powershell
npm run sync-playlist
```

This updates `src/data/playlist.json` automatically without needing a YouTube API key. (If you ever prefer the official YouTube Data API v3, set `$env:YT_API_KEY="YOUR_KEY"` first.) Then commit and push the updated JSON so Vercel redeploys.

---

## 4. Deploy to Vercel

1. **Push your project to GitHub**
   ```powershell
   git init
   git add .
   git commit -m "Initial DSA Tracker build"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
   *(Your `.env.local` is safely ignored by `.gitignore` and will not be committed.)*
2. **Import into Vercel**
   - Go to [vercel.com](https://vercel.com) → **Add New → Project** → import your GitHub repository.
   - Vercel automatically detects **Vite** (`npm run build`, output `dist`).
   - Before clicking Deploy, expand **Environment Variables** and add the exact same 6 variables from your `.env.local`:
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_STORAGE_BUCKET`
     - `VITE_FIREBASE_MESSAGING_SENDER_ID`
     - `VITE_FIREBASE_APP_ID`
   - Click **Deploy**.
3. **Authorize Your Live Domain for Google Login** *(important!)*
   - After deployment, copy your Vercel domain (e.g., `my-dsa-tracker.vercel.app` — **without** `https://`).
   - Go to **Firebase Console → Authentication → Settings → Authorized domains → Add domain**.
   - Paste your Vercel domain and click **Add**. (`localhost` is already allowed by default.)

That's it! Open your Vercel URL on desktop or phone, sign in with Google or Email, and your progress stays in sync everywhere.
