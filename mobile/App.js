import React from 'react';
import { StyleSheet, View, ActivityIndicator, Platform, Dimensions, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useAppState } from './src/context/AppContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { AppTheme } from './src/theme';

const AppGate = () => {
  const { user, isReady } = useAppState();

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={AppTheme.colors.primary} />
      </View>
    );
  }

  return user == null ? <AuthScreen /> : <HomeScreen />;
};

export default function App() {
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width > 500;

  return (
    <AppProvider>
      <StatusBar style="light" />
      {isDesktopWeb ? (
        <View style={styles.desktopBackdrop}>
          <View style={styles.phoneFrame}>
            <View style={styles.phoneHeaderBar}>
              <View style={styles.speakerPill} />
            </View>
            <View style={styles.phoneScreen}>
              <AppGate />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.fullScreen}>
          <AppGate />
        </View>
      )}
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: AppTheme.colors.background,
  },
  desktopBackdrop: {
    flex: 1,
    backgroundColor: '#1A291E',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 430,
    height: '100%',
    maxHeight: 900,
    backgroundColor: '#111813',
    borderRadius: 36,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 28,
    elevation: 20,
    borderWidth: 2,
    borderColor: '#2D4434',
  },
  phoneHeaderBar: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerPill: {
    width: 60,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#354E3E',
  },
  phoneScreen: {
    flex: 1,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: AppTheme.colors.background,
  },
});
