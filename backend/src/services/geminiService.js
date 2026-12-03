import { GoogleGenAI } from '@google/genai';
import { CONFIG, INSTRUMENTS } from '../config/constants.js';
import { summarizePortfolio } from './investmentService.js';
import { buildMetricsSummary } from './eventService.js';
import { resolveTermExplanation, runFallbackAssistant } from './fallbackAssistant.js';

const LANGUAGE_LABELS = {
  en: 'English',
  hi: 'Hindi (Devanagari script, simple everyday Hindi)',
  mr: 'Marathi (Devanagari script, simple everyday Marathi)',
};

const SAATHI_TOOLS = [
  {
    type: 'function',
    name: 'navigate',
    description: 'Navigate the user to a specific screen in the Pehla Kadam app.',
    parameters: {
      type: 'object',
      properties: {
        screen: {
          type: 'string',
          enum: ['Home', 'Pay', 'Invest', 'Rewards', 'Saathi', 'Lessons', 'Activity', 'Progress', 'Profile'],
          description: 'Destination screen name.',
        },
      },
      required: ['screen'],
    },
  },
  {
    type: 'function',
    name: 'explain_term',
    description: 'Look up a beginner-friendly financial explanation for a term like SIP, risk, gold, silver, ETF, locked reward, UPI, or compounding.',
    parameters: {
      type: 'object',
      properties: {
        term: {
          type: 'string',
          description: 'The financial term to explain.',
        },
      },
      required: ['term'],
    },
  },
  {
    type: 'function',
    name: 'get_portfolio_summary',
    description: 'Fetch the user’s current simulated investment positions, current value, and +0.5% unlock progress.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'get_reward_status',
    description: 'Fetch the user’s wallet balance, Locked Rewards Vault balance, total earned, caps, and withdrawable amounts.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'prepare_payment',
    description: 'Open the Pay screen pre-filled with a payee and amount in INR so the user can review and confirm with their PIN. Never executes money movement directly.',
    parameters: {
      type: 'object',
      properties: {
        payee: {
          type: 'string',
          description: 'Payee name, UPI ID, or 10-digit phone number.',
        },
        amount: {
          type: 'number',
          description: 'Amount in Indian Rupees (INR), e.g., 500.',
        },
      },
      required: ['payee', 'amount'],
    },
  },
  {
    type: 'function',
    name: 'prepare_investment',
    description: 'Open the Invest screen pre-filled with a simulated instrument and INR amount from Locked Rewards so the user can review and confirm with their PIN. Never executes a buy directly.',
    parameters: {
      type: 'object',
      properties: {
        instrument: {
          type: 'string',
          enum: ['gold-24k', 'silver-999', 'nifty50-sip', 'bharat-etf'],
          description: 'Simulated instrument ID.',
        },
        amount: {
          type: 'number',
          description: 'Amount in Indian Rupees (INR) to invest from locked rewards.',
        },
      },
      required: ['instrument', 'amount'],
    },
  },
];

