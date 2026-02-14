import { create } from 'zustand';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  db,
  signIn,
  signUp,
  signOut,
  signInWithGoogle,
  onAuthChange,
  getCurrentUser,
} from '../services/firebase';
import { registerForPushNotifications } from '../services/notifications';
import { wsManager } from '../services/websocket';
import type { User, UserPreferences } from '../types';

// ── Types ────────────────────────────────────────────────────────────

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  // Actions
  initialize: () => () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<User, 'displayName' | 'bio' | 'photoURL'>>) => Promise<void>;
  updatePreferences: (preferences: Partial<UserPreferences>) => Promise<void>;
  clearError: () => void;
}

// ── Helpers ──────────────────────────────────────────────────────────

async function fetchOrCreateUserDocument(uid: string, fallback: {
  email: string;
  displayName: string;
  photoURL: string | null;
}): Promise<User> {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (snapshot.exists()) {
    const data = snapshot.data() as User;
    // Update last active timestamp
    await updateDoc(userRef, { lastActiveAt: Date.now() });
    return { ...data, uid, lastActiveAt: Date.now() };
  }

  // First-time user — create their document
  const newUser: User = {
    uid,
    email: fallback.email,
    displayName: fallback.displayName,
    photoURL: fallback.photoURL,
    bio: '',
    createdAt: Date.now(),
    lastActiveAt: Date.now(),
    pushToken: null,
    preferences: {
      theme: 'system',
      notificationsEnabled: true,
      emailDigest: 'weekly',
      language: 'en',
    },
  };

  await setDoc(userRef, newUser);
  return newUser;
}

// ── Store ────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  error: null,

  /**
   * Initialize auth state listener. Call once at app root.
   * Returns the unsubscribe function for cleanup.
   */
  initialize: () => {
    set({ isLoading: true });

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const user = await fetchOrCreateUserDocument(firebaseUser.uid, {
            email: firebaseUser.email ?? '',
            displayName: firebaseUser.displayName ?? 'User',
            photoURL: firebaseUser.photoURL,
          });

          set({
            user,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
            error: null,
          });

          // Side effects on successful auth
          await wsManager.connect();
          registerForPushNotifications().catch(console.warn);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to load user data';
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            isInitialized: true,
            error: message,
          });
        }
      } else {
        wsManager.disconnect();
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          isInitialized: true,
          error: null,
        });
      }
    });

    return unsubscribe;
  },

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });

    try {
      await signIn(email, password);
      // Auth state listener handles the rest
    } catch (error) {
      const message = mapAuthError(error);
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  register: async (email: string, password: string, displayName: string) => {
    set({ isLoading: true, error: null });

    try {
      await signUp(email, password, displayName);
    } catch (error) {
      const message = mapAuthError(error);
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  loginWithGoogle: async (idToken: string) => {
    set({ isLoading: true, error: null });

    try {
      await signInWithGoogle(idToken);
    } catch (error) {
      const message = mapAuthError(error);
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  logout: async () => {
    set({ isLoading: true });

    try {
      wsManager.disconnect();
      await signOut();
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to sign out';
      set({ isLoading: false, error: message });
    }
  },

  updateProfile: async (updates) => {
    const { user } = get();
    if (!user) throw new Error('Not authenticated');

    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: Date.now(),
    });

    set({ user: { ...user, ...updates } });
  },

  updatePreferences: async (preferences) => {
    const { user } = get();
    if (!user) throw new Error('Not authenticated');

    const merged = { ...user.preferences, ...preferences };
    const userRef = doc(db, 'users', user.uid);

    await updateDoc(userRef, {
      preferences: merged,
      updatedAt: Date.now(),
    });

    set({ user: { ...user, preferences: merged } });
  },

  clearError: () => {
    set({ error: null });
  },
}));

// ── Error Mapping ────────────────────────────────────────────────────

function mapAuthError(error: unknown): string {
  if (!(error instanceof Error)) return 'An unexpected error occurred';

  const code = (error as { code?: string }).code;

  const errorMap: Record<string, string> = {
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/invalid-credential': 'Invalid credentials. Please try again.',
  };

  return code && errorMap[code] ? errorMap[code] : error.message;
}

export default useAuthStore;
