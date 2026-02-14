import { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';

// ── Enums ────────────────────────────────────────────────────────────

export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  DONE = 'done',
  ARCHIVED = 'archived',
}

export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum ProjectRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer',
}

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
  SYSTEM = 'system',
}

// ── Core Models ──────────────────────────────────────────────────────

export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  bio: string;
  createdAt: number;
  lastActiveAt: number;
  pushToken: string | null;
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  notificationsEnabled: boolean;
  emailDigest: 'daily' | 'weekly' | 'never';
  language: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  ownerId: string;
  memberIds: string[];
  createdAt: number;
  updatedAt: number;
  isArchived: boolean;
  integrations: ProjectIntegrations;
}

export interface ProjectIntegrations {
  slack?: {
    webhookUrl: string;
    channelName: string;
    enabledEvents: string[];
  };
  github?: {
    repoOwner: string;
    repoName: string;
    installationId: number;
  };
}

export interface ProjectMember {
  uid: string;
  role: ProjectRole;
  joinedAt: number;
  displayName: string;
  photoURL: string | null;
}

export interface Column {
  id: string;
  title: string;
  order: number;
  projectId: string;
  color: string;
  taskLimit: number | null;
  isCollapsed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  columnId: string;
  projectId: string;
  assigneeIds: string[];
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  dueDate: number | null;
  tags: string[];
  order: number;
  attachments: Attachment[];
  subtasks: Subtask[];
  linkedPRs: LinkedPR[];
}

export interface Subtask {
  id: string;
  title: string;
  isCompleted: boolean;
  completedAt: number | null;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  uploadedBy: string;
  uploadedAt: number;
}

export interface LinkedPR {
  id: number;
  title: string;
  url: string;
  state: 'open' | 'closed' | 'merged';
  repoFullName: string;
}

export interface Message {
  id: string;
  text: string;
  type: MessageType;
  senderId: string;
  senderName: string;
  senderPhotoURL: string | null;
  projectId: string;
  createdAt: number;
  editedAt: number | null;
  replyTo: string | null;
  attachmentURL: string | null;
  readBy: string[];
}

export interface TypingIndicator {
  userId: string;
  displayName: string;
  projectId: string;
  timestamp: number;
}

export interface ActivityLog {
  id: string;
  type: ActivityType;
  actorId: string;
  actorName: string;
  projectId: string;
  taskId: string | null;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: number;
}

export type ActivityType =
  | 'task_created'
  | 'task_updated'
  | 'task_moved'
  | 'task_assigned'
  | 'task_completed'
  | 'task_deleted'
  | 'comment_added'
  | 'member_added'
  | 'member_removed'
  | 'project_updated';

// ── Navigation ───────────────────────────────────────────────────────

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  TaskDetail: { taskId: string; projectId: string };
  ProjectSettings: { projectId: string };
  MemberList: { projectId: string };
};

export type MainTabParamList = {
  Home: undefined;
  Board: { projectId: string };
  Chat: { projectId: string };
  Profile: undefined;
};

// ── WebSocket Events ─────────────────────────────────────────────────

export interface WSTaskMovedPayload {
  taskId: string;
  fromColumnId: string;
  toColumnId: string;
  newOrder: number;
  movedBy: string;
}

export interface WSTypingPayload {
  projectId: string;
  userId: string;
  displayName: string;
  isTyping: boolean;
}

export interface WSNewMessagePayload {
  message: Message;
}

// ── API Response Types ───────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  lastDoc: FirebaseFirestoreTypes.QueryDocumentSnapshot | null;
  hasMore: boolean;
}
