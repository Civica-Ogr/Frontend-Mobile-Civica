import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Splash3DOverlay } from './app/components/Splash3DOverlay';
import { AuthProvider, useAuth } from './app/context/AuthContext';
import { AppNavigator } from './app/navigation/AppNavigator';

const CivicaAppShell: React.FC = () => {
  const { isBootstrapping } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <View style={styles.root}>
      <AppNavigator />
      {showSplash && (
        <Splash3DOverlay
          ready={!isBootstrapping}
          onFinish={handleSplashFinish}
        />
      )}
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <CivicaAppShell />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
