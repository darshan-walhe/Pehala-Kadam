import 'dotenv/config';
import { CONFIG } from './config/constants.js';
import { createApp } from './app.js';

const { app } = createApp();

app.listen(CONFIG.PORT, '0.0.0.0', () => {
  console.log(`Pehla Kadam backend running on http://0.0.0.0:${CONFIG.PORT}`);
  console.log(
    `Saathi AI mode: ${
      (process.env.GEMINI_API_KEY || '').trim()
        ? `Gemini (${process.env.GEMINI_MODEL || CONFIG.DEFAULT_GEMINI_MODEL})`
        : 'Offline rule-based fallback (set GEMINI_API_KEY in backend/.env to enable Gemini)'
    }`
  );
});
