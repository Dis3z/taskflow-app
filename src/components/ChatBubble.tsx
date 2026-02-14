import React, { memo, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, isToday, isYesterday } from 'date-fns';
import type { Message, MessageType } from '../types';
import Colors, { spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Props ────────────────────────────────────────────────────────────

interface ChatBubbleProps {
  message: Message;
  isOwnMessage: boolean;
  showAvatar: boolean;
  showTimestamp: boolean;
  onLongPress?: (message: Message) => void;
  theme?: 'light' | 'dark';
}

// ── Timestamp Formatting ─────────────────────────────────────────────

function formatMessageTime(timestamp: number): string {
  const date = new Date(timestamp);

  if (isToday(date)) {
    return format(date, 'h:mm a');
  }

  if (isYesterday(date)) {
    return `Yesterday ${format(date, 'h:mm a')}`;
  }

  return format(date, 'MMM d, h:mm a');
}

// ── URL Detection ────────────────────────────────────────────────────

const URL_REGEX = /https?:\/\/[^\s<>]+/g;

function renderTextWithLinks(
  text: string,
  linkColor: string
): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const regex = new RegExp(URL_REGEX);

  while ((match = regex.exec(text)) !== null) {
    // Text before the URL
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const url = match[0];
    parts.push(
      <Text
        key={match.index}
        style={{ color: linkColor, textDecorationLine: 'underline' }}
        onPress={() => Linking.openURL(url)}
      >
        {url}
      </Text>
    );

    lastIndex = regex.lastIndex;
  }

  // Remaining text
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

// ── System Message ───────────────────────────────────────────────────

const SystemMessage = memo(({ text, colors }: { text: string; colors: typeof Colors.light }) => (
  <View style={styles.systemContainer}>
    <View style={[styles.systemDivider, { backgroundColor: colors.divider }]} />
    <Text style={[styles.systemText, { color: colors.textTertiary }]}>{text}</Text>
    <View style={[styles.systemDivider, { backgroundColor: colors.divider }]} />
  </View>
));

SystemMessage.displayName = 'SystemMessage';

// ── Avatar ───────────────────────────────────────────────────────────

const Avatar = memo(({ photoURL, name }: { photoURL: string | null; name: string }) => {
  if (photoURL) {
    return <Image source={{ uri: photoURL }} style={styles.avatar} />;
  }

  const initial = name.charAt(0).toUpperCase();
  return (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <Text style={styles.avatarInitial}>{initial}</Text>
    </View>
  );
});

Avatar.displayName = 'Avatar';

// ── Chat Bubble ──────────────────────────────────────────────────────

const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  isOwnMessage,
  showAvatar,
  showTimestamp,
  onLongPress,
  theme = 'light',
}) => {
  const colors = Colors[theme];

  // System messages use a different layout
  if (message.type === ('system' as MessageType)) {
    return <SystemMessage text={message.text} colors={colors} />;
  }

  const bubbleColor = isOwnMessage
    ? colors.chatBubbleOwn
    : colors.chatBubbleOther;

  const textColor = isOwnMessage
    ? Colors.palette.white
    : colors.textPrimary;

  const linkColor = isOwnMessage
    ? Colors.palette.indigo200
    : colors.primary;

  const timeText = useMemo(
    () => formatMessageTime(message.createdAt),
    [message.createdAt]
  );

  const readIndicator = useMemo(() => {
    if (!isOwnMessage) return null;

    const readCount = message.readBy.length;
    if (readCount <= 1) {
      return <Ionicons name="checkmark" size={14} color={Colors.palette.slate300} />;
    }
    return <Ionicons name="checkmark-done" size={14} color={Colors.palette.indigo300} />;
  }, [isOwnMessage, message.readBy]);

  return (
    <View
      style={[
        styles.row,
        isOwnMessage ? styles.rowOwn : styles.rowOther,
      ]}
    >
      {/* Avatar (other user only) */}
      {!isOwnMessage && (
        <View style={styles.avatarColumn}>
          {showAvatar ? (
            <Avatar photoURL={message.senderPhotoURL} name={message.senderName} />
          ) : (
            <View style={styles.avatarSpacer} />
          )}
        </View>
      )}

      <View style={[styles.bubbleColumn, isOwnMessage && styles.bubbleColumnOwn]}>
        {/* Sender name (other user, first in group) */}
        {!isOwnMessage && showAvatar && (
          <Text style={[styles.senderName, { color: colors.primary }]}>
            {message.senderName}
          </Text>
        )}

        {/* Bubble */}
        <TouchableOpacity
          activeOpacity={0.8}
          onLongPress={() => onLongPress?.(message)}
          delayLongPress={300}
          style={[
            styles.bubble,
            { backgroundColor: bubbleColor },
            isOwnMessage ? styles.bubbleOwn : styles.bubbleOther,
            message.type === ('image' as MessageType) && styles.imageBubble,
          ]}
        >
          {/* Image attachment */}
          {message.type === ('image' as MessageType) && message.attachmentURL && (
            <Image
              source={{ uri: message.attachmentURL }}
              style={styles.imageAttachment}
              resizeMode="cover"
            />
          )}

          {/* File attachment */}
          {message.type === ('file' as MessageType) && message.attachmentURL && (
            <TouchableOpacity
              style={styles.fileAttachment}
              onPress={() => Linking.openURL(message.attachmentURL!)}
            >
              <Ionicons name="document-outline" size={20} color={textColor} />
              <Text style={[styles.fileName, { color: textColor }]} numberOfLines={1}>
                Attachment
              </Text>
            </TouchableOpacity>
          )}

          {/* Message text */}
          {message.text.length > 0 && (
            <Text style={[styles.messageText, { color: textColor }]}>
              {renderTextWithLinks(message.text, linkColor)}
            </Text>
          )}

          {/* Reply indicator */}
          {message.replyTo && (
            <View style={[styles.replyBar, { borderLeftColor: linkColor }]}>
              <Text style={[styles.replyText, { color: textColor }]} numberOfLines={1}>
                Replying to a message...
              </Text>
            </View>
          )}

          {/* Timestamp + read receipt */}
          <View style={styles.metaRow}>
            {message.editedAt && (
              <Text style={[styles.editedLabel, { color: textColor }]}>edited</Text>
            )}
            <Text style={[styles.timestamp, { color: textColor }]}>
              {timeText}
            </Text>
            {readIndicator}
          </View>
        </TouchableOpacity>

        {/* Timestamp separator */}
        {showTimestamp && (
          <Text
            style={[
              styles.groupTimestamp,
              { color: colors.textTertiary },
              isOwnMessage ? styles.groupTimestampOwn : styles.groupTimestampOther,
            ]}
          >
            {timeText}
          </Text>
        )}
      </View>
    </View>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginBottom: 2,
    paddingHorizontal: spacing.md,
  },
  rowOwn: {
    justifyContent: 'flex-end',
  },
  rowOther: {
    justifyContent: 'flex-start',
  },
  avatarColumn: {
    width: 32,
    marginRight: spacing.sm,
    justifyContent: 'flex-end',
  },
  avatarSpacer: {
    width: 32,
    height: 32,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  avatarFallback: {
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  bubbleColumn: {
    maxWidth: '75%',
  },
  bubbleColumnOwn: {
    alignItems: 'flex-end',
  },
  senderName: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    marginBottom: 2,
    marginLeft: spacing.xs,
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  bubbleOwn: {
    borderBottomRightRadius: borderRadius.sm,
  },
  bubbleOther: {
    borderBottomLeftRadius: borderRadius.sm,
  },
  imageBubble: {
    padding: 3,
    overflow: 'hidden',
  },
  imageAttachment: {
    width: 200,
    height: 150,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
  },
  fileAttachment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  fileName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    maxWidth: 160,
  },
  messageText: {
    fontSize: fontSize.md,
    lineHeight: 21,
  },
  replyBar: {
    borderLeftWidth: 2,
    paddingLeft: spacing.sm,
    marginTop: spacing.xs,
    opacity: 0.7,
  },
  replyText: {
    fontSize: fontSize.xs,
    fontStyle: 'italic',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  timestamp: {
    fontSize: 10,
    opacity: 0.6,
  },
  editedLabel: {
    fontSize: 10,
    opacity: 0.5,
    fontStyle: 'italic',
  },
  groupTimestamp: {
    fontSize: 10,
    marginTop: spacing.xs,
  },
  groupTimestampOwn: {
    textAlign: 'right',
    marginRight: spacing.xs,
  },
  groupTimestampOther: {
    textAlign: 'left',
    marginLeft: spacing.xs,
  },
  systemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  systemDivider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  systemText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    paddingHorizontal: spacing.md,
  },
});

export default memo(ChatBubble);
