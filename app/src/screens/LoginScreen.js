import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../constants/theme';
import { getStrings } from '../constants/strings';
import { useApp } from '../context/AppContext';
import { API_BASE_URL } from '../services/api';
import { hapticError, hapticSuccess } from '../utils/haptics';

export default function LoginScreen() {
  const { login, language } = useApp();
  const s = getStrings(language);

  const [phone, setPhone] = useState('9876543210');
  const [pin, setPin] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await login(phone, pin);
      hapticSuccess();
    } catch (err) {
      hapticError();
      setError(err.message || 'Login failed. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.inner}
      >
        <View style={styles.protoPill}>
          <Ionicons name="flask-outline" size={14} color={COLORS.primary} />
          <Text style={styles.protoText}>{s.prototypeLabel}</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.logoMark}>
            <Ionicons name="footsteps" size={30} color={COLORS.white} />
          </View>
          <Text style={styles.title}>{s.appName}</Text>
          <Text style={styles.tagline}>{s.tagline}</Text>
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.cardHeading}>Sign in with Demo Account</Text>

          <Text style={styles.label}>Mobile Number (10 digits)</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="9876543210"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.label}>4-Digit PIN</Text>
          <TextInput
            style={styles.input}
            value={pin}
            onChangeText={setPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            placeholder="••••"
            placeholderTextColor={COLORS.textMuted}
          />

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.loginBtn, loading && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.loginBtnText}>Enter App</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.demoFillBtn}
            onPress={() => {
              setPhone('9876543210');
              setPin('1234');
              setError('');
            }}
          >
            <Text style={styles.demoFillText}>Fill Demo User (9876543210 / PIN 1234)</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.apiHint}>Backend: {API_BASE_URL}</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  inner: {
    flex: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
  },
  protoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    marginBottom: 18,
  },
  protoText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
  },
  tagline: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  loginBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADII.md,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  loginBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  demoFillBtn: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  demoFillText: {
    color: COLORS.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  apiHint: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 18,
  },
});
