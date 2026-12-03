import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';

const STORAGE_KEYS = {
  TOKEN: 'pk_auth_token',
  ONBOARDED: 'pk_onboarding_done',
  LANGUAGE: 'pk_language',
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [onboardingDone, setOnboardingDoneState] = useState(false);
  const [language, setLanguageState] = useState('en');
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const [wallet, setWallet] = useState(null);
  const [payees, setPayees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [rewardsData, setRewardsData] = useState(null);
  const [instruments, setInstruments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [events, setEvents] = useState([]);
  const [metrics, setMetrics] = useState(null);

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [aiMode, setAiMode] = useState('unknown');
  const [currentScreen, setCurrentScreen] = useState('Home');
  const [screenData, setScreenData] = useState({});

  const [saathiOpen, setSaathiOpen] = useState(false);
  const [saathiMessages, setSaathiMessages] = useState([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'Namaste! I am Saathi, your learning guide. Ask me anything about payments, locked rewards, or investing basics!',
      mode: 'info',
    },
  ]);

  const [draftPayment, setDraftPayment] = useState(null);
  const [draftInvestment, setDraftInvestment] = useState(null);

  const navigationRef = useRef(null);

  const setScreenContext = useCallback((screen, data = {}) => {
    setCurrentScreen(screen);
    setScreenData(data);
  }, []);

  const refreshAll = useCallback(async ({ silent = false } = {}) => {
    if (!api.token) return;
    if (!silent) setLoadingData(true);
    setDataError('');
    try {
      const [
        meRes,
        walletRes,
        payeesRes,
        paymentsRes,
        rewardsRes,
        instRes,
        posRes,
        lessonsRes,
        eventsRes,
        metricsRes,
      ] = await Promise.all([
        api.request('/auth/me'),
        api.request('/wallet'),
        api.request('/payees'),
        api.request('/payments'),
        api.request('/rewards'),
        api.request('/investments/instruments'),
        api.request('/investments/positions'),
        api.request('/lessons'),
        api.request('/events'),
        api.request('/events/metrics'),
      ]);

      setUser(meRes.user);
      setWallet(walletRes);
      setPayees(payeesRes.payees || []);
      setPayments(paymentsRes.payments || []);
      setRewardsData(rewardsRes);
      setInstruments(instRes.instruments || []);
      setPositions(posRes.positions || []);
      setLessons(lessonsRes.lessons || []);
      setEvents(eventsRes.events || []);
      setMetrics(metricsRes.metrics || null);
      if (meRes.user?.language) {
        setLanguageState(meRes.user.language);
      }
    } catch (err) {
      setDataError(err.message || 'Could not reach backend server.');
      if (err.status === 401) {
        api.setToken(null);
        setToken(null);
        setUser(null);
        await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
      }
    } finally {
      if (!silent) setLoadingData(false);
    }
  }, []);

  const refreshPricesAndPositions = useCallback(async () => {
    if (!api.token) return;
    try {
      const [instRes, posRes, walletRes] = await Promise.all([
        api.request('/investments/instruments'),
        api.request('/investments/positions'),
        api.request('/wallet'),
      ]);
      setInstruments(instRes.instruments || []);
      setPositions(posRes.positions || []);
      setWallet(walletRes);
    } catch {
      // Silent background tick
    }
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const [savedToken, savedOnboarded, savedLang, healthRes] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.ONBOARDED),
          AsyncStorage.getItem(STORAGE_KEYS.LANGUAGE),
          api.request('/health').catch(() => null),
        ]);

        if (healthRes && healthRes.geminiConfigured === false) {
          setAiMode('offline');
        } else if (healthRes?.geminiConfigured) {
          setAiMode('gemini');
        }

        if (savedOnboarded === 'true') {
          setOnboardingDoneState(true);
        }
        if (savedLang && ['en', 'hi', 'mr'].includes(savedLang)) {
          setLanguageState(savedLang);
        }
        if (savedToken) {
          api.setToken(savedToken);
          setToken(savedToken);
          await refreshAll();
        }
      } finally {
        setBooting(false);
      }
    }
    bootstrap();
  }, [refreshAll]);

  // Poll simulated prices every ~10s while authenticated
  useEffect(() => {
    if (!token) return undefined;
    const id = setInterval(() => {
      refreshPricesAndPositions();
    }, 10000);
    return () => clearInterval(id);
  }, [token, refreshPricesAndPositions]);

  const completeOnboarding = useCallback(async (chosenLang) => {
    const lang = ['en', 'hi', 'mr'].includes(chosenLang) ? chosenLang : 'en';
    setLanguageState(lang);
    setOnboardingDoneState(true);
    await AsyncStorage.setItem(STORAGE_KEYS.LANGUAGE, lang);
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDED, 'true');
  }, []);

  const setLanguage = useCallback(
    async (lang) => {
      if (!['en', 'hi', 'mr'].includes(lang)) return;
      setLanguageState(lang);
      await AsyncStorage.setItem(STORAGE_KEYS.LANGUAGE, lang);
      if (api.token) {
        try {
          const res = await api.request('/auth/language', {
            method: 'PUT',
            body: { language: lang },
          });
          setUser(res.user);
        } catch {
          // Keep local preference even if offline
        }
      }
    },
    []
  );

  const login = useCallback(
    async (phone, pin) => {
      const res = await api.request('/auth/login', {
        method: 'POST',
        body: { phone, pin },
      });
      api.setToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, res.token);
      // Sync onboarding language to server if user picked hi/mr before login
      if (language && res.user?.language !== language) {
        await api
          .request('/auth/language', { method: 'PUT', body: { language } })
          .then((r) => setUser(r.user))
          .catch(() => {});
      }
      await refreshAll();
      return res.user;
    },
    [language, refreshAll]
  );

  const logout = useCallback(async () => {
    api.setToken(null);
    setToken(null);
    setUser(null);
    setWallet(null);
    setPositions([]);
    setPayments([]);
    setEvents([]);
    await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
  }, []);

  const resetDemo = useCallback(async () => {
    const res = await api.request('/demo/reset', { method: 'POST' });
    api.setToken(res.token);
    setToken(res.token);
    setUser(res.user);
    await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, res.token);
    setDraftPayment(null);
    setDraftInvestment(null);
    await refreshAll();
    return res;
  }, [refreshAll]);

  const toggleDemoFailure = useCallback(async (enabled) => {
    const res = await api.request('/demo/settings', {
      method: 'PUT',
      body: { demoFailureMode: Boolean(enabled) },
    });
    setUser(res.user);
    return res.user;
  }, []);

  const applySaathiActions = useCallback((actions = []) => {
    if (!Array.isArray(actions) || !actions.length) return;
    const nav = navigationRef.current;

    for (const action of actions) {
      if (action.type === 'navigate' && action.screen) {
        setSaathiOpen(false);
        if (nav) {
          if (['Home', 'Pay', 'Invest', 'Rewards', 'Saathi'].includes(action.screen)) {
            nav.navigate('Tabs', { screen: action.screen });
          } else {
            nav.navigate(action.screen);
          }
        }
      } else if (action.type === 'prepare_payment') {
        setDraftPayment({
          payee: action.payee || '',
          payeeName: action.payeeName || action.payee || '',
          amount: String(action.amount || ''),
          nonce: Date.now(),
        });
        setSaathiOpen(false);
        if (nav) {
          nav.navigate('Tabs', { screen: 'Pay' });
        }
      } else if (action.type === 'prepare_investment') {
        setDraftInvestment({
          instrument: action.instrument || 'gold-24k',
          amount: String(action.amount || ''),
          nonce: Date.now(),
        });
        setSaathiOpen(false);
        if (nav) {
          nav.navigate('Tabs', { screen: 'Invest' });
        }
      }
    }
  }, []);

  const value = {
    booting,
    onboardingDone,
    completeOnboarding,
    language,
    setLanguage,
    token,
    user,
    wallet,
    payees,
    payments,
    rewardsData,
    instruments,
    positions,
    lessons,
    events,
    metrics,
    loadingData,
    dataError,
    aiMode,
    setAiMode,
    currentScreen,
    screenData,
    setScreenContext,
    refreshAll,
    refreshPricesAndPositions,
    login,
    logout,
    resetDemo,
    toggleDemoFailure,
    saathiOpen,
    setSaathiOpen,
    saathiMessages,
    setSaathiMessages,
    draftPayment,
    setDraftPayment,
    draftInvestment,
    setDraftInvestment,
    applySaathiActions,
    navigationRef,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