function buildSystemInstruction({ user, db, context, language }) {
  const portfolio = summarizePortfolio(db, user.id);
  const metrics = buildMetricsSummary(db, user);
  const payees = db.payees
    .filter((p) => p.userId === user.id)
    .map((p) => `${p.name} (${p.upiId})`)
    .join(', ');

  const prices = INSTRUMENTS.map((inst) => {
    const cur = db.instruments[inst.id]?.currentPricePaise ?? inst.basePricePaise;
    return `${inst.id}: ${inst.name} @ ₹${(cur / 100).toFixed(2)}`;
  }).join('; ');

  return [
    'You are "Saathi", a warm, supportive AI financial learning companion inside Pehla Kadam, a SIMULATED savings and investing prototype for Indian women.',
    `Respond ONLY in ${LANGUAGE_LABELS[language] || LANGUAGE_LABELS.en}.`,
    'STRICT GUARDRAILS:',
    '1. Keep every answer short, clear, and plain (under 70 words). Use simple everyday words.',
    '2. EXPLAIN, DO NOT ADVISE. Never recommend which specific instrument to buy, never predict future returns, never promise profit.',
    '3. All money and investments in this app are SIMULATED for learning. Never claim real UPI or real returns.',
    '4. NEVER ask for, accept, or reveal PINs or OTPs.',
    '5. Politely refuse unrelated topics (politics, coding, celebrities, medical/legal advice) and steer back to Pehla Kadam saving concepts.',
    '6. You NEVER execute payments or investments. Use prepare_payment or prepare_investment to pre-fill the screen for the user to confirm with their PIN.',
    '',
    'CURRENT APP STATE:',
    `- User: ${user.name}`,
    `- Current Screen: ${context?.currentScreen || 'Home'}`,
    `- Screen Draft Data: ${JSON.stringify(context?.screenData || {})}`,
    `- Simulated Wallet Balance: ₹${(user.walletBalancePaise / 100).toFixed(2)}`,
    `- Locked Rewards Vault: ₹${(user.lockedRewardsPaise / 100).toFixed(2)}`,
    `- Active Positions: ${portfolio.activeCount}, Value: ₹${(portfolio.activeCurrentValuePaise / 100).toFixed(2)}, Eligible to withdraw (+0.5% met): ₹${(portfolio.withdrawablePositionsPaise / 100).toFixed(2)}`,
    `- Progress: ${metrics.paymentsMade} payments, ${metrics.lessonsDone}/${metrics.totalLessons} lessons done, ${metrics.daysActive} day(s) active`,
    `- Saved Demo Payees: ${payees}`,
    `- Simulated Instruments: ${prices}`,
    `- Unlock Rule: Rewards go to Locked Vault (2% per payment, capped). Invest locked rewards and grow +${(CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(1)}% to unlock withdrawal to wallet.`,
  ].join('\n');
}

function executeToolCall(name, args = {}, { db, user, language, actions }) {
  switch (name) {
    case 'navigate': {
      const allowed = ['Home', 'Pay', 'Invest', 'Rewards', 'Saathi', 'Lessons', 'Activity', 'Progress', 'Profile'];
      const screen = allowed.includes(args.screen) ? args.screen : 'Home';
      actions.push({ type: 'navigate', screen });
      return { ok: true, navigatedTo: screen };
    }
    case 'explain_term': {
      return {
        term: args.term || 'SIP',
        explanation: resolveTermExplanation(args.term, language),
      };
    }
    case 'get_portfolio_summary': {
      const summary = summarizePortfolio(db, user.id);
      return {
        activeCount: summary.activeCount,
        activePrincipalRupees: Number((summary.activePrincipalPaise / 100).toFixed(2)),
        activeCurrentValueRupees: Number((summary.activeCurrentValuePaise / 100).toFixed(2)),
        withdrawableRupees: Number((summary.withdrawablePositionsPaise / 100).toFixed(2)),
        positions: summary.positions.slice(0, 5).map((p) => ({
          instrumentId: p.instrumentId,
          instrumentName: p.instrumentName,
          principalRupees: Number((p.principalPaise / 100).toFixed(2)),
          currentValueRupees: Number((p.currentValuePaise / 100).toFixed(2)),
          profitPercent: p.profitPercent,
          eligibleToWithdraw: p.eligibleToWithdraw,
          status: p.statusLabel,
        })),
      };
    }
    case 'get_reward_status': {
      const summary = summarizePortfolio(db, user.id);
      return {
        walletBalanceRupees: Number((user.walletBalancePaise / 100).toFixed(2)),
        lockedRewardsRupees: Number((user.lockedRewardsPaise / 100).toFixed(2)),
        totalRewardsEarnedRupees: Number(((user.totalRewardsEarnedPaise || 0) / 100).toFixed(2)),
        withdrawableFromInvestmentsRupees: Number((summary.withdrawablePositionsPaise / 100).toFixed(2)),
        rewardRatePercent: CONFIG.REWARD_RATE_BPS / 100,
        perPaymentCapRupees: CONFIG.REWARD_PER_PAYMENT_CAP_PAISE / 100,
        perUserCapRupees: CONFIG.REWARD_PER_USER_CAP_PAISE / 100,
        unlockThresholdPercent: CONFIG.UNLOCK_PROFIT_BPS / 100,
      };
    }
    case 'prepare_payment': {
      const amount = Math.max(1, Math.round(Number(args.amount) || 100));
      const payeeQuery = String(args.payee || '').trim();
      const payees = db.payees.filter((p) => p.userId === user.id);
      const matched = payees.find(
        (p) =>
          p.name.toLowerCase().includes(payeeQuery.toLowerCase()) ||
          p.upiId.toLowerCase().includes(payeeQuery.toLowerCase()) ||
          p.phone === payeeQuery
      );
      actions.push({
        type: 'prepare_payment',
        payee: matched ? matched.upiId : payeeQuery || payees[0]?.upiId || '',
        payeeName: matched ? matched.name : payeeQuery || payees[0]?.name || 'Payee',
        amount,
      });
      return {
        prepared: true,
        requiresUserPinConfirmation: true,
        payee: matched ? matched.name : payeeQuery,
        amountRupees: amount,
      };
    }
    case 'prepare_investment': {
      const instIds = INSTRUMENTS.map((i) => i.id);
      const inst = instIds.includes(args.instrument) ? args.instrument : 'gold-24k';
      const maxLockedRs = Math.floor((user.lockedRewardsPaise || 0) / 100);
      const requested = Math.max(1, Math.round(Number(args.amount) || 10));
      actions.push({
        type: 'prepare_investment',
        instrument: inst,
        amount: requested,
      });
      return {
        prepared: true,
        requiresUserPinConfirmation: true,
        instrument: inst,
        amountRupees: requested,
        availableLockedRewardsRupees: maxLockedRs,
      };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

function extractTextFromInteraction(interaction) {
  if (interaction?.output_text && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = interaction?.steps || [];
  const texts = [];
  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part.type === 'text' && part.text) {
          texts.push(part.text);
        }
      }
    }
  }
  return texts.join('\n').trim();
}

