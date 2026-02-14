import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Switch,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/useAuthStore';
import { uploadFile } from '../services/firebase';
import Colors, { spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Types ────────────────────────────────────────────────────────────

interface SettingsRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  value?: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
  isDestructive?: boolean;
  colors: typeof Colors.light;
}

// ── Settings Row Component ───────────────────────────────────────────

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  iconColor,
  label,
  value,
  rightElement,
  onPress,
  isDestructive = false,
  colors,
}) => (
  <TouchableOpacity
    style={[styles.settingsRow, { borderBottomColor: colors.divider }]}
    onPress={onPress}
    disabled={!onPress && !rightElement}
    activeOpacity={onPress ? 0.6 : 1}
  >
    <View style={styles.settingsRowLeft}>
      <View
        style={[
          styles.settingsIcon,
          {
            backgroundColor: isDestructive
              ? colors.dangerLight
              : (iconColor ?? colors.primary) + '1A',
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isDestructive ? colors.danger : (iconColor ?? colors.primary)}
        />
      </View>
      <Text
        style={[
          styles.settingsLabel,
          { color: isDestructive ? colors.danger : colors.textPrimary },
        ]}
      >
        {label}
      </Text>
    </View>

    <View style={styles.settingsRowRight}>
      {value && (
        <Text style={[styles.settingsValue, { color: colors.textTertiary }]}>
          {value}
        </Text>
      )}
      {rightElement}
      {onPress && !rightElement && (
        <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
      )}
    </View>
  </TouchableOpacity>
);

// ── Profile Screen ───────────────────────────────────────────────────

const ProfileScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);

  const theme = user?.preferences.theme === 'dark' ? 'dark' : 'light';
  const colors = Colors[theme];

  const [isUploading, setIsUploading] = useState(false);

  // ── Handlers ─────────────────────────────────────────────────────

  const handleChangePhoto = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (result.canceled || !result.assets[0]) return;

    try {
      setIsUploading(true);
      const asset = result.assets[0];
      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const path = `avatars/${user?.uid}_${Date.now()}.jpg`;
      const { getURL } = uploadFile(path, blob);
      const photoURL = await getURL();

      await updateProfile({ photoURL });
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile photo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }, [user?.uid, updateProfile]);

  const handleToggleNotifications = useCallback(
    (enabled: boolean) => {
      updatePreferences({ notificationsEnabled: enabled });
    },
    [updatePreferences]
  );

  const handleToggleTheme = useCallback(() => {
    const currentTheme = user?.preferences.theme;
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    updatePreferences({ theme: nextTheme });
  }, [user?.preferences.theme, updatePreferences]);

  const handleLogout = useCallback(() => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  }, [logout]);

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      'Delete Account',
      'This action is permanent and cannot be undone. All your data will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: () => {
            // In production, this would call a Cloud Function to handle
            // cascading deletion of user data across all collections.
          },
        },
      ]
    );
  }, []);

  // ── Computed ─────────────────────────────────────────────────────

  const memberSince = useMemo(() => {
    if (!user?.createdAt) return '';
    const date = new Date(user.createdAt);
    return date.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [user?.createdAt]);

  // ── Render ───────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <TouchableOpacity
            onPress={handleChangePhoto}
            disabled={isUploading}
            style={styles.avatarContainer}
          >
            {user?.photoURL ? (
              <Image source={{ uri: user.photoURL }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarInitial}>
                  {user?.displayName?.charAt(0).toUpperCase() ?? '?'}
                </Text>
              </View>
            )}
            <View style={[styles.editBadge, { backgroundColor: colors.surface }]}>
              <Ionicons name="camera" size={14} color={colors.primary} />
            </View>
          </TouchableOpacity>

          <Text style={[styles.displayName, { color: colors.textPrimary }]}>
            {user?.displayName ?? 'User'}
          </Text>
          <Text style={[styles.email, { color: colors.textSecondary }]}>
            {user?.email}
          </Text>

          {user?.bio ? (
            <Text style={[styles.bio, { color: colors.textSecondary }]}>
              {user.bio}
            </Text>
          ) : null}

          <Text style={[styles.memberSince, { color: colors.textTertiary }]}>
            Member since {memberSince}
          </Text>
        </View>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Account
          </Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingsRow
              icon="person-outline"
              label="Edit Profile"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="mail-outline"
              label="Email"
              value={user?.email ?? ''}
              colors={colors}
            />
            <SettingsRow
              icon="lock-closed-outline"
              label="Change Password"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="shield-checkmark-outline"
              label="Two-Factor Auth"
              value="Off"
              onPress={() => {}}
              colors={colors}
            />
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Preferences
          </Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingsRow
              icon="notifications-outline"
              label="Push Notifications"
              colors={colors}
              rightElement={
                <Switch
                  value={user?.preferences.notificationsEnabled ?? true}
                  onValueChange={handleToggleNotifications}
                  trackColor={{
                    false: colors.borderLight,
                    true: colors.primary + '60',
                  }}
                  thumbColor={
                    user?.preferences.notificationsEnabled
                      ? colors.primary
                      : colors.textTertiary
                  }
                />
              }
            />
            <SettingsRow
              icon="moon-outline"
              label="Dark Mode"
              colors={colors}
              rightElement={
                <Switch
                  value={theme === 'dark'}
                  onValueChange={handleToggleTheme}
                  trackColor={{
                    false: colors.borderLight,
                    true: colors.primary + '60',
                  }}
                  thumbColor={
                    theme === 'dark' ? colors.primary : colors.textTertiary
                  }
                />
              }
            />
            <SettingsRow
              icon="mail-unread-outline"
              label="Email Digest"
              value={user?.preferences.emailDigest ?? 'weekly'}
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="language-outline"
              label="Language"
              value="English"
              onPress={() => {}}
              colors={colors}
            />
          </View>
        </View>

        {/* Integrations Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Integrations
          </Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingsRow
              icon="logo-slack"
              iconColor="#E01E5A"
              label="Slack"
              value="Connected"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="logo-github"
              iconColor={colors.textPrimary}
              label="GitHub"
              value="Not connected"
              onPress={() => {}}
              colors={colors}
            />
          </View>
        </View>

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Support
          </Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingsRow
              icon="help-circle-outline"
              label="Help Center"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="chatbubble-ellipses-outline"
              label="Send Feedback"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="document-text-outline"
              label="Privacy Policy"
              onPress={() => {}}
              colors={colors}
            />
            <SettingsRow
              icon="information-circle-outline"
              label="App Version"
              value="1.4.2 (42)"
              colors={colors}
            />
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingsRow
              icon="log-out-outline"
              label="Sign Out"
              onPress={handleLogout}
              isDestructive
              colors={colors}
            />
            <SettingsRow
              icon="trash-outline"
              label="Delete Account"
              onPress={handleDeleteAccount}
              isDestructive
              colors={colors}
            />
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 36,
    fontWeight: fontWeight.bold,
    color: '#FFFFFF',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  displayName: {
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.bold,
    marginBottom: 4,
  },
  email: {
    fontSize: fontSize.md,
    marginBottom: spacing.sm,
  },
  bio: {
    fontSize: fontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
  memberSince: {
    fontSize: fontSize.xs,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  sectionCard: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingsRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  settingsIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsLabel: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
  },
  settingsRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  settingsValue: {
    fontSize: fontSize.sm,
  },
  bottomSpacer: {
    height: spacing.xxxl,
  },
});

export default ProfileScreen;
