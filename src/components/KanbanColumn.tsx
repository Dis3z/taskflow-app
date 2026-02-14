import React, { memo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import DraggableFlatList, {
  RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import { Ionicons } from '@expo/vector-icons';
import type { Task, Column } from '../types';
import TaskCard from './TaskCard';
import Colors, {
  columnColors,
  spacing,
  borderRadius,
  fontSize,
  fontWeight,
} from '../utils/colors';

// ── Props ────────────────────────────────────────────────────────────

interface KanbanColumnProps {
  column: Column;
  tasks: Task[];
  onTaskPress: (task: Task) => void;
  onTaskLongPress?: (task: Task) => void;
  onReorder: (columnId: string, taskIds: string[]) => void;
  onAddTask: (columnId: string) => void;
  onColumnOptions?: (column: Column) => void;
  theme?: 'light' | 'dark';
}

// ── Column Header ────────────────────────────────────────────────────

interface ColumnHeaderProps {
  column: Column;
  taskCount: number;
  onAddTask: () => void;
  onOptions?: () => void;
  colors: typeof Colors.light;
}

const ColumnHeader = memo<ColumnHeaderProps>(
  ({ column, taskCount, onAddTask, onOptions, colors }) => {
    const statusColor =
      columnColors[column.title.toLowerCase().replace(/\s+/g, '_') as keyof typeof columnColors] ??
      column.color;

    const isAtLimit = column.taskLimit !== null && taskCount >= column.taskLimit;

    return (
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.columnTitle, { color: colors.textPrimary }]}>
            {column.title}
          </Text>
          <View style={[styles.countBadge, { backgroundColor: colors.borderLight }]}>
            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              {taskCount}
              {column.taskLimit !== null ? `/${column.taskLimit}` : ''}
            </Text>
          </View>
          {isAtLimit && (
            <Ionicons
              name="warning"
              size={14}
              color={Colors.palette.amber500}
              style={{ marginLeft: 4 }}
            />
          )}
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={onAddTask}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.addButton, { backgroundColor: colors.primaryLight }]}
          >
            <Ionicons name="add" size={16} color={colors.primary} />
          </TouchableOpacity>

          {onOptions && (
            <TouchableOpacity
              onPress={onOptions}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.optionsButton}
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={16}
                color={colors.textTertiary}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }
);

ColumnHeader.displayName = 'ColumnHeader';

// ── Empty Column ─────────────────────────────────────────────────────

const EmptyColumn = memo(({ colors }: { colors: typeof Colors.light }) => (
  <View style={styles.emptyContainer}>
    <Ionicons
      name="documents-outline"
      size={32}
      color={colors.textTertiary}
    />
    <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
      No tasks yet
    </Text>
    <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>
      Tap + to create one
    </Text>
  </View>
));

EmptyColumn.displayName = 'EmptyColumn';

// ── Kanban Column ────────────────────────────────────────────────────

const KanbanColumn: React.FC<KanbanColumnProps> = ({
  column,
  tasks,
  onTaskPress,
  onTaskLongPress,
  onReorder,
  onAddTask,
  onColumnOptions,
  theme = 'light',
}) => {
  const colors = Colors[theme];
  const scrollRef = useRef<Animated.FlatList>(null);

  const handleDragEnd = useCallback(
    ({ data }: { data: Task[] }) => {
      const reorderedIds = data.map((t) => t.id);
      onReorder(column.id, reorderedIds);
    },
    [column.id, onReorder]
  );

  const handleAddTask = useCallback(() => {
    onAddTask(column.id);
  }, [column.id, onAddTask]);

  const handleOptions = useCallback(() => {
    onColumnOptions?.(column);
  }, [column, onColumnOptions]);

  const renderItem = useCallback(
    ({ item, drag, isActive }: RenderItemParams<Task>) => (
      <ScaleDecorator>
        <TaskCard
          task={item}
          onPress={onTaskPress}
          onLongPress={(task) => {
            drag();
            onTaskLongPress?.(task);
          }}
          isDragging={isActive}
          theme={theme}
        />
      </ScaleDecorator>
    ),
    [onTaskPress, onTaskLongPress, theme]
  );

  const keyExtractor = useCallback((item: Task) => item.id, []);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background },
      ]}
    >
      <ColumnHeader
        column={column}
        taskCount={tasks.length}
        onAddTask={handleAddTask}
        onOptions={onColumnOptions ? handleOptions : undefined}
        colors={colors}
      />

      {tasks.length === 0 ? (
        <EmptyColumn colors={colors} />
      ) : (
        <DraggableFlatList
          data={tasks}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          onDragEnd={handleDragEnd}
          containerStyle={styles.listContainer}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          activationDistance={10}
        />
      )}
    </View>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    width: 300,
    marginRight: spacing.lg,
    borderRadius: borderRadius.lg,
    paddingTop: spacing.md,
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  columnTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    marginRight: spacing.sm,
  },
  countBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    minWidth: 24,
    alignItems: 'center',
  },
  countText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  addButton: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  emptyText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    marginTop: spacing.sm,
  },
  emptySubtext: {
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
});

export default memo(KanbanColumn);
