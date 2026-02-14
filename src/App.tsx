import React, { useEffect, useCallback } from 'react';
import { LogBox, StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import AppNavigator from './navigation/AppNavigator';
import { useAuthStore } from './store/useAuthStore';
import {
  registerNotificationCategories,
  onNotificationResponse,
} from './services/notifications';

// ── Configuration ────────────────────────────────────────────────────

// Keep splash screen visible while we load auth state
SplashScreen.preventAutoHideAsync();

// Suppress known third-party warnings in dev
LogBox.ignoreLogs([
  'AsyncStorage has been extracted',
  'Setting a timer for a long period',
  'Non-serializable values were found in the navigation state',
]);

// ── App Component ────────────────────────────────────────────────────

const App: React.FC = () => {
  const initialize = useAuthStore((s) => s.initialize);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  // ── Auth Initialization ──────────────────────────────────────────

  useEffect(() => {
    const unsubscribe = initialize();

    return () => {
      unsubscribe();
    };
  }, [initialize]);

  // ── Splash Screen ────────────────────────────────────────────────

  const onLayoutReady = useCallback(async () => {
    if (isInitialized) {
      await SplashScreen.hideAsync();
    }
  }, [isInitialized]);

  useEffect(() => {
    onLayoutReady();
  }, [onLayoutReady]);

  // ── Push Notification Categories ─────────────────────────────────

  useEffect(() => {
    registerNotificationCategories();
  }, []);

  // ── Deep Link Handling from Notification Taps ────────────────────

  useEffect(() => {
    const subscription = onNotificationResponse((response) => {
      const data = response.notification.request.content.data;
      const actionId = response.actionIdentifier;

      if (!data) return;

      // Handle interactive notification actions
      switch (actionId) {
        case 'VIEW_TASK':
          // Navigation is handled via deep links configured in AppNavigator
          console.log('[App] Navigate to task:', data.taskId);
          break;

        case 'MARK_DONE':
          // In production, this would update the task status directly
          console.log('[App] Mark task as done:', data.taskId);
          break;

        case 'REPLY': {
          const replyText = response.userText;
          if (replyText && data.projectId) {
            // Send the reply as a chat message
            const { useChatStore } = require('./store/useChatStore');
            useChatStore.getState().setActiveProject(data.projectId as string);
            useChatStore.getState().sendMessage(replyText);
          }
          break;
        }

        default:
          // Default tap — let the deep link system handle navigation
          break;
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // ── Render ───────────────────────────────────────────────────────

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar
          barStyle="light-content"
          backgroundColor="#0F172A"
          translucent={false}
        />
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default App;
