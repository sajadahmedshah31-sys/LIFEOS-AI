/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Role = 'user' | 'assistant';

export type ActiveModule =
  | 'dashboard'
  | 'assistant'
  | 'planner'
  | 'solver'
  | 'notes'
  | 'documents'
  | 'settings';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  isError?: boolean;
  isInterrupted?: boolean;
}

export interface AIHealthStatus {
  status: 'ok' | 'error';
  hasApiKey: boolean;
  model: string;
  rateLimiting?: {
    windowSeconds: number;
    maxRequests: number;
    scope: string;
  };
}

export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  description?: string;
  dueDate?: string; // YYYY-MM-DD
  priority: TaskPriority;
  isCompleted: boolean;
  createdAt: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  isPinned?: boolean;
  updatedAt: number;
  createdAt: number;
}

export interface ProblemCase {
  id: string;
  query: string;
  rootCause?: string;
  actionSteps: string[];
  immediateAction?: string;
  timestamp: number;
}

export type DocumentAssistMode = 'summarize' | 'polish' | 'simplify' | 'executive';

export interface DocumentDraft {
  sourceText: string;
  mode: DocumentAssistMode;
  outputText: string;
  lastUpdated: number;
}
