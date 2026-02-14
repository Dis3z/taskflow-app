import { create } from 'zustand';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  addDoc,
  onSnapshot,
  startAfter,
  QueryDocumentSnapshot,
  Unsubscribe,
  Timestamp,
} from 'firebase/firestore';
import { db, getCurrentUser } from '../services/firebase';
import { wsManager } from '../services/websocket';
import type { Message, MessageType, TypingIndicator } from '../types';

// ── Constants ────────────────────────────────────────────────────────

const MESSAGES_PER_PAGE = 40;
const TYPING_TIMEOUT_MS = 3000;

// ── Types ────────────────────────────────────────────────────────────

interface ChatState {
  messages: Message[];
  typingUsers: TypingIndicator[];
  activeProjectId: string | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  lastDoc: QueryDocumentSnapshot | null;

  // Actions
  setActiveProject: (projectId: string) => void;
  fetchMessages: (projectId: string) => Promise<void>;
  loadMoreMessages: () => Promise<void>;
  subscribeToMessages: (projectId: string) => Unsubscribe;
  sendMessage: (text: string, type?: MessageType, attachmentURL?: string | null) => Promise<void>;
  sendTypingIndicator: (isTyping: boolean) => void;
  setupWSListeners: () => () => void;
  reset: () => void;
}

// ── Store ────────────────────────────────────────────────────────────

export const useChatStore = create<ChatState>()((set, get) => ({
  messages: [],
  typingUsers: [],
  activeProjectId: null,
  isLoading: false,
  isLoadingMore: false,
  hasMore: true,
  error: null,
  lastDoc: null,

  setActiveProject: (projectId: string) => {
    set({ activeProjectId: projectId, messages: [], hasMore: true, lastDoc: null });
  },

  fetchMessages: async (projectId: string) => {
    set({ isLoading: true, error: null });

    try {
      const messagesRef = collection(db, 'messages');
      const q = query(
        messagesRef,
        where('projectId', '==', projectId),
        orderBy('createdAt', 'desc'),
        limit(MESSAGES_PER_PAGE)
      );

      const snapshot = await getDocs(q);
      const messages = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Message[];

      const lastDoc = snapshot.docs[snapshot.docs.length - 1] ?? null;

      set({
        messages: messages.reverse(),
        lastDoc,
        hasMore: snapshot.docs.length === MESSAGES_PER_PAGE,
        isLoading: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch messages';
      set({ error: message, isLoading: false });
      console.error('[ChatStore] fetchMessages error:', error);
    }
  },

  loadMoreMessages: async () => {
    const { activeProjectId, lastDoc, hasMore, isLoadingMore } = get();
    if (!activeProjectId || !lastDoc || !hasMore || isLoadingMore) return;

    set({ isLoadingMore: true });

    try {
      const messagesRef = collection(db, 'messages');
      const q = query(
        messagesRef,
        where('projectId', '==', activeProjectId),
        orderBy('createdAt', 'desc'),
        startAfter(lastDoc),
        limit(MESSAGES_PER_PAGE)
      );

      const snapshot = await getDocs(q);
      const olderMessages = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Message[];

      const newLastDoc = snapshot.docs[snapshot.docs.length - 1] ?? null;

      set((state) => ({
        messages: [...olderMessages.reverse(), ...state.messages],
        lastDoc: newLastDoc,
        hasMore: snapshot.docs.length === MESSAGES_PER_PAGE,
        isLoadingMore: false,
      }));
    } catch (error) {
      console.error('[ChatStore] loadMoreMessages error:', error);
      set({ isLoadingMore: false });
    }
  },

  subscribeToMessages: (projectId: string) => {
    const messagesRef = collection(db, 'messages');
    const q = query(
      messagesRef,
      where('projectId', '==', projectId),
      orderBy('createdAt', 'desc'),
      limit(1) // Only listen for new messages
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const newMessage = {
            id: change.doc.id,
            ...change.doc.data(),
          } as Message;

          // Avoid duplicates
          set((state) => {
            const exists = state.messages.some((m) => m.id === newMessage.id);
            if (exists) return state;

            return {
              messages: [...state.messages, newMessage],
            };
          });
        }
      });
    });

    return unsubscribe;
  },

  sendMessage: async (
    text: string,
    type: MessageType = 'text' as MessageType,
    attachmentURL: string | null = null
  ) => {
    const { activeProjectId } = get();
    const user = getCurrentUser();
    if (!user || !activeProjectId) return;

    const messageData = {
      text,
      type,
      senderId: user.uid,
      senderName: user.displayName ?? 'Unknown',
      senderPhotoURL: user.photoURL,
      projectId: activeProjectId,
      createdAt: Date.now(),
      editedAt: null,
      replyTo: null,
      attachmentURL,
      readBy: [user.uid],
    };

    try {
      // Persist to Firestore
      const messagesRef = collection(db, 'messages');
      await addDoc(messagesRef, messageData);

      // Broadcast via WebSocket for instant delivery
      wsManager.emitNewMessage(messageData);

      // Clear typing indicator
      get().sendTypingIndicator(false);
    } catch (error) {
      console.error('[ChatStore] sendMessage error:', error);
      throw error;
    }
  },

  sendTypingIndicator: (isTyping: boolean) => {
    const { activeProjectId } = get();
    const user = getCurrentUser();
    if (!user || !activeProjectId) return;

    wsManager.emitTyping({
      projectId: activeProjectId,
      userId: user.uid,
      displayName: user.displayName ?? 'Unknown',
      isTyping,
    });
  },

  setupWSListeners: () => {
    const unsubscribeMessage = wsManager.onNewMessage(({ message }) => {
      const user = getCurrentUser();
      if (!user) return;

      // Don't add our own messages from WS (already added optimistically)
      if (message.senderId === user.uid) return;

      const { activeProjectId } = get();
      if (message.projectId !== activeProjectId) return;

      set((state) => {
        const exists = state.messages.some((m) => m.id === message.id);
        if (exists) return state;

        return { messages: [...state.messages, message] };
      });
    });

    const unsubscribeTyping = wsManager.onTypingUpdate((payload) => {
      const user = getCurrentUser();
      if (!user || payload.userId === user.uid) return;

      set((state) => {
        if (payload.isTyping) {
          const exists = state.typingUsers.some((t) => t.userId === payload.userId);
          if (exists) {
            return {
              typingUsers: state.typingUsers.map((t) =>
                t.userId === payload.userId
                  ? { ...t, timestamp: Date.now() }
                  : t
              ),
            };
          }

          return {
            typingUsers: [
              ...state.typingUsers,
              {
                userId: payload.userId,
                displayName: payload.displayName,
                projectId: payload.projectId,
                timestamp: Date.now(),
              },
            ],
          };
        }

        return {
          typingUsers: state.typingUsers.filter((t) => t.userId !== payload.userId),
        };
      });

      // Auto-remove typing indicator after timeout
      setTimeout(() => {
        set((state) => ({
          typingUsers: state.typingUsers.filter(
            (t) => Date.now() - t.timestamp < TYPING_TIMEOUT_MS
          ),
        }));
      }, TYPING_TIMEOUT_MS);
    });

    return () => {
      unsubscribeMessage();
      unsubscribeTyping();
    };
  },

  reset: () => {
    set({
      messages: [],
      typingUsers: [],
      activeProjectId: null,
      isLoading: false,
      isLoadingMore: false,
      hasMore: true,
      error: null,
      lastDoc: null,
    });
  },
}));

export default useChatStore;
