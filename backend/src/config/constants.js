export const CONFIG = {
  PORT: Number(process.env.PORT) || 4000,
  JWT_SECRET: process.env.JWT_SECRET || 'pehla-kadam-demo-secret-change-in-prod',
  JWT_EXPIRES_IN: '7d',

  // Reward & Unlock Rules (all money in integer paise; rates in basis points: 100 bps = 1%)
  REWARD_RATE_BPS: 200, // 2% reward on every successful payment
  REWARD_PER_PAYMENT_CAP_PAISE: 5000, // ₹50.00 max reward per payment
  REWARD_PER_USER_CAP_PAISE: 50000, // ₹500.00 max lifetime reward per user
  UNLOCK_PROFIT_BPS: 50, // +0.5% profit over invested principal required to unlock withdrawal

  // Limits
  MIN_PAYMENT_PAISE: 100, // ₹1.00
  MAX_PAYMENT_PAISE: 10000000, // ₹1,00,000.00
  MIN_INVESTMENT_PAISE: 100, // ₹1.00

  // Simulation settings
  PRICE_TICK_INTERVAL_MS: 10000, // ~10s simulated price updates
  DEMO_FAILURE_RATE: 0.05, // ~5% failure rate when demoFailureMode toggle is on
  PRICE_HISTORY_LIMIT: 30,

  // AI
  DEFAULT_GEMINI_MODEL: 'gemini-4-hydrogen',
  ASSISTANT_RATE_LIMIT_WINDOW_MS: 60 * 1000,
  ASSISTANT_RATE_LIMIT_MAX: 30,
};

export const INSTRUMENTS = [
  {
    id: 'gold-24k',
    name: 'Digital Gold (24K)',
    nameHi: 'डिजिटल सोना (24K)',
    nameMr: 'डिजिटल सोने (24K)',
    category: 'Gold',
    riskLevel: 'Low-Medium',
    unitLabel: 'gram',
    basePricePaise: 765000, // ₹7,650.00 per gram (simulated)
    driftBps: 24, // +0.24% average simulated drift per 10s tick for demo visibility
    volatilityBps: 14,
    description: 'Tracks simulated 24K gold price in tiny ₹1+ fractions. Great for learning steady habits.',
    descriptionHi: '₹1 से शुरू होने वाला सिम्युलेटेड 24K सोना। स्थिर बचत की आदत समझने के लिए उपयोगी।',
    descriptionMr: '₹1 पासून सुरू होणारे सिम्युलेटेड 24K सोने. स्थिर बचतीची सवय समजण्यासाठी उपयुक्त.',
  },
  {
    id: 'silver-999',
    name: 'Digital Silver (999)',
    nameHi: 'डिजिटल चांदी (999)',
    nameMr: 'डिजिटल चांदी (999)',
    category: 'Silver',
    riskLevel: 'Medium',
    unitLabel: '10g',
    basePricePaise: 94000, // ₹940.00 per 10g (simulated)
    driftBps: 26,
    volatilityBps: 22,
    description: 'Tracks simulated 999 purity silver. Moves a little faster up and down than gold.',
    descriptionHi: 'सिम्युलेटेड 999 शुद्ध चांदी। सोने की तुलना में कीमत थोड़ी ज़्यादा ऊपर-नीचे होती है।',
    descriptionMr: 'सिम्युलेटेड 999 शुद्ध चांदी. सोन्यापेक्षा किंमत थोडी जास्त वर-खाली होते.',
  },
  {
    id: 'nifty50-sip',
    name: 'Nifty 50 Index SIP',
    nameHi: 'निफ्टी 50 इंडेक्स SIP',
    nameMr: 'निफ्टी 50 इंडेक्स SIP',
    category: 'Index Fund',
    riskLevel: 'Medium',
    unitLabel: 'unit',
    basePricePaise: 24800, // ₹248.00 NAV (simulated)
    driftBps: 22,
    volatilityBps: 18,
    description: 'Simulated basket of top 50 Indian companies to practice SIP-style investing.',
    descriptionHi: 'भारत की शीर्ष 50 कंपनियों का सिम्युलेटेड बास्केट, SIP की समझ के लिए।',
    descriptionMr: 'भारतातील टॉप 50 कंपन्यांचा सिम्युलेटेड गट, SIP शिकण्यासाठी.',
  },
  {
    id: 'bharat-etf',
    name: 'Bharat Leaders ETF',
    nameHi: 'भारत लीडर्स ETF',
    nameMr: 'भारत लीडर्स ETF',
    category: 'ETF',
    riskLevel: 'Medium-High',
    unitLabel: 'share',
    basePricePaise: 18500, // ₹185.00 (simulated)
    driftBps: 28,
    volatilityBps: 26,
    description: 'Simulated exchange-traded basket of diversified stocks with moderate price swings.',
    descriptionHi: 'विविध शेयरों का सिम्युलेटेड ETF बास्केट, जिसमें कीमतें थोड़ी तेज़ी से बदलती हैं।',
    descriptionMr: 'विविध शेअर्सचा सिम्युलेटेड ETF बास्केट, ज्यात किंमती थोड्या वेगाने बदलतात.',
  },
];

