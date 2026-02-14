import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import KanbanColumn from '../components/KanbanColumn';
import { useTaskStore } from '../store/useTaskStore';
import { useAuthStore } from '../store/useAuthStore';
import { useRealtimeDoc } from '../hooks/useRealtime';
import { wsManager } from '../services/websocket';
import type { Task, Column, Project, MainTabParamList, RootStackParamList } from '../types';
import Colors, { spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Types ────────────────────────────────────────────────────────────

type BoardRouteProp = RouteProp<MainTabParamList, 'Board'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COLUMN_WIDTH = SCREEN_WIDTH * 0.8;

// ── Board Screen ─────────────────────────────────────────────────────

const BoardScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<BoardRouteProp>();
  const { projectId } = route.params;

  const user = useAuthStore((s) => s.user);
  const theme = user?.preferences.theme === 'dark' ? 'dark' : 'light';
  const colors = Colors[theme];

  const scrollRef = useRef<ScrollView>(null);
  const [activeColumnIndex, setActiveColumnIndex] = useState(0);

  // Task store
  const tasks = useTaskStore((s) => s.tasks);
  const columns = useTaskStore((s) => s.columns);
  const isLoading = useTaskStore((s) => s.isLoading);
  const getFilteredTasks = useTaskStore((s) => s.getFilteredTasks);
  const fetchTasks = useTaskStore((s) => s.fetchTasks);
  const fetchColumns = useTaskStore((s) => s.fetchColumns);
  const subscribeToTasks = useTaskStore((s) => s.subscribeToTasks);
  const moveTask = useTaskStore((s) => s.moveTask);
  const reorderTasks = useTaskStore((s) => s.reorderTasks);
  const setActiveProject = useTaskStore((s) => s.setActiveProject);

  // Project metadata
  const { data: project } = useRealtimeDoc<Project>({
    documentPath: `projects/${projectId}`,
    enabled: !!projectId,
  });

  // ── Initialize ───────────────────────────────────────────────────

  useEffect(() => {
    setActiveProject(projectId);
    fetchColumns(projectId);
    fetchTasks(projectId);

    // Subscribe to real-time task updates
    const unsubscribe = subscribeToTasks(projectId);

    // Join WebSocket room for this project
    wsManager.joinProject(projectId);

    // Listen for task moves from other users
    const unsubscribeWS = wsManager.onTaskMoved((payload) => {
      if (payload.movedBy !== user?.uid) {
        fetchTasks(projectId);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeWS();
      wsManager.leaveProject(projectId);
    };
  }, [projectId, user?.uid]);

  // ── Handlers ─────────────────────────────────────────────────────

  const handleTaskPress = useCallback(
    (task: Task) => {
      navigation.navigate('TaskDetail', {
        taskId: task.id,
        projectId,
      });
    },
    [navigation, projectId]
  );

  const handleTaskLongPress = useCallback(
    (task: Task) => {
      Alert.alert(task.title, 'Choose an action', [
        {
          text: 'Move to To Do',
          onPress: () => {
            const todoColumn = columns.find(
              (c) => c.title.toLowerCase().includes('to do') || c.title.toLowerCase() === 'todo'
            );
            if (todoColumn && task.columnId !== todoColumn.id) {
              moveTask(task.id, todoColumn.id, 0);
            }
          },
        },
        {
          text: 'Move to In Progress',
          onPress: () => {
            const inProgressColumn = columns.find(
              (c) => c.title.toLowerCase().includes('progress')
            );
            if (inProgressColumn && task.columnId !== inProgressColumn.id) {
              moveTask(task.id, inProgressColumn.id, 0);
            }
          },
        },
        {
          text: 'Move to Done',
          onPress: () => {
            const doneColumn = columns.find(
              (c) => c.title.toLowerCase() === 'done'
            );
            if (doneColumn && task.columnId !== doneColumn.id) {
              moveTask(task.id, doneColumn.id, 0);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [columns, moveTask]
  );

  const handleReorder = useCallback(
    (columnId: string, taskIds: string[]) => {
      reorderTasks(columnId, taskIds);
    },
    [reorderTasks]
  );

  const handleAddTask = useCallback(
    (columnId: string) => {
      navigation.navigate('TaskDetail', {
        taskId: 'new',
        projectId,
      });
    },
    [navigation, projectId]
  );

  const handleColumnOptions = useCallback(
    (column: Column) => {
      Alert.alert(column.title, 'Column options', [
        { text: 'Rename', onPress: () => {} },
        { text: 'Set WIP Limit', onPress: () => {} },
        {
          text: 'Delete Column',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Delete Column',
              `Are you sure? All tasks in "${column.title}" will be moved to the first column.`,
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => {} },
              ]
            );
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    []
  );

  // Handle horizontal scroll pagination dots
  const handleScroll = useCallback(
    (event: { nativeEvent: { contentOffset: { x: number } } }) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / COLUMN_WIDTH);
      setActiveColumnIndex(index);
    },
    []
  );

  // ── Loading State ────────────────────────────────────────────────

  if (isLoading && tasks.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading board...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Render ───────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.headerBackground}
      />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.headerBackground, borderBottomColor: colors.divider }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {project?.name ?? 'Board'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textTertiary }]}>
              {tasks.length} task{tasks.length !== 1 ? 's' : ''} across {columns.length} column{columns.length !== 1 ? 's' : ''}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.filterBtn, { backgroundColor: colors.inputBackground }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="filter-outline" size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('ProjectSettings', { projectId })}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Kanban Columns (horizontal scroll) */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled={false}
        decelerationRate="fast"
        snapToInterval={COLUMN_WIDTH + spacing.lg}
        snapToAlignment="start"
        contentContainerStyle={styles.columnsContainer}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={getFilteredTasks(column.id)}
            onTaskPress={handleTaskPress}
            onTaskLongPress={handleTaskLongPress}
            onReorder={handleReorder}
            onAddTask={handleAddTask}
            onColumnOptions={handleColumnOptions}
            theme={theme}
          />
        ))}

        {/* Add column button */}
        <TouchableOpacity
          style={[styles.addColumnBtn, { borderColor: colors.border }]}
          onPress={() => {}}
          activeOpacity={0.6}
        >
          <Ionicons name="add-circle-outline" size={28} color={colors.textTertiary} />
          <Text style={[styles.addColumnText, { color: colors.textTertiary }]}>
            Add Column
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Pagination dots */}
      {columns.length > 1 && (
        <View style={styles.paginationDots}>
          {columns.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    index === activeColumnIndex
                      ? colors.primary
                      : colors.borderLight,
                },
              ]}
            />
          ))}
        </View>
      )}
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm,
  },
  headerTitleContainer: {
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  filterBtn: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  columnsContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  addColumnBtn: {
    width: 200,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: borderRadius.lg,
    marginLeft: spacing.md,
    paddingVertical: spacing.xxxl,
    gap: spacing.sm,
  },
  addColumnText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: fontSize.md,
  },
  paginationDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});

export default BoardScreen;
