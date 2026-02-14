import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  writeBatch,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db, getCurrentUser } from '../services/firebase';
import { wsManager } from '../services/websocket';
import type { Task, Column, TaskStatus, TaskPriority } from '../types';

// ── Types ────────────────────────────────────────────────────────────

interface TaskFilters {
  assigneeId: string | null;
  priority: TaskPriority | null;
  tags: string[];
  searchQuery: string;
}

interface TaskState {
  tasks: Task[];
  columns: Column[];
  activeProjectId: string | null;
  isLoading: boolean;
  error: string | null;
  filters: TaskFilters;

  // Computed
  getTasksByColumn: (columnId: string) => Task[];
  getTaskById: (taskId: string) => Task | undefined;
  getFilteredTasks: (columnId: string) => Task[];

  // Actions
  setActiveProject: (projectId: string) => void;
  fetchTasks: (projectId: string) => Promise<void>;
  fetchColumns: (projectId: string) => Promise<void>;
  subscribeToTasks: (projectId: string) => Unsubscribe;
  createTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>) => Promise<string>;
  updateTask: (taskId: string, changes: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  moveTask: (taskId: string, toColumnId: string, newOrder: number) => Promise<void>;
  reorderTasks: (columnId: string, taskIds: string[]) => Promise<void>;
  setFilters: (filters: Partial<TaskFilters>) => void;
  clearFilters: () => void;
  reset: () => void;
}

// ── Default State ────────────────────────────────────────────────────

const defaultFilters: TaskFilters = {
  assigneeId: null,
  priority: null,
  tags: [],
  searchQuery: '',
};

// ── Store ────────────────────────────────────────────────────────────

export const useTaskStore = create<TaskState>()(
  subscribeWithSelector((set, get) => ({
    tasks: [],
    columns: [],
    activeProjectId: null,
    isLoading: false,
    error: null,
    filters: { ...defaultFilters },

    // ── Computed ──────────────────────────────────────────────────

    getTasksByColumn: (columnId: string) => {
      return get()
        .tasks.filter((t) => t.columnId === columnId)
        .sort((a, b) => a.order - b.order);
    },

    getTaskById: (taskId: string) => {
      return get().tasks.find((t) => t.id === taskId);
    },

    getFilteredTasks: (columnId: string) => {
      const { tasks, filters } = get();
      let filtered = tasks.filter((t) => t.columnId === columnId);

      if (filters.assigneeId) {
        filtered = filtered.filter((t) => t.assigneeIds.includes(filters.assigneeId!));
      }

      if (filters.priority) {
        filtered = filtered.filter((t) => t.priority === filters.priority);
      }

      if (filters.tags.length > 0) {
        filtered = filtered.filter((t) =>
          filters.tags.some((tag) => t.tags.includes(tag))
        );
      }

      if (filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
        );
      }

      return filtered.sort((a, b) => a.order - b.order);
    },

    // ── Actions ──────────────────────────────────────────────────

    setActiveProject: (projectId: string) => {
      set({ activeProjectId: projectId });
    },

    fetchTasks: async (projectId: string) => {
      set({ isLoading: true, error: null });

      try {
        const tasksRef = collection(db, 'tasks');
        const q = query(
          tasksRef,
          where('projectId', '==', projectId),
          orderBy('order', 'asc')
        );

        const snapshot = await getDocs(q);
        const tasks = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Task[];

        set({ tasks, isLoading: false });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to fetch tasks';
        set({ error: message, isLoading: false });
        console.error('[TaskStore] fetchTasks error:', error);
      }
    },

    fetchColumns: async (projectId: string) => {
      try {
        const columnsRef = collection(db, 'projects', projectId, 'columns');
        const q = query(columnsRef, orderBy('order', 'asc'));
        const snapshot = await getDocs(q);

        const columns = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Column[];

        set({ columns });
      } catch (error) {
        console.error('[TaskStore] fetchColumns error:', error);
      }
    },

    subscribeToTasks: (projectId: string) => {
      const tasksRef = collection(db, 'tasks');
      const q = query(
        tasksRef,
        where('projectId', '==', projectId),
        orderBy('order', 'asc')
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const tasks = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as Task[];

          set({ tasks });
        },
        (error) => {
          console.error('[TaskStore] Realtime subscription error:', error);
          set({ error: error.message });
        }
      );

      return unsubscribe;
    },

    createTask: async (taskData) => {
      const user = getCurrentUser();
      if (!user) throw new Error('User not authenticated');

      const { tasks } = get();
      const columnTasks = tasks.filter((t) => t.columnId === taskData.columnId);
      const maxOrder = columnTasks.length > 0
        ? Math.max(...columnTasks.map((t) => t.order))
        : 0;

      const newTask = {
        ...taskData,
        createdBy: user.uid,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        order: maxOrder + 1,
      };

      const tasksRef = collection(db, 'tasks');
      const docRef = await addDoc(tasksRef, newTask);

      return docRef.id;
    },

    updateTask: async (taskId: string, changes: Partial<Task>) => {
      const taskRef = doc(db, 'tasks', taskId);

      await updateDoc(taskRef, {
        ...changes,
        updatedAt: Date.now(),
      });

      // Optimistic update
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === taskId ? { ...t, ...changes, updatedAt: Date.now() } : t
        ),
      }));

      wsManager.emitTaskUpdated(taskId, changes);
    },

    deleteTask: async (taskId: string) => {
      const taskRef = doc(db, 'tasks', taskId);
      await deleteDoc(taskRef);

      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== taskId),
      }));
    },

    moveTask: async (taskId: string, toColumnId: string, newOrder: number) => {
      const task = get().getTaskById(taskId);
      if (!task) return;

      const fromColumnId = task.columnId;

      // Optimistic update
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === taskId
            ? { ...t, columnId: toColumnId, order: newOrder, updatedAt: Date.now() }
            : t
        ),
      }));

      // Persist to Firestore
      const taskRef = doc(db, 'tasks', taskId);
      await updateDoc(taskRef, {
        columnId: toColumnId,
        order: newOrder,
        updatedAt: Date.now(),
      });

      // Broadcast via WebSocket
      const user = getCurrentUser();
      wsManager.emitTaskMoved({
        taskId,
        fromColumnId,
        toColumnId,
        newOrder,
        movedBy: user?.uid ?? '',
      });
    },

    reorderTasks: async (columnId: string, taskIds: string[]) => {
      const batch = writeBatch(db);

      taskIds.forEach((id, index) => {
        const taskRef = doc(db, 'tasks', id);
        batch.update(taskRef, { order: index, updatedAt: Date.now() });
      });

      // Optimistic update
      set((state) => ({
        tasks: state.tasks.map((t) => {
          const newIndex = taskIds.indexOf(t.id);
          if (newIndex !== -1 && t.columnId === columnId) {
            return { ...t, order: newIndex };
          }
          return t;
        }),
      }));

      await batch.commit();
    },

    setFilters: (newFilters: Partial<TaskFilters>) => {
      set((state) => ({
        filters: { ...state.filters, ...newFilters },
      }));
    },

    clearFilters: () => {
      set({ filters: { ...defaultFilters } });
    },

    reset: () => {
      set({
        tasks: [],
        columns: [],
        activeProjectId: null,
        isLoading: false,
        error: null,
        filters: { ...defaultFilters },
      });
    },
  }))
);

export default useTaskStore;
