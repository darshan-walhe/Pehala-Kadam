import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Resolves the backend API URL automatically from Expo's dev host (Constants.expoConfig.hostUri),
 * with optional EXPO_PUBLIC_API_URL override.
 */
export function resolveApiUrl() {
  const override = process.env.EXPO_PUBLIC_API_URL;
  console.log("host adddress "+ override);
  if (override && override.trim()) {
    return override.trim().replace(/\/+$/, '');
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    '';

  if (hostUri) {
    // hostUri looks like "192.168.1.10:8081" or "exp.host:..."
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:4000`;
    }
    if (host === 'localhost' || host === '127.0.0.1') {
      if (Platform.OS === 'android') {
        // Android emulator maps host loopback to 10.0.2.2
        return 'http://10.0.2.2:4000';
      }
      return 'http://localhost:4000';
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}
