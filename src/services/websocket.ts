import { io, Socket } from 'socket.io-client';
import Constants from 'expo-constants';
import { getCurrentUser } from './firebase';
import type {
  WSTaskMovedPayload,
  WSTypingPayload,
  WSNewMessagePayload,
  Message,
} from '../types';

// ── Configuration ────────────────────────────────────────────────────

const WS_URL =
  Constants.expoConfig?.extra?.wsUrl ??
  process.env.EXPO_PUBLIC_WS_URL ??
  'wss://api.taskflow.dev';

const RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAY = 2000;

type EventCallback<T = unknown> = (payload: T) => void;

// ── WebSocket Manager ────────────────────────────────────────────────

class WebSocketManager {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<EventCallback>> = new Map();
  private activeRooms: Set<string> = new Set();
  private isConnecting = false;

  /**
   * Establish a WebSocket connection with the current user's auth token.
   * Safe to call multiple times — subsequent calls are no-ops if already connected.
   */
  async connect(): Promise<void> {
    if (this.socket?.connected || this.isConnecting) return;

    this.isConnecting = true;

    const user = getCurrentUser();
    if (!user) {
      this.isConnecting = false;
      throw new Error('Cannot connect to WebSocket: user is not authenticated');
    }

    const token = await user.getIdToken();

    this.socket = io(WS_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: RECONNECT_ATTEMPTS,
      reconnectionDelay: RECONNECT_DELAY,
      reconnectionDelayMax: 10000,
      timeout: 15000,
      forceNew: false,
    });

    this.setupCoreListeners();
    this.isConnecting = false;
  }

  /**
   * Cleanly disconnect and tear down all listeners.
   */
  disconnect(): void {
    if (!this.socket) return;

    this.activeRooms.forEach((room) => {
      this.socket?.emit('leave_room', { room });
    });

    this.activeRooms.clear();
    this.listeners.clear();
    this.socket.removeAllListeners();
    this.socket.disconnect();
    this.socket = null;
  }

  /**
   * Join a project room to receive real-time events for that project.
   */
  joinProject(projectId: string): void {
    const room = `project:${projectId}`;
    if (this.activeRooms.has(room)) return;

    this.socket?.emit('join_room', { room });
    this.activeRooms.add(room);
  }

  /**
   * Leave a project room and stop receiving events.
   */
  leaveProject(projectId: string): void {
    const room = `project:${projectId}`;
    if (!this.activeRooms.has(room)) return;

    this.socket?.emit('leave_room', { room });
    this.activeRooms.delete(room);
  }

  // ── Emitters ─────────────────────────────────────────────────────

  emitTaskMoved(payload: WSTaskMovedPayload): void {
    this.socket?.emit('task:moved', payload);
  }

  emitTyping(payload: WSTypingPayload): void {
    this.socket?.emit('chat:typing', payload);
  }

  emitNewMessage(message: Omit<Message, 'id' | 'readBy'>): void {
    this.socket?.emit('chat:message', message);
  }

  emitTaskUpdated(taskId: string, changes: Record<string, unknown>): void {
    this.socket?.emit('task:updated', { taskId, changes });
  }

  // ── Subscription API ─────────────────────────────────────────────

  onTaskMoved(callback: EventCallback<WSTaskMovedPayload>): () => void {
    return this.on('task:moved', callback);
  }

  onTaskUpdated(callback: EventCallback<{ taskId: string; changes: Record<string, unknown> }>): () => void {
    return this.on('task:updated', callback);
  }

  onNewMessage(callback: EventCallback<WSNewMessagePayload>): () => void {
    return this.on('chat:new_message', callback);
  }

  onTypingUpdate(callback: EventCallback<WSTypingPayload>): () => void {
    return this.on('chat:typing', callback);
  }

  onUserPresence(callback: EventCallback<{ userId: string; isOnline: boolean }>): () => void {
    return this.on('user:presence', callback);
  }

  // ── Connection State ─────────────────────────────────────────────

  get isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    const handleConnect = () => callback(true);
    const handleDisconnect = () => callback(false);

    this.socket?.on('connect', handleConnect);
    this.socket?.on('disconnect', handleDisconnect);

    return () => {
      this.socket?.off('connect', handleConnect);
      this.socket?.off('disconnect', handleDisconnect);
    };
  }

  // ── Internal ─────────────────────────────────────────────────────

  private on<T>(event: string, callback: EventCallback<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());

      // Register the socket listener only once per event type
      this.socket?.on(event, (payload: T) => {
        this.listeners.get(event)?.forEach((cb) => (cb as EventCallback<T>)(payload));
      });
    }

    const callbacks = this.listeners.get(event)!;
    callbacks.add(callback as EventCallback);

    // Return unsubscribe function
    return () => {
      callbacks.delete(callback as EventCallback);
      if (callbacks.size === 0) {
        this.listeners.delete(event);
        this.socket?.off(event);
      }
    };
  }

  private setupCoreListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('[WS] Connected:', this.socket?.id);

      // Rejoin active rooms on reconnect
      this.activeRooms.forEach((room) => {
        this.socket?.emit('join_room', { room });
      });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[WS] Disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('[WS] Connection error:', error.message);
    });

    this.socket.on('error', (error: { message: string; code?: string }) => {
      console.error('[WS] Server error:', error.message);

      if (error.code === 'TOKEN_EXPIRED') {
        this.handleTokenRefresh();
      }
    });
  }

  private async handleTokenRefresh(): Promise<void> {
    try {
      const user = getCurrentUser();
      if (!user) return;

      const newToken = await user.getIdToken(true);
      this.socket?.emit('auth:refresh', { token: newToken });
    } catch (error) {
      console.error('[WS] Token refresh failed:', error);
      this.disconnect();
    }
  }
}

// ── Singleton Export ──────────────────────────────────────────────────

export const wsManager = new WebSocketManager();
export default wsManager;