export const LESSONS = [
  {
    id: 'lesson-sip',
    order: 1,
    durationSec: 45,
    title: 'What is a SIP?',
    titleHi: 'SIP क्या होता है?',
    titleMr: 'SIP म्हणजे काय?',
    summary: 'Invest a small fixed amount regularly so you never have to guess the "perfect" day.',
    summaryHi: 'हर महीने या हफ्ते छोटी तय रकम लगाएँ ताकि सही दिन चुनने की चिंता न रहे।',
    summaryMr: 'दर महिन्याला किंवा आठवड्याला छोटी ठराविक रक्कम गुंतवा, योग्य दिवसाची चिंता नको.',
    body: 'SIP stands for Systematic Investment Plan. Instead of putting in a big amount all at once, you put a small amount regularly—like ₹50 or ₹100. When prices dip, your money buys slightly more units; when prices rise, your earlier units grow. Over time, this smooths out ups and downs.',
    bodyHi: 'SIP यानी सिस्टमैटिक इन्वेस्टमेंट प्लान। एक साथ बड़ी रकम लगाने के बजाय आप नियमित रूप से छोटी रकम (जैसे ₹50 या ₹100) लगाती हैं। जब कीमत गिरती है तो ज़्यादा यूनिट मिलती हैं, और बढ़ने पर पुरानी यूनिट का मूल्य बढ़ता है।',
    bodyMr: 'SIP म्हणजे सिस्टमॅटिक इन्व्हेस्टमेंट प्लॅन. एकदम मोठी रक्कम गुंतवण्याऐवजी तुम्ही नियमितपणे छोटी रक्कम (उदा. ₹50 किंवा ₹100) गुंतवता. भाव कमी झाल्यावर जास्त युनिट्स मिळतात आणि वाढल्यावर जुन्या युनिट्सचे मूल्य वाढते.',
    keyTakeaway: 'Consistency matters more than timing the market.',
  },
  {
    id: 'lesson-risk',
    order: 2,
    durationSec: 45,
    title: 'Understanding Risk',
    titleHi: 'जोखिम (Risk) को समझें',
    titleMr: 'जोखीम (Risk) समजून घ्या',
    summary: 'Prices move up and down in the short run. Knowing your comfort level keeps you calm.',
    summaryHi: 'कम समय में कीमतें ऊपर-नीचे होती हैं। अपनी सहनशक्ति समझने से घबराहट नहीं होती।',
    summaryMr: 'अल्प काळात किंमती वर-खाली होतात. स्वतःची मर्यादा समजल्यास घाबरायला होत नाही.',
    body: 'Every market-linked option moves up and down. Gold usually changes slowly, while stocks or silver can swing more in a single day. That movement is called volatility or risk. Never put emergency household money into fluctuating assets—start only with small amounts you can keep invested patiently.',
    bodyHi: 'बाज़ार से जुड़े हर विकल्प में उतार-चढ़ाव होता है। सोना आम तौर पर धीरे बदलता है, जबकि शेयर या चांदी ज़्यादा हिल सकते हैं। घर के ज़रूरी खर्च का पैसा कभी इसमें न लगाएँ—सिर्फ उतनी ही छोटी रकम से सीखें जिसे आप धैर्य से रख सकें।',
    bodyMr: 'बाजारपेठेशी जोडलेला प्रत्येक पर्याय वर-खाली होतो. सोने साधारणपणे हळू बदलते, तर शेअर्स किंवा चांदी जास्त हलू शकतात. घराच्या तातडीच्या खर्चाचे पैसे कधीही यात टाकू नका—फक्त संयमाने ठेवता येईल अशा छोट्या रकमेने सुरुवात करा.',
    keyTakeaway: 'Keep household emergencies separate; match patience to risk.',
  },
  {
    id: 'lesson-small',
    order: 3,
    durationSec: 40,
    title: 'Why Start Small',
    titleHi: 'छोटी शुरुआत क्यों?',
    titleMr: 'लहान सुरुवात का करावी?',
    summary: 'Your first step builds confidence. Even ₹10 in locked rewards teaches real mechanics.',
    summaryHi: 'पहला छोटा कदम आत्मविश्वास देता है। ₹10 के लॉक रिवॉर्ड से भी आप असली तरीका सीख सकती हैं।',
    summaryMr: 'पहिले लहान पाऊल आत्मविश्वास देते. ₹10 च्या लॉक रिवॉर्डमधूनही तुम्ही प्रत्यक्ष पद्धत शिकू शकता.',
    body: 'Many women wait until they have thousands of rupees saved before learning how investing works. Starting with ₹10 or ₹50 lets you watch prices, understand profit %, and practice patience without fear. In Pehla Kadam, your payment rewards act as practice fuel—grow them +0.5% to unlock them into your wallet!',
    bodyHi: 'कई महिलाएँ सोचती हैं कि निवेश सीखने के लिए हज़ारों रुपये चाहिए। ₹10 या ₹50 से शुरू करने पर आप बिना डर के कीमतें, लाभ % और धैर्य का अभ्यास कर सकती हैं। पहला कदम में आपके रिवॉर्ड इसी अभ्यास की शुरुआत हैं—+0.5% बढ़ते ही वे वॉलेट में अनलॉक हो जाते हैं!',
    bodyMr: 'अनेक महिलांना वाटते की गुंतवणूक शिकण्यासाठी हजारो रुपये लागतात. ₹10 किंवा ₹50 पासून सुरुवात केल्याने तुम्ही भीतीशिवाय किंमती, नफा % आणि संयम यांचा सराव करू शकता. पहला कदममधील रिवॉर्ड्स हा तुमच्या सरावाचा पहिला टप्पा आहे—+0.5% वाढताच ते वॉलेटमध्ये अनलॉक होतात!',
    keyTakeaway: 'Confidence comes from your first small step, not a big sum.',
  },
];