function getCandidateModels() {
  const primary = (process.env.GEMINI_MODEL || CONFIG.DEFAULT_GEMINI_MODEL).trim();
  const fallbacks = [primary, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  return [...new Set(fallbacks.filter(Boolean))];
}

function isRetryableModelError(err) {
  const status = err?.statusCode || err?.status;
  const msg = String(err?.message || '');
  return status === 429 || status === 404 || msg.includes('429') || msg.includes('404');
}

async function runGeminiInteractionWithFallback(ai, paramsFactory) {
  const models = getCandidateModels();
  let lastError = null;
  for (const model of models) {
    try {
      const response = await ai.interactions.create({
        model,
        ...paramsFactory(model),
      });
      return { response, model };
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
      console.warn(`[Saathi] Model ${model} unavailable (${err.message}); trying next fallback...`);
    }
  }
  throw lastError;
}

export async function askSaathi({ message, history = [], context = {}, language = 'en', db, user }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    return runFallbackAssistant({ message, db, user, context, language });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = buildSystemInstruction({ user, db, context, language });

    const conversation = [];
    for (const item of history.slice(-6)) {
      if (item?.role === 'user' && item?.text) {
        conversation.push({
          type: 'user_input',
          content: [{ type: 'text', text: String(item.text).slice(0, 500) }],
        });
      } else if (item?.role === 'assistant' && item?.text) {
        conversation.push({
          type: 'model_output',
          content: [{ type: 'text', text: String(item.text).slice(0, 500) }],
        });
      }
    }

    conversation.push({
      type: 'user_input',
      content: [{ type: 'text', text: String(message).slice(0, 800) }],
    });

    const actions = [];
    let { response, model } = await runGeminiInteractionWithFallback(ai, () => ({
      input: conversation,
      system_instruction: systemInstruction,
      tools: SAATHI_TOOLS,
    }));

    // Handle up to 3 rounds of function calling
    for (let round = 0; round < 3; round += 1) {
      const steps = response?.steps || [];
      const functionCalls = steps.filter((s) => s.type === 'function_call');
      if (!functionCalls.length) break;

      conversation.push(...steps);

      for (const fc of functionCalls) {
        const result = executeToolCall(fc.name, fc.arguments || {}, { db, user, language, actions });
        conversation.push({
          type: 'function_result',
          name: fc.name,
          call_id: fc.id,
          result: JSON.stringify(result),
        });
      }

      response = await ai.interactions.create({
        model,
        input: conversation,
        system_instruction: systemInstruction,
        tools: SAATHI_TOOLS,
      });
    }

    const reply = extractTextFromInteraction(response);
    if (!reply) {
      return runFallbackAssistant({ message, db, user, context, language });
    }

    return {
      reply,
      actions,
      mode: 'gemini',
      model,
    };
  } catch (err) {
    console.warn('[Saathi] Gemini call failed, using offline fallback:', err.message);
    return runFallbackAssistant({ message, db, user, context, language });
  }
}

