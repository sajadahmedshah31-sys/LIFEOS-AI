/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Task, Note, TaskPriority, ChatMessage } from '../types';

export interface ToastNotice {
  id: string;
  title: string;
  message?: string;
  type?: 'success' | 'info' | 'error';
}

interface LifeOSContextType {
  tasks: Task[];
  notes: Note[];
  toasts: ToastNotice[];
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'isCompleted'>) => Task;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  editTask: (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => Note;
  updateNote: (id: string, updates: Partial<Omit<Note, 'id' | 'createdAt'>>) => void;
  togglePinNote: (id: string) => void;
  deleteNote: (id: string) => void;
  exportDataJSON: () => void;
  importDataJSON: (jsonString: string) => { success: boolean; error?: string };
  clearAllLocalData: () => void;
  showToast: (notice: Omit<ToastNotice, 'id'>) => void;
  removeToast: (id: string) => void;
  storageUsageKB: number;
}

const LifeOSContext = createContext<LifeOSContextType | undefined>(undefined);

function generateSecureId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

const INITIAL_TASKS: Task[] = [
  {
    id: 'seed-task-1',
    title: 'Review quarterly capital allocation strategy',
    description: 'Ensure reserves align with expected 6-month operational targets.',
    priority: 'high',
    dueDate: new Date().toISOString().split('T')[0],
    isCompleted: false,
    createdAt: Date.now() - 1000 * 60 * 60 * 2,
  },
  {
    id: 'seed-task-2',
    title: 'Finalize advisory board executive memo',
    description: 'Synthesize the strategic roadmap highlights into 2 pages.',
    priority: 'medium',
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    isCompleted: false,
    createdAt: Date.now() - 1000 * 60 * 60 * 5,
  },
  {
    id: 'seed-task-3',
    title: 'Morning biometric & cognitive review',
    description: 'Evaluate recovery metrics and schedule high-focus deep work block.',
    priority: 'low',
    dueDate: new Date().toISOString().split('T')[0],
    isCompleted: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 8,
  },
];

const INITIAL_NOTES: Note[] = [
  {
    id: 'seed-note-1',
    title: 'Core Principles of Asymmetric Productivity',
    content:
      '1. Protect morning cognitive surplus for creative/strategic decisions.\n' +
      '2. Batch reactive communications into a single 45-minute afternoon block.\n' +
      '3. Ruthlessly automate or eliminate low-leverage obligations.',
    category: 'Strategy',
    isPinned: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24,
  },
  {
    id: 'seed-note-2',
    title: 'Executive Communication Standard',
    content:
      'Begin every high-stakes briefing with the recommendation first (BLUF). ' +
      'Follow with 3 concrete supporting facts and a definitive request for decision.',
    category: 'Leadership',
    isPinned: false,
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    updatedAt: Date.now() - 1000 * 60 * 60 * 12,
  },
];

