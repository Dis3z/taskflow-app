import React, { memo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, isPast, isToday } from 'date-fns';
import type { Task, TaskPriority } from '../types';
import Colors, { priorityColors, spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Props ────────────────────────────────────────────────────────────

interface TaskCardProps {
  task: Task;
  onPress: (task: Task) => void;
  onLongPress?: (task: Task) => void;
  isDragging?: boolean;
  theme?: 'light' | 'dark';
}

// ── Priority Badge ───────────────────────────────────────────────────

const PriorityBadge = memo(({ priority }: { priority: TaskPriority }) => {
  const color = priorityColors[priority];
  const label = priority.charAt(0).toUpperCase() + priority.slice(1);

  return (
    <View style={[styles.priorityBadge, { backgroundColor: color + '1A' }]}>
      <View style={[styles.priorityDot, { backgroundColor: color }]} />
      <Text style={[styles.priorityText, { color }]}>{label}</Text>
    </View>
  );
});

PriorityBadge.displayName = 'PriorityBadge';

// ── Due Date Label ───────────────────────────────────────────────────

const DueDateLabel = memo(({ dueDate }: { dueDate: number }) => {
  const date = new Date(dueDate);
  const overdue = isPast(date) && !isToday(date);
  const today = isToday(date);

  const label = today
    ? 'Today'
    : format(date, 'MMM d');

  return (
    <View style={styles.dueDateContainer}>
      <Ionicons
        name="calendar-outline"
        size={12}
        color={overdue ? Colors.palette.rose500 : Colors.palette.slate400}
      />
      <Text
        style={[
          styles.dueDateText,
          overdue && styles.dueDateOverdue,
          today && styles.dueDateToday,
        ]}
      >
        {label}
      </Text>
    </View>
  );
});

DueDateLabel.displayName = 'DueDateLabel';

// ── Assignee Avatars ─────────────────────────────────────────────────

const AssigneeAvatars = memo(({ count }: { count: number }) => {
  if (count === 0) return null;

  return (
    <View style={styles.avatarStack}>
      {Array.from({ length: Math.min(count, 3) }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.avatarPlaceholder,
            { marginLeft: i > 0 ? -8 : 0, zIndex: 3 - i },
          ]}
        >
          <Ionicons name="person" size={10} color={Colors.palette.slate400} />
        </View>
      ))}
      {count > 3 && (
        <Text style={styles.avatarOverflow}>+{count - 3}</Text>
      )}
    </View>
  );
});

AssigneeAvatars.displayName = 'AssigneeAvatars';

// ── Task Card ────────────────────────────────────────────────────────

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onPress,
  onLongPress,
  isDragging = false,
  theme = 'light',
}) => {
  const colors = Colors[theme];

  const handlePress = useCallback(() => {
    onPress(task);
  }, [task, onPress]);

  const handleLongPress = useCallback(() => {
    onLongPress?.(task);
  }, [task, onLongPress]);

  const subtaskProgress = task.subtasks.length > 0
    ? task.subtasks.filter((s) => s.isCompleted).length
    : null;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={200}
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderLight,
          shadowColor: colors.shadowColor,
        },
        isDragging && styles.dragging,
      ]}
    >
      {/* Header: Priority + Attachments */}
      <View style={styles.header}>
        <PriorityBadge priority={task.priority} />
        {task.attachments.length > 0 && (
          <View style={styles.attachmentBadge}>
            <Ionicons name="attach" size={12} color={Colors.palette.slate400} />
            <Text style={styles.attachmentCount}>{task.attachments.length}</Text>
          </View>
        )}
      </View>

      {/* Title */}
      <Text
        style={[styles.title, { color: colors.textPrimary }]}
        numberOfLines={2}
      >
        {task.title}
      </Text>

      {/* Description preview */}
      {task.description.length > 0 && (
        <Text
          style={[styles.description, { color: colors.textSecondary }]}
          numberOfLines={2}
        >
          {task.description}
        </Text>
      )}

      {/* Tags */}
      {task.tags.length > 0 && (
        <View style={styles.tagsContainer}>
          {task.tags.slice(0, 3).map((tag) => (
            <View
              key={tag}
              style={[styles.tag, { backgroundColor: colors.primaryLight }]}
            >
              <Text style={[styles.tagText, { color: colors.primary }]}>
                {tag}
              </Text>
            </View>
          ))}
          {task.tags.length > 3 && (
            <Text style={[styles.tagOverflow, { color: colors.textTertiary }]}>
              +{task.tags.length - 3}
            </Text>
          )}
        </View>
      )}

      {/* Subtask progress */}
      {subtaskProgress !== null && (
        <View style={styles.subtaskRow}>
          <Ionicons
            name="checkbox-outline"
            size={13}
            color={Colors.palette.slate400}
          />
          <Text style={[styles.subtaskText, { color: colors.textSecondary }]}>
            {subtaskProgress}/{task.subtasks.length}
          </Text>
          <View style={[styles.progressBar, { backgroundColor: colors.borderLight }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(subtaskProgress / task.subtasks.length) * 100}%`,
                  backgroundColor: Colors.palette.emerald500,
                },
              ]}
            />
          </View>
        </View>
      )}

      {/* Footer: Due date + Assignees */}
      <View style={styles.footer}>
        {task.dueDate ? (
          <DueDateLabel dueDate={task.dueDate} />
        ) : (
          <View />
        )}
        <AssigneeAvatars count={task.assigneeIds.length} />
      </View>
    </TouchableOpacity>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.sm,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  dragging: {
    opacity: 0.9,
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    transform: [{ scale: 1.03 }, { rotate: '1deg' }],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  priorityText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  attachmentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  attachmentCount: {
    fontSize: fontSize.xs,
    color: '#94A3B8',
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  description: {
    fontSize: fontSize.sm,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  tagText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  tagOverflow: {
    fontSize: fontSize.xs,
    alignSelf: 'center',
    marginLeft: 2,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  subtaskText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  dueDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dueDateText: {
    fontSize: fontSize.xs,
    color: '#94A3B8',
    fontWeight: fontWeight.medium,
  },
  dueDateOverdue: {
    color: '#F43F5E',
  },
  dueDateToday: {
    color: '#F59E0B',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarPlaceholder: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  avatarOverflow: {
    fontSize: fontSize.xs,
    color: '#94A3B8',
    marginLeft: 4,
    fontWeight: fontWeight.medium,
  },
});

export default memo(TaskCard);
