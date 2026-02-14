import React, { memo, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDistanceToNow } from 'date-fns';
import type { Project } from '../types';
import Colors, { spacing, borderRadius, fontSize, fontWeight } from '../utils/colors';

// ── Props ────────────────────────────────────────────────────────────

interface ProjectCardProps {
  project: Project;
  taskCounts: {
    total: number;
    completed: number;
  };
  memberCount: number;
  unreadMessages: number;
  onPress: (project: Project) => void;
  onLongPress?: (project: Project) => void;
  theme?: 'light' | 'dark';
}

// ── Stat Item ────────────────────────────────────────────────────────

const StatItem = memo(
  ({
    icon,
    value,
    color,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    value: string | number;
    color: string;
  }) => (
    <View style={styles.stat}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  )
);

StatItem.displayName = 'StatItem';

// ── Progress Ring (simplified) ───────────────────────────────────────

const ProgressIndicator = memo(
  ({ completed, total, accentColor }: { completed: number; total: number; accentColor: string }) => {
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return (
      <View style={styles.progressContainer}>
        <View style={[styles.progressTrack, { borderColor: accentColor + '30' }]}>
          <Text style={[styles.progressText, { color: accentColor }]}>
            {percentage}%
          </Text>
        </View>
      </View>
    );
  }
);

ProgressIndicator.displayName = 'ProgressIndicator';

// ── Project Icon ─────────────────────────────────────────────────────

const ProjectIcon = memo(({ icon, color }: { icon: string; color: string }) => (
  <View style={[styles.iconContainer, { backgroundColor: color + '1A' }]}>
    <Text style={styles.iconEmoji}>{icon}</Text>
  </View>
));

ProjectIcon.displayName = 'ProjectIcon';

// ── Project Card ─────────────────────────────────────────────────────

const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  taskCounts,
  memberCount,
  unreadMessages,
  onPress,
  onLongPress,
  theme = 'light',
}) => {
  const colors = Colors[theme];

  const lastUpdated = useMemo(
    () => formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true }),
    [project.updatedAt]
  );

  const completedRatio = useMemo(() => {
    if (taskCounts.total === 0) return 'No tasks';
    return `${taskCounts.completed}/${taskCounts.total} done`;
  }, [taskCounts]);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress(project)}
      onLongPress={() => onLongPress?.(project)}
      delayLongPress={300}
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderLight,
          shadowColor: colors.shadowColor,
        },
      ]}
    >
      {/* Color accent bar */}
      <View style={[styles.accentBar, { backgroundColor: project.color }]} />

      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <ProjectIcon icon={project.icon} color={project.color} />

          <View style={styles.headerText}>
            <Text
              style={[styles.projectName, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {project.name}
            </Text>
            <Text style={[styles.updatedAt, { color: colors.textTertiary }]}>
              Updated {lastUpdated}
            </Text>
          </View>

          <ProgressIndicator
            completed={taskCounts.completed}
            total={taskCounts.total}
            accentColor={project.color}
          />
        </View>

        {/* Description */}
        {project.description.length > 0 && (
          <Text
            style={[styles.description, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {project.description}
          </Text>
        )}

        {/* Stats row */}
        <View style={[styles.statsRow, { borderTopColor: colors.divider }]}>
          <StatItem
            icon="checkbox-outline"
            value={completedRatio}
            color={colors.textSecondary}
          />

          <View style={styles.statsRight}>
            <StatItem
              icon="people-outline"
              value={memberCount}
              color={colors.textSecondary}
            />

            {unreadMessages > 0 && (
              <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
                <Ionicons name="chatbubble" size={10} color={Colors.palette.white} />
                <Text style={styles.unreadCount}>
                  {unreadMessages > 99 ? '99+' : unreadMessages}
                </Text>
              </View>
            )}

            {/* Integration indicators */}
            {project.integrations.slack && (
              <View style={styles.integrationIcon}>
                <Ionicons name="logo-slack" size={14} color={colors.textTertiary} />
              </View>
            )}
            {project.integrations.github && (
              <View style={styles.integrationIcon}>
                <Ionicons name="logo-github" size={14} color={colors.textTertiary} />
              </View>
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  accentBar: {
    height: 3,
    width: '100%',
  },
  content: {
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconEmoji: {
    fontSize: 20,
  },
  headerText: {
    flex: 1,
  },
  projectName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginBottom: 2,
  },
  updatedAt: {
    fontSize: fontSize.xs,
  },
  progressContainer: {
    marginLeft: spacing.sm,
  },
  progressTrack: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  description: {
    fontSize: fontSize.sm,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  statsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  unreadBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  unreadCount: {
    color: '#FFFFFF',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  integrationIcon: {
    opacity: 0.6,
  },
});

export default memo(ProjectCard);
