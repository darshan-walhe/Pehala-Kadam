import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from './src/constants/theme';
import { getStrings } from './src/constants/strings';
import { AppProvider, useApp } from './src/context/AppContext';
// import FloatingSaathi from './src/components/FloatingSaathi';

import OnboardingScreen from './src/screens/OnboardingScreen';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import PayScreen from './src/screens/PayScreen';
import InvestScreen from './src/screens/InvestScreen';
import RewardsScreen from './src/screens/RewardsScreen';
import SaathiScreen from './src/screens/SaathiScreen';
import LessonsScreen from './src/screens/LessonsScreen';
import ActivityScreen from './src/screens/ActivityScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs() {
  const { language } = useApp();
  const s = getStrings(language);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = {
            Home: focused ? 'home' : 'home-outline',
            Pay: focused ? 'paper-plane' : 'paper-plane-outline',
            Invest: focused ? 'trending-up' : 'trending-up-outline',
            Rewards: focused ? 'lock-open' : 'lock-closed-outline',
            Saathi: focused ? 'sparkles' : 'sparkles-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: s.tabs.Home }} />
      <Tab.Screen name="Pay" component={PayScreen} options={{ title: s.tabs.Pay }} />
      <Tab.Screen name="Invest" component={InvestScreen} options={{ title: s.tabs.Invest }} />
      <Tab.Screen name="Rewards" component={RewardsScreen} options={{ title: s.tabs.Rewards }} />
      <Tab.Screen name="Saathi" component={SaathiScreen} options={{ title: s.tabs.Saathi }} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { booting, onboardingDone, token, navigationRef } = useApp();

  if (booting) {
    return (
      <View style={styles.bootWrap}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!onboardingDone) {
    return <OnboardingScreen />;
  }

  if (!token) {
    return <LoginScreen />;
  }

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Tabs" component={MainTabs} />
          <Stack.Screen name="Lessons" component={LessonsScreen} />
          <Stack.Screen name="Activity" component={ActivityScreen} />
          <Stack.Screen name="Progress" component={ProgressScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      {/* <FloatingSaathi /> */}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
