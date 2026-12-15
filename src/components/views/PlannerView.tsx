/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  CalendarCheck,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Trash2,
  Edit2,
  Search,
  X,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { Task, TaskPriority } from '../../types';
import { useLifeOS } from '../../context/LifeOSContext';

type FilterType = 'all' | 'pending' | 'high' | 'completed';

export function PlannerView() {
  const { tasks, addTask, toggleTask, editTask, deleteTask } = useLifeOS();
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Check if form has unsaved modifications
  const isFormDirty = () => {
    if (taskToEdit) {
      return (
        title !== taskToEdit.title ||
        description !== (taskToEdit.description || '') ||
        priority !== taskToEdit.priority ||
        dueDate !== (taskToEdit.dueDate || '')
      );
    }
    return Boolean(title.trim() || description.trim());
  };

  const handleModalCloseAttempt = () => {
    if (isFormDirty()) {
      setShowDiscardConfirm(true);
    } else {
      setIsModalOpen(false);
    }
  };

  const forceCloseModal = () => {
    setShowDiscardConfirm(false);
    setIsModalOpen(false);
    setValidationError(null);
  };

  // Filtering & Search
  const filteredTasks = tasks.filter((task) => {
    if (filter === 'pending' && task.isCompleted) return false;
    if (filter === 'completed' && !task.isCompleted) return false;
    if (filter === 'high' && (task.priority !== 'high' || task.isCompleted)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description && task.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const openNewTaskModal = () => {
    setTaskToEdit(null);
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate(new Date().toISOString().split('T')[0]);
    setValidationError(null);
    setIsModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setTaskToEdit(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setPriority(task.priority);
    setDueDate(task.dueDate || new Date().toISOString().split('T')[0]);
    setValidationError(null);
    setIsModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError('Task title cannot be empty.');
      return;
    }

    if (trimmedTitle.length > 150) {
      setValidationError('Task title cannot exceed 150 characters.');
      return;
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length > 1000) {
      setValidationError('Task description cannot exceed 1000 characters.');
      return;
    }

    if (taskToEdit) {
      editTask(taskToEdit.id, {
        title: trimmedTitle,
        description: trimmedDesc || undefined,
        priority,
        dueDate: dueDate || undefined,
      });
    } else {
      addTask({
        title: trimmedTitle,
        description: trimmedDesc || undefined,
        priority,
        dueDate: dueDate || undefined,
      });
    }

    setIsModalOpen(false);
  };

  const confirmDelete = () => {
    if (taskToDelete) {
      deleteTask(taskToDelete);
      setTaskToDelete(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header and Action Ribbon */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E8E4DC]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold font-display text-[#20242C] tracking-wide">
              Smart Planner
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] text-[#7A5B20] border border-[#E8E4DC] font-bold">
              To-Dos & Agenda
            </span>
          </div>
          <p className="text-xs text-[#687080] mt-0.5 font-sans">
            Schedule high-leverage deliverables, organize deadlines, and track execution.
          </p>
        </div>

        <button
          onClick={openNewTaskModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs tracking-wide shadow-sm shadow-[#C5A059]/20 cursor-pointer transition-colors shrink-0 min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>New Strategic Task</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: 'all', label: 'All Tasks', count: tasks.length },
              { id: 'pending', label: 'Pending', count: tasks.filter((t) => !t.isCompleted).length },
              { id: 'high', label: 'High Leverage', count: tasks.filter((t) => t.priority === 'high' && !t.isCompleted).length },
              { id: 'completed', label: 'Completed', count: tasks.filter((t) => t.isCompleted).length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer min-h-[40px] flex items-center ${
                filter === tab.id
                  ? 'bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 shadow-xs'
                  : 'text-[#687080] hover:text-[#20242C] hover:bg-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className="ml-1.5 font-mono text-[10px] text-[#8C94A4]">({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8C94A4] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full bg-white border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl pl-9 pr-3 py-2 text-xs text-[#20242C] placeholder-[#8C94A4] focus:outline-none shadow-xs"
          />
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-[#E8E4DC] text-center shadow-xs">
            <CalendarCheck className="w-10 h-10 text-[#C4BCAB] mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#20242C]">No tasks in this view</h3>
            <p className="text-xs text-[#687080] max-w-sm mx-auto mt-1">
              Create a task or clear filters to review your active roadmap.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`group p-4 rounded-xl border transition-all flex items-start justify-between gap-4 ${
                task.isCompleted
                  ? 'bg-[#FAF9F6]/80 border-[#F0ECE4] opacity-65'
                  : 'bg-white hover:bg-[#FAF9F6] border-[#E8E4DC] hover:border-[#C5A059]/50 shadow-xs'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <button
                  onClick={() => toggleTask(task.id)}
                  className="mt-0.5 text-[#A0A6B2] hover:text-[#C5A059] transition-colors cursor-pointer shrink-0 p-1"
                  aria-label={task.isCompleted ? 'Mark incomplete' : 'Mark completed'}
                >
                  {task.isCompleted ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#A0A6B2] hover:text-[#C5A059]" />
                  )}
                </button>

                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold transition-colors break-words ${
                      task.isCompleted
                        ? 'line-through text-[#8C94A4]'
                        : 'text-[#20242C] group-hover:text-[#8C6D2B]'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="text-xs text-[#687080] mt-1 leading-relaxed whitespace-pre-wrap font-sans break-words">
                      {task.description}
                    </p>
                  )}
                  <div className="flex items-center flex-wrap gap-2.5 mt-2 text-[11px] text-[#687080] font-mono">
                    {task.dueDate && (
                      <span className="flex items-center gap-1 text-[#687080]">
                        <Clock className="w-3 h-3 text-[#A0A6B2]" />
                        Due {task.dueDate}
                      </span>
                    )}
                    <span
                      className={`uppercase text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        task.priority === 'high'
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : task.priority === 'medium'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 shrink-0 opacity-80 sm:opacity-70 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openEditTaskModal(task)}
                  className="p-2 rounded-lg text-[#8C94A4] hover:text-[#C5A059] hover:bg-[#FAF9F6] transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                  title="Edit task"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setTaskToDelete(task.id)}
                  className="p-2 rounded-lg text-[#8C94A4] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                  title="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Task Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs"
            onClick={handleModalCloseAttempt}
          />

          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-6 z-10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E4DC]">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#C5A059]" />
                <h3 className="text-base font-bold font-display text-[#20242C]">
                  {taskToEdit ? 'Edit Strategic Task' : 'Create Strategic Task'}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleModalCloseAttempt}
                className="text-[#687080] hover:text-[#20242C] p-2 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {validationError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{validationError}</span>
              </div>
            )}

            <form onSubmit={handleSaveTask} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-mono uppercase text-[#485060] font-bold">
                    Task Title *
                  </label>
                  <span className="text-[10px] font-mono text-[#8C94A4]">
                    {title.length}/150
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="e.g. Synthesize portfolio quarterly allocation memo"
                  className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3.5 py-2.5 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-mono uppercase text-[#485060] font-bold">
                    Context / Notes (Optional)
                  </label>
                  <span className="text-[10px] font-mono text-[#8C94A4]">
                    {description.length}/1000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add actionable sub-points, stakeholders, or key criteria..."
                  className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl p-3 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none resize-none font-sans"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-[#485060] mb-1 font-bold">
                    Priority Tier
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3 py-2 text-sm text-[#20242C] focus:outline-none cursor-pointer"
                  >
                    <option value="high">High Leverage</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Standard / Routine</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-[#485060] mb-1 font-bold">
                    Target Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3 py-2 text-sm text-[#20242C] focus:outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8E4DC] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleModalCloseAttempt}
                  className="px-4 py-2 rounded-xl text-xs text-[#687080] hover:text-[#20242C] cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs shadow-sm shadow-[#C5A059]/20 cursor-pointer transition-colors min-h-[44px]"
                >
                  {taskToEdit ? 'Save Changes' : 'Add Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discard Confirmation Alert */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/50 backdrop-blur-xs"
            onClick={() => setShowDiscardConfirm(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-5 z-20 space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#20242C]">Discard Unsaved Changes?</h3>
            </div>
            <p className="text-xs text-[#687080] leading-relaxed">
              You have unsaved edits in this task form. Closing will discard these modifications.
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#687080] hover:text-[#20242C] cursor-pointer"
              >
                Continue Editing
              </button>
              <button
                type="button"
                onClick={forceCloseModal}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs cursor-pointer transition-colors"
              >
                Discard & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {taskToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs"
            onClick={() => setTaskToDelete(null)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-5 z-10 space-y-3">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#20242C]">Delete Task</h3>
            </div>
            <p className="text-xs text-[#687080] leading-relaxed">
              Are you sure you want to remove this task? This action is permanent.
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setTaskToDelete(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#687080] hover:text-[#20242C] cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs cursor-pointer transition-colors min-h-[44px]"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
