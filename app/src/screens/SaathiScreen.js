import React, { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { COLORS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import PrototypeBanner from '../components/PrototypeBanner';
import SaathiChatView from '../components/SaathiChatView';

export default function SaathiScreen() {
  const navigation = useNavigation();
  const { language, aiMode, setScreenContext } = useApp();

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Saathi', {});
    }, [setScreenContext])
  );

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
        onPressProfile={() => navigation.navigate('Profile')}
      />
      <SaathiChatView />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
