import { CONFIG, INSTRUMENTS } from '../config/constants.js';
import { summarizePortfolio } from './investmentService.js';

const TERM_EXPLANATIONS = {
  sip: {
    en: 'SIP (Systematic Investment Plan) means investing a small fixed amount regularly, like ₹50 every week. It builds a steady habit without needing a big sum.',
    hi: 'SIP (सिस्टमैटिक इन्वेस्टमेंट प्लान) का मतलब है हर हफ्ते या महीने थोड़ी तय रकम लगाना। इससे बड़ी रकम के बिना अच्छी बचत की आदत बनती है।',
    mr: 'SIP म्हणजे दर आठवड्याला किंवा महिन्याला छोटी ठराविक रक्कम गुंतवणे. मोठ्या रकमेची गरज न लागता नियमित बचतीची सवय लागते.',
  },
  risk: {
    en: 'Risk means prices can go down as well as up in the short term. Only invest small amounts you do not need for daily household expenses.',
    hi: 'जोखिम (Risk) का मतलब है कम समय में कीमतें ऊपर-नीचे हो सकती हैं। घर के ज़रूरी खर्च का पैसा कभी न लगाएँ, सिर्फ छोटी रकम से सीखें।',
    mr: 'जोखीम म्हणजे अल्प काळात किंमती वर-खाली होऊ शकतात. घरखर्चाचे पैसे कधीही गुंतवू नका, फक्त लहान रकमेने सराव करा.',
  },
  gold: {
    en: 'Digital Gold in this app simulates 24K gold prices in small ₹1+ steps. Real-world gold can move up or down slowly over time.',
    hi: 'इस ऐप में डिजिटल सोना 24K सोने की कीमतों का सिम्युलेशन है, जहाँ ₹1 से शुरुआत की जा सकती है। असल बाज़ार में कीमतें धीरे बदलती हैं।',
    mr: 'या अ‍ॅपमधील डिजिटल सोने हे 24K सोन्याच्या किंमतीचे सिम्युलेशन आहे, जिथे ₹1 पासून सुरुवात करता येते.',
  },
  silver: {
    en: 'Digital Silver simulates 999 purity silver prices. Silver tends to move up and down a bit faster than gold.',
    hi: 'डिजिटल चांदी 999 शुद्ध चांदी का सिम्युलेशन है। चांदी की कीमतें सोने की तुलना में थोड़ा तेज़ बदलती हैं।',
    mr: 'डिजिटल चांदी हे 999 शुद्ध चांदीचे सिम्युलेशन आहे. सोन्यापेक्षा चांदीच्या किंमती थोड्या वेगाने बदलतात.',
  },
  etf: {
    en: 'An ETF (Exchange Traded Fund) is a basket of many company shares traded together, helping spread risk instead of relying on one company.',
    hi: 'ETF कई कंपनियों के शेयरों का एक मिला-जुला बास्केट होता है, जिससे एक ही कंपनी पर निर्भर रहने के बजाय जोखिम बँट जाता है।',
    mr: 'ETF म्हणजे अनेक कंपन्यांच्या शेअर्सचा एकत्र गट, ज्यामुळे एका कंपनीवर अवलंबून न राहता जोखीम विभागली जाते.',
  },
  reward: {
    en: 'Every simulated payment earns 2% into your Locked Rewards Vault. Invest that reward and grow it +0.5% to unlock and withdraw it to your wallet.',
    hi: 'हर सिम्युलेटेड पेमेंट पर 2% रिवॉर्ड आपके लॉक वॉल्ट में जाता है। इसे निवेश करें और +0.5% बढ़ते ही वॉलेट में निकालें।',
    mr: 'प्रत्येक सिम्युलेटेड पेमेंटवर 2% रिवॉर्ड लॉक व्हॉल्टमध्ये जमा होतो. तो गुंतवा आणि +0.5% वाढताच वॉलेटमध्ये काढा.',
  },
  upi: {
    en: 'UPI lets you send money instantly using a UPI ID or mobile number. In Pehla Kadam, all payments are simulated for safe practice.',
    hi: 'UPI से आप मोबाइल नंबर या UPI ID पर तुरंत पैसे भेज सकती हैं। पहला कदम में सभी पेमेंट केवल सीखने के लिए सिम्युलेटेड हैं।',
    mr: 'UPI द्वारे तुम्ही मोबाईल नंबर किंवा UPI ID वापरून लगेच पैसे पाठवू शकता. पहला कदममध्ये सर्व पेमेंट फक्त सरावासाठी सिम्युलेटेड आहेत.',
  },
  compounding: {
    en: 'Compounding happens when your small returns also start earning returns over time, helping steady small steps grow meaningfully.',
    hi: 'कंपाउंडिंग तब होता है जब आपके छोटे मुनाफे पर भी आगे मुनाफा मिलने लगता है, जिससे छोटे कदम समय के साथ बढ़ते हैं।',
    mr: 'चक्रवाढ (Compounding) म्हणजे तुमच्या छोट्या नफ्यावरही पुढे नफा मिळणे, ज्यामुळे लहान पावले कालांतराने मोठी होतात.',
  },
};