export async function transcribeAndAskSaathi({
  audioBuffer,
  mimeType = 'audio/m4a',
  history = [],
  context = {},
  language = 'en',
  db,
  user,
}) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    const offlineMessages = {
      en: 'Voice transcription needs a Gemini API key on the server (offline mode active). Please type your question below!',
      hi: 'वॉइस ट्रांसक्रिप्शन के लिए सर्वर पर Gemini API कुंजी चाहिए (ऑफ़लाइन मोड सक्रिय है)। कृपया अपना सवाल टाइप करें!',
      mr: 'व्हॉइस ट्रान्सक्रिप्शनसाठी सर्व्हरवर Gemini API की आवश्यक आहे (ऑफलाइन मोड सुरू आहे). कृपया तुमचा प्रश्न टाइप करा!',
    };
    return {
      transcript: '',
      reply: offlineMessages[language] || offlineMessages.en,
      actions: [],
      mode: 'offline',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const base64Audio = audioBuffer.toString('base64');

    const { response: transcriptionResponse } = await runGeminiInteractionWithFallback(ai, () => ({
      input: [
        {
          type: 'text',
          text: `Transcribe this short user voice message accurately in its original spoken language (English, Hindi, or Marathi; user prefers ${
            LANGUAGE_LABELS[language] || 'English'
          }). Output ONLY the transcribed words and nothing else. If silence or unclear, output "[unclear]".`,
        },
        {
          type: 'audio',
          data: base64Audio,
          mime_type: mimeType,
        },
      ],
    }));

    const transcript = extractTextFromInteraction(transcriptionResponse);
    if (!transcript || transcript === '[unclear]') {
      const unclearMsg = {
        en: "I couldn't hear that clearly. Please try speaking again or type your question.",
        hi: 'मुझे ठीक से सुनाई नहीं दिया। कृपया दोबारा बोलें या अपना सवाल लिखें।',
        mr: 'मला नीट ऐकू आले नाही. कृपया पुन्हा बोला किंवा तुमचा प्रश्न टाइप करा.',
      };
      return {
        transcript: '',
        reply: unclearMsg[language] || unclearMsg.en,
        actions: [],
        mode: 'gemini',
      };
    }

    const answer = await askSaathi({
      message: transcript,
      history,
      context,
      language,
      db,
      user,
    });

    return {
      transcript,
      ...answer,
    };
  } catch (err) {
    console.warn('[Saathi Voice] Gemini voice failed, falling back:', err.message);
    const offlineMsg = {
      en: 'Voice service is temporarily unavailable (offline mode). Please type your question and I can still help!',
      hi: 'वॉइस सेवा अभी उपलब्ध नहीं है (ऑफ़लाइन मोड)। कृपया अपना सवाल लिखें, मैं मदद कर सकती हूँ!',
      mr: 'व्हॉइस सेवा सध्या उपलब्ध नाही (ऑफलाइन मोड). कृपया तुमचा प्रश्न टाइप करा, मी नक्की मदत करेन!',
    };
    return {
      transcript: '',
      reply: offlineMsg[language] || offlineMsg.en,
      actions: [],
      mode: 'offline',
    };
  }
}
