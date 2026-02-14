import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/useAuthStore';
import HomeScreen from '../screens/HomeScreen';
import BoardScreen from '../screens/BoardScreen';
import ChatScreen from '../screens/ChatScreen';
import ProfileScreen from '../screens/ProfileScreen';
import type { RootStackParamList, MainTabParamList } from '../types';
import Colors, { fontSize, fontWeight } from '../utils/colors';

// ── Navigators ───────────────────────────────────────────────────────

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// ── Tab Navigator ────────────────────────────────────────────────────

const TAB_ICONS: Record<keyof MainTabParamList, { focused: string; unfocused: string }> = {
  Home: { focused: 'home', unfocused: 'home-outline' },
  Board: { focused: 'grid', unfocused: 'grid-outline' },
  Chat: { focused: 'chatbubbles', unfocused: 'chatbubbles-outline' },
  Profile: { focused: 'person', unfocused: 'person-outline' },
};

function MainTabs() {
  const user = useAuthStore((s) => s.user);
  const theme = user?.preferences.theme === 'dark' ? 'dark' : 'light';
  const colors = Colors[theme];

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.tabBarBackground,
          borderTopColor: colors.divider,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 4,
          height: 85,
        },
        tabBarLabelStyle: {
          fontSize: fontSize.xs,
          fontWeight: fontWeight.medium,
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = TAB_ICONS[route.name];
          const iconName = focused ? icons.focused : icons.unfocused;
          return (
            <Ionicons
              name={iconName as keyof typeof Ionicons.glyphMap}
              size={22}
              color={color}
            />
          );
        },
      })}
      initialRouteName="Home"
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: 'Home' }}
      />
      <Tab.Screen
        name="Board"
        component={BoardScreen}
        options={{ tabBarLabel: 'Board' }}
        initialParams={{ projectId: '' }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarLabel: 'Chat',
          tabBarBadge: undefined, // Dynamically set via chat store
        }}
        initialParams={{ projectId: '' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

// ── Auth Stack (placeholder) ─────────────────────────────────────────

function AuthStack() {
  const colors = Colors.light;

  return (
    <View style={[styles.authPlaceholder, { backgroundColor: colors.background }]}>
      <Ionicons name="log-in-outline" size={48} color={colors.primary} />
    </View>
  );
}

// ── Loading Screen ───────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={Colors.palette.indigo500} />
    </View>
  );
}

// ── Root Navigator ───────────────────────────────────────────────────

const AppNavigator: React.FC = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const user = useAuthStore((s) => s.user);

  const theme = user?.preferences.theme === 'dark' ? 'dark' : 'light';
  const colors = Colors[theme];

  if (!isInitialized) {
    return <LoadingScreen />;
  }

  const linking = {
    prefixes: ['taskflow://', 'https://taskflow.dev'],
    config: {
      screens: {
        Main: {
          screens: {
            Home: 'home',
            Board: 'board/:projectId',
            Chat: 'chat/:projectId',
            Profile: 'profile',
          },
        },
        TaskDetail: 'task/:taskId',
        ProjectSettings: 'project/:projectId/settings',
      },
    },
  };

  return (
    <NavigationContainer
      linking={linking}
      theme={{
        dark: theme === 'dark',
        colors: {
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.textPrimary,
          border: colors.border,
          notification: colors.danger,
        },
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {isAuthenticated ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="TaskDetail"
              component={View} // Placeholder — would be TaskDetailScreen
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen
              name="ProjectSettings"
              component={View} // Placeholder — would be ProjectSettingsScreen
              options={{
                headerShown: true,
                headerTitle: 'Project Settings',
                headerTintColor: colors.textPrimary,
                headerStyle: { backgroundColor: colors.headerBackground },
              }}
            />
            <Stack.Screen
              name="MemberList"
              component={View} // Placeholder — would be MemberListScreen
              options={{
                headerShown: true,
                headerTitle: 'Members',
                headerTintColor: colors.textPrimary,
                headerStyle: { backgroundColor: colors.headerBackground },
              }}
            />
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
  },
  authPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AppNavigator;
