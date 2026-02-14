import { useEffect, useRef, useState, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  DocumentData,
  Query,
  QueryConstraint,
  Unsubscribe,
  FirestoreError,
  DocumentReference,
} from 'firebase/firestore';
import { db } from '../services/firebase';

// ── Types ────────────────────────────────────────────────────────────

interface UseRealtimeCollectionOptions {
  /** Firestore collection path */
  collectionPath: string;
  /** Query constraints (where, orderBy, limit, etc.) */
  constraints?: QueryConstraint[];
  /** Whether to activate the subscription */
  enabled?: boolean;
}

interface UseRealtimeCollectionResult<T> {
  data: T[];
  isLoading: boolean;
  error: FirestoreError | null;
  /** Force re-subscribe to the collection */
  refresh: () => void;
}

interface UseRealtimeDocOptions {
  /** Full document path (e.g., 'projects/abc123') */
  documentPath: string;
  /** Whether to activate the subscription */
  enabled?: boolean;
}

interface UseRealtimeDocResult<T> {
  data: T | null;
  isLoading: boolean;
  error: FirestoreError | null;
}

// ── useRealtimeCollection ────────────────────────────────────────────

/**
 * Subscribe to a Firestore collection in real time.
 * Automatically unsubscribes when the component unmounts or dependencies change.
 *
 * @example
 * ```tsx
 * const { data: tasks, isLoading } = useRealtimeCollection<Task>({
 *   collectionPath: 'tasks',
 *   constraints: [
 *     where('projectId', '==', projectId),
 *     orderBy('order', 'asc'),
 *   ],
 *   enabled: !!projectId,
 * });
 * ```
 */
export function useRealtimeCollection<T extends { id: string }>({
  collectionPath,
  constraints = [],
  enabled = true,
}: UseRealtimeCollectionOptions): UseRealtimeCollectionResult<T> {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<FirestoreError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const unsubscribeRef = useRef<Unsubscribe | null>(null);

  const refresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setData([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    const collectionRef = collection(db, collectionPath);
    const q = constraints.length > 0
      ? query(collectionRef, ...constraints)
      : query(collectionRef);

    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as T[];

        setData(items);
        setIsLoading(false);
      },
      (err) => {
        console.error(`[useRealtimeCollection] Error on "${collectionPath}":`, err);
        setError(err);
        setIsLoading(false);
      }
    );

    return () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
    // We serialize constraints to a string to avoid infinite re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectionPath, enabled, refreshKey, JSON.stringify(constraints.map(String))]);

  return { data, isLoading, error, refresh };
}

// ── useRealtimeDoc ───────────────────────────────────────────────────

/**
 * Subscribe to a single Firestore document in real time.
 *
 * @example
 * ```tsx
 * const { data: project, isLoading } = useRealtimeDoc<Project>({
 *   documentPath: `projects/${projectId}`,
 *   enabled: !!projectId,
 * });
 * ```
 */
export function useRealtimeDoc<T>({
  documentPath,
  enabled = true,
}: UseRealtimeDocOptions): UseRealtimeDocResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<FirestoreError | null>(null);

  const unsubscribeRef = useRef<Unsubscribe | null>(null);

  useEffect(() => {
    if (!enabled || !documentPath) {
      setData(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    const docRef = doc(db, documentPath);

    unsubscribeRef.current = onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as T);
        } else {
          setData(null);
        }
        setIsLoading(false);
      },
      (err) => {
        console.error(`[useRealtimeDoc] Error on "${documentPath}":`, err);
        setError(err);
        setIsLoading(false);
      }
    );

    return () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [documentPath, enabled]);

  return { data, isLoading, error };
}

// ── useRealtimePresence ──────────────────────────────────────────────

/**
 * Track online presence for project members via WebSocket events.
 * Returns a map of userId -> isOnline.
 */
export function usePresence(projectId: string | null): Map<string, boolean> {
  const [presenceMap, setPresenceMap] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    if (!projectId) return;

    const { wsManager } = require('../services/websocket');

    const unsubscribe = wsManager.onUserPresence(
      ({ userId, isOnline }: { userId: string; isOnline: boolean }) => {
        setPresenceMap((prev) => {
          const next = new Map(prev);
          next.set(userId, isOnline);
          return next;
        });
      }
    );

    return unsubscribe;
  }, [projectId]);

  return presenceMap;
}

export default useRealtimeCollection;
