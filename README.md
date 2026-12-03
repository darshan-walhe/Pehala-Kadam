# Pehla Kadam (पहला कदम)

> **Prototype — simulated money.** Pehla Kadam is a mobile prototype helping Indian women take an AI-guided first step into saving and investing using simulated UPI-style payments, a Locked Rewards Vault, and simulated micro-investments. **No real UPI, real money, or real returns are involved.**

## Key Features
- **Simulated UPI Payments & Locked Rewards Vault**: Phone + 4-digit PIN demo login (`9876543210` / `1234`). Every successful payment earns **2%** (rounded, capped per payment and per user) into a **Locked Rewards Vault**.
- **+0.5% Unlock & Withdrawal Rule**: Rewards can never be withdrawn directly. Users invest locked rewards into simulated Digital Gold, Digital Silver, Nifty 50 Index SIP, or Bharat Leaders ETF (seeded random walk updating every ~10s). Once a position reaches at least **+0.5% growth**, **"Withdraw to wallet"** moves principal + profit to the wallet.
- **3 Short Pre-Investment Lessons**: Quick primers on SIP, Understanding Risk, and Why Start Small.
- **Saathi AI Guide (Gemini + Offline Fallback)**: State-aware chat and voice assistant in **English, Hindi, and Marathi**, using `@google/genai` function calling (`navigate`, `explain_term`, `get_portfolio_summary`, `get_reward_status`, `prepare_payment`, `prepare_investment`). Falls back cleanly to a built-in rule-based assistant (`Offline AI mode`) when `GEMINI_API_KEY` is unset or unreachable.
- **Activity Log & My Progress**: Real event-backed metrics (payments, rewards, lessons, invested amount, days active/streak, Saathi questions).

---

## Prerequisites
- **Node.js 20+** (`node -v`) and **npm**
- **Expo Go** app installed on your Android or iOS phone (for physical device testing)
- Ensure your project folder path has **no spaces**.

---

## Setup & Run (Windows PowerShell)

1. **Install dependencies and seed demo data:**
   ```powershell
   npm run setup
   ```
2. **Optional — Set your Gemini API key** in `backend\.env`:
   ```powershell
   notepad backend\.env
   ```
   Set `GEMINI_API_KEY=your_key_here` (and optionally `GEMINI_MODEL=gemini-4-hydrogen`). If left blank, Saathi runs in **Offline AI mode**.
3. **Start the backend server (Terminal 1):**
   ```powershell
   npm run server
   ```
   Verify in browser or PowerShell:
   ```powershell
   Invoke-RestMethod http://localhost:4000/health
   ```
4. **Start the Expo app (Terminal 2):**
   ```powershell
   npm run app
   ```

---

## Setup & Run (macOS / Linux)

1. **Install dependencies and seed demo data:**
   ```bash
   npm run setup
   ```
2. **Optional — Set your Gemini API key** in `backend/.env`:
   ```bash
   # Edit backend/.env and add GEMINI_API_KEY=...
   ```
3. **Start the backend server (Terminal 1):**
   ```bash
   npm run server
   ```
4. **Start the Expo app (Terminal 2):**
   ```bash
   npm run app
   ```

---

## Test on Your Phone with Expo Go

1. Connect your phone and computer to the **same Wi-Fi network**.
2. Start the backend (`npm run server`) and Expo (`npm run app`).
3. Scan the QR code shown in the terminal:
   - **Android**: Scan inside the **Expo Go** app.
   - **iOS**: Scan with the **Camera** app.
4. The app automatically detects your computer's LAN IP from `Constants.expoConfig.hostUri` and connects to port `4000`.
5. If your network blocks LAN discovery, set an explicit override in `app/.env`:
   ```env
   EXPO_PUBLIC_API_URL=http://<YOUR_COMPUTER_LAN_IP>:4000
   ```
   Then restart Expo with cache cleared: `npx --prefix app expo start -c`.

---

## Run Automated Tests

```bash
npm test
```

Runs backend unit and integration tests for reward calculations, per-payment and per-user caps, `+0.5%` unlock threshold, insufficient balance, simulated ~5% demo failure mode, idempotency keys, Saathi offline fallback, and demo reset.

---

## Build an Android APK with EAS (`preview` profile)

An `app/eas.json` configuration with a `preview` APK profile is already included.

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Point `app/.env` (or EAS environment variables) to your deployed backend URL:
   ```env
   EXPO_PUBLIC_API_URL=https://your-backend-host.example.com
   ```
3. Build the Android APK from `app/`:
   ```bash
   cd app
   eas build -p android --profile preview
   ```
4. Download and install the generated `.apk` from the Expo build link.

---

## Troubleshooting

- **App cannot reach backend on phone ("Network request failed")**:
  - Make sure `npm run server` is running and both phone and computer are on the same Wi-Fi.
  - **Windows Firewall**: Allow Node.js / TCP port `4000` on Private networks in Windows Defender Firewall.
  - **Corporate/Campus Wi-Fi with AP isolation**: Use a mobile hotspot or tunnel, and set `EXPO_PUBLIC_API_URL` in `app/.env`.
- **Android Emulator cannot reach `localhost:4000`**:
  - The app automatically maps `localhost` on Android to `10.0.2.2:4000`. Ensure the backend binds `0.0.0.0:4000` (default).
- **Saathi shows "Offline AI mode"**:
  - `GEMINI_API_KEY` is empty in `backend/.env`, invalid, or rate-limited. The built-in rule-based assistant continues working for navigation, term explanations, reward checks, and `prepare_payment`/`prepare_investment`.
- **Voice recording permission denied**:
  - Grant microphone permission in phone Settings for Expo Go, or type questions directly in the Saathi chat input.
- **Expo Metro cache or stale env variables**:
  - Restart Expo with `cd app && npx expo start -c`.
- **Resetting demo state**:
  - Tap **Profile** (top-right icon) -> **Reset Demo Data**, or run `npm --prefix backend run seed`.