function isLocalStorageAvailable(): boolean {
  try {
    const testKey = '__lifeos_storage_test__';
    localStorage.setItem(testKey, testKey);
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function LifeOSProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem('lifeos_tasks_data');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (t: unknown): t is Task =>
              Boolean(
                t &&
                typeof t === 'object' &&
                'id' in t &&
                typeof (t as Task).id === 'string' &&
                'title' in t &&
                typeof (t as Task).title === 'string' &&
                'isCompleted' in t &&
                typeof (t as Task).isCompleted === 'boolean'
              )
          );
        }
      }
    } catch (e) {
      console.warn('Unable to read tasks from local storage:', e);
    }
    return INITIAL_TASKS;
  });

  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = localStorage.getItem('lifeos_notes_data');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (n: unknown): n is Note =>
              Boolean(
                n &&
                typeof n === 'object' &&
                'id' in n &&
                typeof (n as Note).id === 'string' &&
                'title' in n &&
                typeof (n as Note).title === 'string' &&
                'content' in n &&
                typeof (n as Note).content === 'string'
              )
          );
        }
      }
    } catch (e) {
      console.warn('Unable to read notes from local storage:', e);
    }
    return INITIAL_NOTES;
  });

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [storageUsageKB, setStorageUsageKB] = useState<number>(0);

  const showToast = (notice: Omit<ToastNotice, 'id'>) => {
    const id = generateSecureId('toast');
    setToasts((prev) => [...prev, { ...notice, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const calculateStorage = () => {
    try {
      if (!isLocalStorageAvailable()) return;
      let totalBytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('lifeos_')) {
          const val = localStorage.getItem(key) || '';
          totalBytes += (key.length + val.length) * 2;
        }
      }
      setStorageUsageKB(Math.round((totalBytes / 1024) * 10) / 10);
    } catch {
      setStorageUsageKB(0);
    }
  };

  // Safe sync tasks to localStorage
  useEffect(() => {
    try {
      if (isLocalStorageAvailable()) {
        localStorage.setItem('lifeos_tasks_data', JSON.stringify(tasks));
        calculateStorage();
      }
    } catch (e: unknown) {
      console.error('Failed to save tasks to localStorage:', e);
      showToast({
        title: 'Storage Warning',
        message: 'Browser storage quota exceeded or disabled. Changes may not persist.',
        type: 'error',
      });
    }
  }, [tasks]);

  // Safe sync notes to localStorage
  useEffect(() => {
    try {
      if (isLocalStorageAvailable()) {
        localStorage.setItem('lifeos_notes_data', JSON.stringify(notes));
        calculateStorage();
      }
    } catch (e: unknown) {
      console.error('Failed to save notes to localStorage:', e);
      showToast({
        title: 'Storage Warning',
        message: 'Browser storage quota exceeded or disabled. Changes may not persist.',
        type: 'error',
      });
    }
  }, [notes]);

  const addTask = (newTaskData: Omit<Task, 'id' | 'createdAt' | 'isCompleted'>) => {
    const newTask: Task = {
      ...newTaskData,
      title: newTaskData.title.trim(),
      description: newTaskData.description ? newTaskData.description.trim() : undefined,
      id: generateSecureId('task'),
      isCompleted: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
    showToast({ title: 'Task Created', message: newTask.title, type: 'success' });
    return newTask;
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextState = !t.isCompleted;
          showToast({
            title: nextState ? 'Task Completed' : 'Task Reopened',
            message: t.title,
            type: 'info',
          });
          return { ...t, isCompleted: nextState };
        }
        return t;
      })
    );
  };

  const editTask = (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return {
            ...t,
            ...updates,
            title: updates.title !== undefined ? updates.title.trim() : t.title,
            description:
              updates.description !== undefined ? updates.description.trim() : t.description,
          };
        }
        return t;
      })
    );
    showToast({ title: 'Task Updated', type: 'info' });
  };

  const deleteTask = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast({ title: 'Task Removed', message: task?.title, type: 'info' });
  };

  const addNote = (newNoteData: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newNote: Note = {
      ...newNoteData,
      title: newNoteData.title.trim(),
      content: newNoteData.content.trim(),
      category: newNoteData.category ? newNoteData.category.trim() : 'General',
      isPinned: false,
      id: generateSecureId('note'),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setNotes((prev) => [newNote, ...prev]);
    showToast({ title: 'Memo Saved', message: newNote.title, type: 'success' });
    return newNote;
  };

  const updateNote = (id: string, updates: Partial<Omit<Note, 'id' | 'createdAt'>>) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id === id) {
          return {
            ...n,
            ...updates,
            title: updates.title !== undefined ? updates.title.trim() : n.title,
            content: updates.content !== undefined ? updates.content.trim() : n.content,
            category: updates.category !== undefined ? updates.category.trim() : n.category,
            updatedAt: Date.now(),
          };
        }
        return n;
      })
    );
    showToast({ title: 'Memo Updated', type: 'info' });
  };

  const togglePinNote = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id === id) {
          const nextPinned = !n.isPinned;
          showToast({
            title: nextPinned ? 'Memo Pinned' : 'Memo Unpinned',
            message: n.title,
            type: 'info',
          });
          return { ...n, isPinned: nextPinned, updatedAt: Date.now() };
        }
        return n;
      })
    );
  };

  const deleteNote = (id: string) => {
    const note = notes.find((n) => n.id === id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    showToast({ title: 'Memo Deleted', message: note?.title, type: 'info' });
  };

  const exportDataJSON = () => {
    try {
      let chatHistory: ChatMessage[] = [];
      try {
        const rawChat = localStorage.getItem('lifeos_chat_history');
        if (rawChat) chatHistory = JSON.parse(rawChat);
      } catch {
        // ignore
      }

      const exportPayload = {
        app: 'LIFEOS AI',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        tasks,
        notes,
        chatHistory,
      };

      const dataBlob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lifeos-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast({ title: 'Export Generated', message: 'Backup JSON downloaded', type: 'success' });
    } catch {
      showToast({ title: 'Export Failed', message: 'Could not serialize backup data', type: 'error' });
    }
  };

  // Transactional JSON Backup Validator & Importer
  const importDataJSON = (jsonString: string): { success: boolean; error?: string } => {
    try {
      if (!jsonString || typeof jsonString !== 'string') {
        throw new Error('Empty or invalid file payload provided.');
      }

      const data = JSON.parse(jsonString);

      if (!data || typeof data !== 'object') {
        throw new Error('Root JSON structure must be a valid object.');
      }

      // Validate Tasks
      const validatedTasks: Task[] = [];
      if ('tasks' in data) {
        if (!Array.isArray(data.tasks)) {
          throw new Error('Field "tasks" in backup is not a valid list.');
        }

        const validPriorities = new Set(['low', 'medium', 'high']);
        for (let i = 0; i < data.tasks.length; i++) {
          const t = data.tasks[i];
          if (!t || typeof t !== 'object') {
            throw new Error(`Task at index ${i} is not a valid object.`);
          }
          if (typeof t.id !== 'string' || !t.id.trim()) {
            throw new Error(`Task at index ${i} is missing a valid id.`);
          }
          if (typeof t.title !== 'string' || !t.title.trim()) {
            throw new Error(`Task at index ${i} has an empty or missing title.`);
          }
          if (typeof t.isCompleted !== 'boolean') {
            throw new Error(`Task "${t.title}" must have a boolean isCompleted property.`);
          }
          const priority = validPriorities.has(t.priority) ? t.priority : 'medium';
          const createdAt = typeof t.createdAt === 'number' && !isNaN(t.createdAt) ? t.createdAt : Date.now();

          validatedTasks.push({
            id: t.id.trim(),
            title: t.title.trim(),
            description: typeof t.description === 'string' ? t.description.trim() : undefined,
            dueDate: typeof t.dueDate === 'string' ? t.dueDate.trim() : undefined,
            priority: priority as TaskPriority,
            isCompleted: t.isCompleted,
            createdAt,
          });
        }
      }

      // Validate Notes
      const validatedNotes: Note[] = [];
      if ('notes' in data) {
        if (!Array.isArray(data.notes)) {
          throw new Error('Field "notes" in backup is not a valid list.');
        }

        for (let i = 0; i < data.notes.length; i++) {
          const n = data.notes[i];
          if (!n || typeof n !== 'object') {
            throw new Error(`Memo at index ${i} is not a valid object.`);
          }
          if (typeof n.id !== 'string' || !n.id.trim()) {
            throw new Error(`Memo at index ${i} is missing a valid id.`);
          }
          if (typeof n.title !== 'string' || !n.title.trim()) {
            throw new Error(`Memo at index ${i} has an empty or missing title.`);
          }
          if (typeof n.content !== 'string') {
            throw new Error(`Memo "${n.title}" has invalid content.`);
          }
          const category = typeof n.category === 'string' && n.category.trim() ? n.category.trim() : 'General';
          const createdAt = typeof n.createdAt === 'number' && !isNaN(n.createdAt) ? n.createdAt : Date.now();
          const updatedAt = typeof n.updatedAt === 'number' && !isNaN(n.updatedAt) ? n.updatedAt : createdAt;
          const isPinned = Boolean(n.isPinned);

          validatedNotes.push({
            id: n.id.trim(),
            title: n.title.trim(),
            content: n.content.trim(),
            category,
            isPinned,
            createdAt,
            updatedAt,
          });
        }
      }

      // Validate Chat History if present
      let validatedChat: ChatMessage[] | null = null;
      if ('chatHistory' in data && Array.isArray(data.chatHistory)) {
        validatedChat = data.chatHistory.filter(
          (m: unknown) =>
            m &&
            typeof m === 'object' &&
            'id' in m &&
            'role' in m &&
            'content' in m
        );
      }

      // Atomic Update: Apply only after complete verification passes
      if ('tasks' in data) {
        setTasks(validatedTasks);
      }
      if ('notes' in data) {
        setNotes(validatedNotes);
      }
      if (validatedChat) {
        try {
          localStorage.setItem('lifeos_chat_history', JSON.stringify(validatedChat));
        } catch {
          // ignore chat history localstorage failure
        }
      }

      const importSummary = `${validatedTasks.length} tasks and ${validatedNotes.length} memos restored.`;
      showToast({
        title: 'Restore Complete',
        message: importSummary,
        type: 'success',
      });
      return { success: true };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Invalid backup format.';
      showToast({
        title: 'Import Rejected',
        message: errorMsg,
        type: 'error',
      });
      return { success: false, error: errorMsg };
    }
  };

  const clearAllLocalData = () => {
    setTasks([]);
    setNotes([]);
    try {
      localStorage.setItem('lifeos_tasks_data', JSON.stringify([]));
      localStorage.setItem('lifeos_notes_data', JSON.stringify([]));
      localStorage.removeItem('lifeos_chat_history');
    } catch {
      // ignore
    }
    showToast({
      title: 'Local Storage Cleared',
      message: 'All tasks, notes, and conversations have been wiped.',
      type: 'info',
    });
  };

  return (
    <LifeOSContext.Provider
      value={{
        tasks,
        notes,
        toasts,
        addTask,
        toggleTask,
        deleteTask,
        editTask,
        addNote,
        updateNote,
        togglePinNote,
        deleteNote,
        exportDataJSON,
        importDataJSON,
        clearAllLocalData,
        showToast,
        removeToast,
        storageUsageKB,
      }}
    >
      {children}
    </LifeOSContext.Provider>
  );
}

export function useLifeOS() {
  const context = useContext(LifeOSContext);
  if (!context) {
    throw new Error('useLifeOS must be used within a LifeOSProvider');
  }
  return context;
}
