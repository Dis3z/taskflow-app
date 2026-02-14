import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, RouteProp } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import ChatBubble from '../components/ChatBubble';
import { useChatStore } from '../store/useChatStore';
import { useAuthStore } from '../store/useAuthStore';
import { useRealtimeDoc } from '../hooks/useRealtime';
import { uploadFile } from '../services/firebase';
import type { Message, Project, MainTabParamList } from '../types';
import Colors, { spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Types ────────────────────────────────────────────────────────────

type ChatRouteProp = RouteProp<MainTabParamList, 'Chat'>;

// ── Typing Indicator Component ───────────────────────────────────────

const TypingIndicator: React.FC<{
  users: { displayName: string }[];
  colors: typeof Colors.light;
}> = ({ users, colors }) => {
  if (users.length === 0) return null;

  let text: string;
  if (users.length === 1) {
    text = `${users[0].displayName} is typing...`;
  } else if (users.length === 2) {
    text = `${users[0].displayName} and ${users[1].displayName} are typing...`;
  } else {
    text = `${users[0].displayName} and ${users.length - 1} others are typing...`;
  }

  return (
    <View style={styles.typingContainer}>
      <View style={styles.typingDots}>
        <View style={[styles.typingDot, { backgroundColor: colors.textTertiary }]} />
        <View style={[styles.typingDot, styles.typingDotMiddle, { backgroundColor: colors.textTertiary }]} />
        <View style={[styles.typingDot, styles.typingDotLast, { backgroundColor: colors.textTertiary }]} />
      </View>
      <Text style={[styles.typingText, { color: colors.textTertiary }]}>{text}</Text>
    </View>
  );
};

// ── Chat Screen ──────────────────────────────────────────────────────

const ChatScreen: React.FC = () => {
  const route = useRoute<ChatRouteProp>();
  const { projectId } = route.params;

  const user = useAuthStore((s) => s.user);
  const theme = user?.preferences.theme === 'dark' ? 'dark' : 'light';
  const colors = Colors[theme];

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Chat store
  const messages = useChatStore((s) => s.messages);
  const typingUsers = useChatStore((s) => s.typingUsers);
  const isLoading = useChatStore((s) => s.isLoading);
  const isLoadingMore = useChatStore((s) => s.isLoadingMore);
  const hasMore = useChatStore((s) => s.hasMore);
  const fetchMessages = useChatStore((s) => s.fetchMessages);
  const loadMoreMessages = useChatStore((s) => s.loadMoreMessages);
  const subscribeToMessages = useChatStore((s) => s.subscribeToMessages);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const sendTypingIndicator = useChatStore((s) => s.sendTypingIndicator);
  const setupWSListeners = useChatStore((s) => s.setupWSListeners);
  const setActiveProject = useChatStore((s) => s.setActiveProject);

  // Project name
  const { data: project } = useRealtimeDoc<Project>({
    documentPath: `projects/${projectId}`,
    enabled: !!projectId,
  });

  // ── Initialize ───────────────────────────────────────────────────

  useEffect(() => {
    setActiveProject(projectId);
    fetchMessages(projectId);

    const unsubFirestore = subscribeToMessages(projectId);
    const unsubWS = setupWSListeners();

    return () => {
      unsubFirestore();
      unsubWS();
    };
  }, [projectId]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  // ── Handlers ─────────────────────────────────────────────────────

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isSending) return;

    setIsSending(true);
    setInputText('');
    Keyboard.dismiss();

    try {
      await sendMessage(text);
    } catch (error) {
      console.error('[ChatScreen] Failed to send message:', error);
      setInputText(text); // Restore text on failure
    } finally {
      setIsSending(false);
    }
  }, [inputText, isSending, sendMessage]);

  const handleTextChange = useCallback(
    (text: string) => {
      setInputText(text);

      // Send typing indicator with debounce
      sendTypingIndicator(true);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        sendTypingIndicator(false);
      }, 2000);
    },
    [sendTypingIndicator]
  );

  const handleImagePick = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];

    try {
      setIsSending(true);

      // Upload to Firebase Storage
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const fileName = `chat/${projectId}/${Date.now()}_${asset.fileName ?? 'image.jpg'}`;

      const { getURL } = uploadFile(fileName, blob);
      const downloadURL = await getURL();

      await sendMessage('', 'image' as any, downloadURL);
    } catch (error) {
      console.error('[ChatScreen] Failed to send image:', error);
    } finally {
      setIsSending(false);
    }
  }, [projectId, sendMessage]);

  const handleLoadMore = useCallback(() => {
    if (hasMore && !isLoadingMore) {
      loadMoreMessages();
    }
  }, [hasMore, isLoadingMore, loadMoreMessages]);

  const handleMessageLongPress = useCallback((message: Message) => {
    // In a full implementation, this would show a context menu
    // with options like copy, reply, delete, etc.
  }, []);

  // ── Message Grouping Logic ───────────────────────────────────────

  const shouldShowAvatar = useCallback(
    (message: Message, index: number) => {
      if (index === 0) return true;
      const prev = messages[index - 1];
      return (
        prev.senderId !== message.senderId ||
        message.createdAt - prev.createdAt > 5 * 60 * 1000 // 5 min gap
      );
    },
    [messages]
  );

  const shouldShowTimestamp = useCallback(
    (message: Message, index: number) => {
      if (index === messages.length - 1) return false;
      const next = messages[index + 1];
      return (
        next.senderId !== message.senderId ||
        next.createdAt - message.createdAt > 15 * 60 * 1000 // 15 min gap
      );
    },
    [messages]
  );

  // ── Render ───────────────────────────────────────────────────────

  const renderMessage = useCallback(
    ({ item, index }: { item: Message; index: number }) => (
      <ChatBubble
        message={item}
        isOwnMessage={item.senderId === user?.uid}
        showAvatar={shouldShowAvatar(item, index)}
        showTimestamp={shouldShowTimestamp(item, index)}
        onLongPress={handleMessageLongPress}
        theme={theme}
      />
    ),
    [user?.uid, shouldShowAvatar, shouldShowTimestamp, handleMessageLongPress, theme]
  );

  const keyExtractor = useCallback((item: Message) => item.id, []);

  const renderLoadMore = useCallback(() => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.loadMoreContainer}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isLoadingMore, colors]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <StatusBar
        barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.headerBackground}
      />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.headerBackground, borderBottomColor: colors.divider }]}>
        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {project?.name ?? 'Chat'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textTertiary }]}>
            {project?.memberIds.length ?? 0} members
          </Text>
        </View>
        <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="search-outline" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Messages */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={keyExtractor}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
            onStartReached={handleLoadMore}
            onStartReachedThreshold={0.1}
            ListHeaderComponent={renderLoadMore}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="chatbubbles-outline" size={48} color={colors.textTertiary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No messages yet
                </Text>
                <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>
                  Start a conversation with your team
                </Text>
              </View>
            }
            maintainVisibleContentPosition={{
              minIndexForVisible: 0,
              autoscrollToTopThreshold: 10,
            }}
          />
        )}

        {/* Typing indicator */}
        <TypingIndicator users={typingUsers} colors={colors} />

        {/* Input bar */}
        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
          <TouchableOpacity
            onPress={handleImagePick}
            style={styles.attachButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="image-outline" size={24} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.inputContainer, { backgroundColor: colors.inputBackground }]}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: colors.textPrimary }]}
              placeholder="Type a message..."
              placeholderTextColor={colors.textTertiary}
              value={inputText}
              onChangeText={handleTextChange}
              multiline
              maxLength={5000}
              returnKeyType="default"
              blurOnSubmit={false}
            />
          </View>

          <TouchableOpacity
            onPress={handleSend}
            disabled={!inputText.trim() || isSending}
            style={[
              styles.sendButton,
              {
                backgroundColor: inputText.trim()
                  ? colors.primary
                  : colors.inputBackground,
              },
            ]}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={Colors.palette.white} />
            ) : (
              <Ionicons
                name="send"
                size={18}
                color={inputText.trim() ? Colors.palette.white : colors.textTertiary}
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  headerSubtitle: {
    fontSize: fontSize.xs,
    marginTop: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: spacing.md,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreContainer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: spacing.xxxl,
  },
  emptyText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    marginTop: spacing.lg,
  },
  emptySubtext: {
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  typingDots: {
    flexDirection: 'row',
    gap: 3,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.4,
  },
  typingDotMiddle: {
    opacity: 0.6,
  },
  typingDotLast: {
    opacity: 0.8,
  },
  typingText: {
    fontSize: fontSize.xs,
    fontStyle: 'italic',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  attachButton: {
    paddingBottom: spacing.sm,
  },
  inputContainer: {
    flex: 1,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.sm : 0,
    maxHeight: 120,
  },
  input: {
    fontSize: fontSize.md,
    lineHeight: 20,
    maxHeight: 100,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ChatScreen;