export function resolveTermExplanation(term, language = 'en') {
  const q = String(term || '').toLowerCase();
  let key = 'sip';
  if (q.includes('risk') || q.includes('जोखिम') || q.includes('जोखीम')) key = 'risk';
  else if (q.includes('gold') || q.includes('सोना') || q.includes('सोने')) key = 'gold';
  else if (q.includes('silver') || q.includes('चांदी')) key = 'silver';
  else if (q.includes('etf') || q.includes('index') || q.includes('nifty') || q.includes('stock')) key = 'etf';
  else if (q.includes('reward') || q.includes('lock') || q.includes('unlock') || q.includes('0.5') || q.includes('रिवॉर्ड')) key = 'reward';
  else if (q.includes('upi') || q.includes('pay')) key = 'upi';
  else if (q.includes('compound') || q.includes('small')) key = 'compounding';
  else if (q.includes('sip')) key = 'sip';

  const entry = TERM_EXPLANATIONS[key] || TERM_EXPLANATIONS.sip;
  return entry[language] || entry.en;
}

export function buildProactiveHint({ screen, user, portfolio, language = 'en' }) {
  const lockedRs = ((user?.lockedRewardsPaise || 0) / 100).toFixed(2);
  const withdrawableCount = (portfolio?.positions || []).filter((p) => p.eligibleToWithdraw).length;

  const hints = {
    en: {
      Home: user?.lockedRewardsPaise > 0
        ? `You have ₹${lockedRs} in your Locked Vault! Tap Invest to put it to work.`
        : 'Try a simulated payment to earn your first 2% locked reward.',
      Pay: 'Every successful payment adds 2% into your Locked Rewards Vault (simulated).',
      Invest: withdrawableCount > 0
        ? `Great news! ${withdrawableCount} position(s) reached +0.5% growth and can be withdrawn.`
        : 'Start small from ₹1+ using your locked rewards. +0.5% growth unlocks withdrawal!',
      Rewards: user?.lockedRewardsPaise > 0
        ? `You have ₹${lockedRs} locked. Invest it in any option and grow +0.5% to unlock it to your wallet.`
        : withdrawableCount > 0
          ? 'Your reward investment crossed +0.5%! Tap Withdraw to Wallet to claim it.'
          : 'Make a simulated payment to fill your Locked Rewards Vault.',
      Saathi: 'Ask me to explain SIP, check your rewards, or prepare a payment in your language.',
      Lessons: '3 quick lessons take under 3 minutes and help build confidence before investing.',
      Activity: 'Every payment, reward, lesson, and withdrawal is logged here.',
      Progress: 'Track your learning streak, rewards earned, and steps taken so far.',
      Profile: 'Switch language (EN/HI/MR), test demo failure mode, or reset demo data anytime.',
    },
    hi: {
      Home: user?.lockedRewardsPaise > 0
        ? `आपके लॉक वॉल्ट में ₹${lockedRs} हैं! इन्हें बढ़ाने के लिए Invest पर टैप करें।`
        : 'अपना पहला 2% लॉक रिवॉर्ड पाने के लिए एक सिम्युलेटेड पेमेंट करें।',
      Pay: 'हर सफल पेमेंट पर 2% राशि आपके लॉक रिवॉर्ड वॉल्ट में जुड़ती है (सिम्युलेटेड)।',
      Invest: withdrawableCount > 0
        ? `बढ़िया! ${withdrawableCount} निवेश +0.5% बढ़ गए हैं और वॉलेट में निकाले जा सकते हैं।`
        : 'लॉक रिवॉर्ड से ₹1+ की छोटी शुरुआत करें। +0.5% बढ़ते ही निकासी खुल जाएगी!',
      Rewards: user?.lockedRewardsPaise > 0
        ? `आपके पास ₹${lockedRs} लॉक हैं। इन्हें किसी विकल्प में निवेश करें और +0.5% बढ़ते ही वॉलेट में पाएँ।`
        : withdrawableCount > 0
          ? 'आपका रिवॉर्ड निवेश +0.5% पार कर गया है! वॉलेट में निकालने के लिए टैप करें।'
          : 'लॉक वॉल्ट भरने के लिए पहले एक सिम्युलेटेड पेमेंट करें।',
      Saathi: 'मुझसे SIP समझें, अपना रिवॉर्ड जानें, या हिंदी में पेमेंट तैयार करवाएँ।',
      Lessons: 'ये 3 छोटे पाठ 3 मिनट से भी कम में निवेश की बुनियाद समझाते हैं।',
      Activity: 'आपके सभी पेमेंट, रिवॉर्ड, निवेश और पाठ यहाँ दिखते हैं।',
      Progress: 'अपनी सीखने की स्ट्रीक और अब तक के कदम यहाँ देखें।',
      Profile: 'भाषा बदलें (EN/HI/MR) या डेमो डेटा रीसेट करें।',
    },
    mr: {
      Home: user?.lockedRewardsPaise > 0
        ? `तुमच्या लॉक व्हॉल्टमध्ये ₹${lockedRs} आहेत! ते वाढवण्यासाठी Invest वर टॅप करा.`
        : 'तुमचा पहिला 2% लॉक रिवॉर्ड मिळवण्यासाठी सिम्युलेटेड पेमेंट करा.',
      Pay: 'प्रत्येक यशस्वी पेमेंटवर 2% रक्कम तुमच्या लॉक व्हॉल्टमध्ये जमा होते (सिम्युलेटेड).',
      Invest: withdrawableCount > 0
        ? `छान! ${withdrawableCount} गुंतवणूक +0.5% वाढली आहे आणि वॉलेटमध्ये काढता येईल.`
        : 'लॉक रिवॉर्डमधून ₹1+ ने छोटी सुरुवात करा. +0.5% वाढल्यावर पैसे काढता येतील!',
      Rewards: user?.lockedRewardsPaise > 0
        ? `तुमच्याकडे ₹${lockedRs} लॉक आहेत. ते गुंतवा आणि +0.5% वाढताच वॉलेटमध्ये अनलॉक करा.`
        : withdrawableCount > 0
          ? 'तुमची गुंतवणूक +0.5% पेक्षा जास्त वाढली आहे! वॉलेटमध्ये काढण्यासाठी टॅप करा.'
          : 'लॉक व्हॉल्ट भरण्यासाठी सिम्युलेटेड पेमेंट करून पहा.',
      Saathi: 'मला SIP बद्दल विचारा, रिवॉर्ड तपासा, किंवा मराठीत पेमेंट तयार करून घ्या.',
      Lessons: 'हे 3 छोटे धडे 3 मिनिटांत गुंतवणुकीची सोपी माहिती देतात.',
      Activity: 'तुमचे सर्व पेमेंट, रिवॉर्ड्स आणि गुंतवणूक येथे दिसतात.',
      Progress: 'तुमची शिकण्याची प्रगती आणि अ‍ॅक्टिव्ह दिवस येथे पहा.',
      Profile: 'भाषा बदला (EN/HI/MR) किंवा डेमो डेटा रिसेट करा.',
    },
  };

  const langHints = hints[language] || hints.en;
  return langHints[screen] || langHints.Home;
}

function matchInstrument(text) {
  const t = text.toLowerCase();
  if (t.includes('gold') || t.includes('सोना') || t.includes('सोने')) return 'gold-24k';
  if (t.includes('silver') || t.includes('चांदी')) return 'silver-999';
  if (t.includes('nifty') || t.includes('index') || t.includes('sip') || t.includes('निफ्टी')) return 'nifty50-sip';
  if (t.includes('etf') || t.includes('bharat') || t.includes('stock') || t.includes('share')) return 'bharat-etf';
  return null;
}

export function runFallbackAssistant({ message, db, user, context = {}, language = 'en' }) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const actions = [];

  // 1. PIN/OTP safety check
  if (/\b(pin|otp|password|mpin)\b/i.test(lower) || text.includes('पिन') || text.includes('ओटीपी')) {
    const replyMap = {
      en: 'For your safety, I never ask for or look at your PIN or OTP. Please keep your 4-digit PIN private.',
      hi: 'आपकी सुरक्षा के लिए मैं कभी आपका PIN या OTP नहीं पूछती। कृपया अपना 4-अंकों का PIN हमेशा गुप्त रखें।',
      mr: 'तुमच्या सुरक्षिततेसाठी मी कधीही तुमचा PIN किंवा OTP विचारत नाही. कृपया तुमचा 4-अंकी PIN नेहमी गुप्त ठेवा.',
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 2. Off-topic check
  if (
    /\b(cricket|movie|recipe|weather|politics|election|code|python|javascript|celebrity|horoscope)\b/i.test(lower)
  ) {
    const replyMap = {
      en: 'I can only help with Pehla Kadam payments, locked rewards, and basic saving concepts. How can I help with your wallet or lessons?',
      hi: 'मैं केवल पहला कदम के पेमेंट, लॉक रिवॉर्ड और बचत की बुनियादी बातों में मदद कर सकती हूँ। क्या आप अपने वॉलेट या पाठ के बारे में पूछना चाहेंगी?',
      mr: 'मी फक्त पहला कदममधील पेमेंट, लॉक रिवॉर्ड्स आणि बचतीच्या मूलभूत गोष्टींसाठी मदत करू शकते. तुमच्या वॉलेटबद्दल काय जाणून घ्यायचे आहे?',
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 3. Investment advice refusal / clarify
  if (
    /\b(which (one|stock|fund) should i buy|best investment|recommend|guarantee|predict|double my money)\b/i.test(lower) ||
    text.includes('कौन सा खरीदूं') ||
    text.includes('गारंटी')
  ) {
    const replyMap = {
      en: 'I explain concepts rather than recommending specific assets or predicting returns. Digital Gold, Silver, Index SIP, and ETF are simulated here for you to practice safely.',
      hi: 'मैं किसी खास विकल्प की सलाह या मुनाफे की गारंटी नहीं देती, सिर्फ आसान भाषा में समझाती हूँ। आप यहाँ सुरक्षित अभ्यास के लिए किसी भी सिम्युलेटेड विकल्प को देख सकती हैं।',
      mr: 'मी कोणत्याही विशिष्ट गुंतवणुकीचा सल्ला किंवा परताव्याची हमी देत नाही, फक्त सोप्या भाषेत समजावते. येथे तुम्ही सुरक्षित सरावासाठी सिम्युलेटेड पर्याय पाहू शकता.',
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 4. Prepare investment intent ("invest 10 in gold", "gold me 10 lagao")
  if (/\b(invest|buy|put)\b/i.test(lower) || text.includes('निवेश') || text.includes('लगा') || text.includes('गुंतव')) {
    const amountMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
    const instId = matchInstrument(text) || 'gold-24k';
    const inst = INSTRUMENTS.find((i) => i.id === instId);
    const amountRs = amountMatch ? Number(amountMatch[1]) : Math.max(1, Math.floor((user.lockedRewardsPaise || 1000) / 100));

    actions.push({
      type: 'prepare_investment',
      instrument: instId,
      amount: amountRs,
    });

    const replyMap = {
      en: `I opened ${inst.name} pre-filled with ₹${amountRs} from your Locked Rewards. Review the simulated price and confirm with your PIN.`,
      hi: `मैंने आपके लिए ${inst.nameHi} में ₹${amountRs} भरकर स्क्रीन तैयार कर दी है। सिम्युलेटेड कीमत देखें और अपने PIN से कन्फर्म करें।`,
      mr: `मी तुमच्यासाठी ${inst.nameMr} मध्ये ₹${amountRs} भरून स्क्रीन तयार केली आहे. सिम्युलेटेड किंमत पाहून PIN ने कन्फर्म करा.`,
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 5. Prepare payment intent ("pay 500 to Priya", "Priya ko 500 bhejo")
  if (/\b(pay|send|transfer)\b/i.test(lower) || text.includes('पेमेंट') || text.includes('भेज') || text.includes('पाठव')) {
    const amountMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
    const amountRs = amountMatch ? Number(amountMatch[1]) : 500;
    const payees = db.payees.filter((p) => p.userId === user.id);
    const matchedPayee = payees.find((p) => lower.includes(p.name.split(' ')[0].toLowerCase()));
    const payeeLabel = matchedPayee ? matchedPayee.name : 'Priya Kirana Store';

    actions.push({
      type: 'prepare_payment',
      payee: matchedPayee ? matchedPayee.upiId : payeeLabel,
      payeeName: payeeLabel,
      amount: amountRs,
    });

    const replyMap = {
      en: `I prepared a simulated payment of ₹${amountRs} to ${payeeLabel}. Check the details and enter your PIN to send it.`,
      hi: `मैंने ${payeeLabel} को ₹${amountRs} का सिम्युलेटेड पेमेंट तैयार कर दिया है। विवरण जाँचें और भेजने के लिए अपना PIN डालें।`,
      mr: `मी ${payeeLabel} यांना ₹${amountRs} चे सिम्युलेटेड पेमेंट तयार केले आहे. तपशील तपासून पाठवण्यासाठी तुमचा PIN टाका.`,
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 6. Reward status / portfolio summary
  if (
    /\b(reward|vault|unlock|withdraw|status|balance|wallet)\b/i.test(lower) ||
    text.includes('रिवॉर्ड') ||
    text.includes('अनलॉक') ||
    text.includes('वॉलेट')
  ) {
    const portfolio = summarizePortfolio(db, user.id);
    const lockedRs = (user.lockedRewardsPaise / 100).toFixed(2);
    const walletRs = (user.walletBalancePaise / 100).toFixed(2);
    const readyCount = portfolio.positions.filter((p) => p.eligibleToWithdraw).length;

    const replyMap = {
      en: `Your simulated wallet has ₹${walletRs} and Locked Vault has ₹${lockedRs}. ${
        readyCount > 0
          ? `${readyCount} investment(s) crossed +0.5% and can be withdrawn now!`
          : 'Invest locked rewards and grow +0.5% to unlock them to your wallet.'
      }`,
      hi: `आपके सिम्युलेटेड वॉलेट में ₹${walletRs} और लॉक वॉल्ट में ₹${lockedRs} हैं। ${
        readyCount > 0
          ? `${readyCount} निवेश +0.5% से ज़्यादा बढ़ गए हैं—आप उन्हें निकाल सकती हैं!`
          : 'इन्हें वॉलेट में निकालने के लिए निवेश करें और +0.5% बढ़ने दें।'
      }`,
      mr: `तुमच्या सिम्युलेटेड वॉलेटमध्ये ₹${walletRs} आणि लॉक व्हॉल्टमध्ये ₹${lockedRs} आहेत. ${
        readyCount > 0
          ? `${readyCount} गुंतवणूक +0.5% पेक्षा जास्त वाढली आहे—तुम्ही ती काढू शकता!`
          : 'हे पैसे वॉलेटमध्ये काढण्यासाठी गुंतवणूक करून +0.5% वाढ होऊ द्या.'
      }`,
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 7. Portfolio summary
  if (/\b(portfolio|position|profit|loss|growth)\b/i.test(lower) || text.includes('पोर्टफोलियो') || text.includes('मुनाफा')) {
    const portfolio = summarizePortfolio(db, user.id);
    const valRs = (portfolio.activeCurrentValuePaise / 100).toFixed(2);
    const replyMap = {
      en:
        portfolio.activeCount > 0
          ? `You have ${portfolio.activeCount} active simulated position(s) worth ₹${valRs}. Each unlocks at +0.5% growth.`
          : 'You have no active investments yet. Earn 2% rewards on a payment, then invest from your Locked Vault!',
      hi:
        portfolio.activeCount > 0
          ? `आपके पास ₹${valRs} मूल्य के ${portfolio.activeCount} सक्रिय सिम्युलेटेड निवेश हैं। +0.5% बढ़ने पर हर निवेश अनलॉक होता है।`
          : 'अभी कोई सक्रिय निवेश नहीं है। पेमेंट से 2% लॉक रिवॉर्ड पाएँ, फिर निवेश शुरू करें!',
      mr:
        portfolio.activeCount > 0
          ? `तुमच्याकडे ₹${valRs} किमतीची ${portfolio.activeCount} सक्रिय सिम्युलेटेड गुंतवणूक आहे. +0.5% वाढताच ती अनलॉक होते.`
          : 'अद्याप सक्रिय गुंतवणूक नाही. पेमेंट करून 2% लॉक रिवॉर्ड मिळवा आणि गुंतवणूक सुरू करा!',
    };
    return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
  }

  // 8. Navigate
  if (/\b(open|go to|show|take me)\b/i.test(lower) || text.includes('खोल') || text.includes('दिखा')) {
    let target = null;
    if (lower.includes('reward') || lower.includes('vault') || text.includes('रिवॉर्ड')) target = 'Rewards';
    else if (lower.includes('invest') || text.includes('निवेश')) target = 'Invest';
    else if (lower.includes('lesson') || lower.includes('learn') || text.includes('पाठ') || text.includes('धड')) target = 'Lessons';
    else if (lower.includes('progress') || lower.includes('metric') || text.includes('प्रगती')) target = 'Progress';
    else if (lower.includes('activity') || lower.includes('history')) target = 'Activity';
    else if (lower.includes('pay') || text.includes('पेमेंट')) target = 'Pay';
    else if (lower.includes('home')) target = 'Home';

    if (target) {
      actions.push({ type: 'navigate', screen: target });
      const replyMap = {
        en: `Opening ${target} for you.`,
        hi: `मैं आपके लिए ${target} स्क्रीन खोल रही हूँ।`,
        mr: `मी तुमच्यासाठी ${target} स्क्रीन उघडत आहे.`,
      };
      return { reply: replyMap[language] || replyMap.en, actions, mode: 'offline' };
    }
  }

  // 9. Explain terms
  if (
    /\b(what is|explain|meaning|how does|sip|risk|gold|silver|etf|upi|compound)\b/i.test(lower) ||
    text.includes('क्या है') ||
    text.includes('समझा') ||
    text.includes('म्हणजे काय')
  ) {
    return {
      reply: resolveTermExplanation(text, language),
      actions,
      mode: 'offline',
    };
  }

  // 10. Default contextual help
  const portfolio = summarizePortfolio(db, user.id);
  const hint = buildProactiveHint({
    screen: context.currentScreen || 'Home',
    user,
    portfolio,
    language,
  });

  const fallbackIntro = {
    en: `${hint} You can ask me "What is SIP?", "Check my rewards", or "Pay 500 to Priya".`,
    hi: `${hint} आप मुझसे "SIP क्या है?", "मेरा रिवॉर्ड दिखाओ" या "प्रिया को 500 भेजो" पूछ सकती हैं।`,
    mr: `${hint} तुम्ही मला "SIP म्हणजे काय?", "माझे रिवॉर्ड दाखव" किंवा "प्रियाला 500 पाठव" असे विचारू शकता.`,
  };

  return {
    reply: fallbackIntro[language] || fallbackIntro.en,
    actions,
    mode: 'offline',
  };
}
