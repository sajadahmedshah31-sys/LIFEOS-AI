/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Plus,
  FileText,
  Lightbulb,
  FileEdit,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { ActiveModule } from '../../types';
import { useLifeOS } from '../../context/LifeOSContext';

interface DashboardViewProps {
  onNavigate: (module: ActiveModule) => void;
  onInitiateAIChat?: (prompt: string) => void;
}

export function DashboardView({ onNavigate, onInitiateAIChat }: DashboardViewProps) {
  const { tasks, notes, toggleTask, storageUsageKB } = useLifeOS();
  const [quickPrompt, setQuickPrompt] = useState('');

  const completedTasks = tasks.filter((t) => t.isCompleted);
  const pendingTasks = tasks.filter((t) => !t.isCompleted);
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  const hour = new Date().getHours();
  const timeGreeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) {
      onNavigate('assistant');
      return;
    }
    if (onInitiateAIChat) {
      onInitiateAIChat(quickPrompt);
    }
    onNavigate('assistant');
  };

  return (
    <div className="space-y-5 sm:space-y-6 lg:space-y-8 max-w-6xl mx-auto pb-12">
      {/* Editorial Welcome Banner */}
      <section className="relative rounded-2xl p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-[#FFFFFF] via-[#FAF6EE] to-[#F3ECDE] border border-[#E8E4DC] shadow-sm overflow-hidden">
        {/* Subtle warm ambient highlight */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-b from-[#C5A059]/10 to-transparent rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0E8D8] border border-[#C5A059]/30 text-[#8C6D2B] text-xs font-mono uppercase tracking-widest mb-2 font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
            Your Daily Overview
          </div>

          <h2 className="text-xl sm:text-2xl lg:text-3xl font-display font-bold text-[#20242C] tracking-wide leading-tight">
            {timeGreeting}. <span className="text-[#8C6D2B] font-sans font-normal">Focus on what matters most.</span>
          </h2>

          <p className="mt-1.5 text-xs sm:text-sm text-[#687080] leading-relaxed max-w-2xl font-sans">
            Your personal intelligence assistant is ready. Review high-priority decisions,
            deconstruct challenges, and coordinate your daily execution in calm clarity.
          </p>

          {/* Quick AI Search/Chat Bar */}
          <form onSubmit={handlePromptSubmit} className="mt-4 sm:mt-5 flex flex-col sm:flex-row gap-2 max-w-xl w-full min-w-0">
            <div className="relative flex-1 min-w-0">
              <Bot className="w-4 h-4 text-[#C5A059] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask AI about your next priority..."
                className="w-full min-w-0 bg-white border border-[#E8E4DC] focus:border-[#C5A059] focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none transition-all shadow-xs min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs sm:text-sm transition-all shadow-sm shadow-[#C5A059]/20 cursor-pointer min-h-[44px] shrink-0 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
            >
              <span>Consult AI</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Metrics & Performance Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1 */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#687080] text-xs">
            <span className="font-mono uppercase tracking-wider text-[10px] font-semibold">Your Tasks</span>
            <CalendarCheck className="w-4 h-4 text-[#C5A059]" />
          </div>
          <div className="mt-2.5">
            <span className="text-xl sm:text-2xl font-bold font-display text-[#20242C]">{pendingTasks.length}</span>
            <span className="text-xs text-[#687080] ml-1.5">pending</span>
          </div>
          <div className="mt-2 text-[11px] text-[#687080] flex items-center justify-between">
            <span>Progress</span>
            <span className="font-mono text-[#8C6D2B] font-semibold">
              {tasks.length === 0 ? 'No tasks yet' : `${completionRate}% done`}
            </span>
          </div>
          <div className="w-full bg-[#F0ECE4] h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className="bg-gradient-to-r from-[#C5A059] to-[#D4AF37] h-full rounded-full transition-all duration-500"
              style={{ width: `${tasks.length === 0 ? 0 : completionRate}%` }}
            />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#687080] text-xs">
            <span className="font-mono uppercase tracking-wider text-[10px] font-semibold">Saved Notes</span>
            <FileText className="w-4 h-4 text-[#C5A059]" />
          </div>
          <div className="mt-2.5">
            <span className="text-xl sm:text-2xl font-bold font-display text-[#20242C]">{notes.length}</span>
            <span className="text-xs text-[#687080] ml-1.5">saved notes</span>
          </div>
          <div className="mt-2.5 text-[11px] text-[#687080] flex items-center justify-between">
            <span>Storage</span>
            <span className="text-emerald-700 font-mono font-medium">Stored in Browser</span>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#687080] text-xs">
            <span className="font-mono uppercase tracking-wider text-[10px] font-semibold">AI Model</span>
            <Bot className="w-4 h-4 text-[#C5A059]" />
          </div>
          <div className="mt-2.5">
            <span className="text-xs sm:text-sm font-bold font-mono text-[#8C6D2B] break-words">gemini-3.1-flash-lite</span>
          </div>
          <div className="mt-2.5 text-[11px] text-[#687080] flex items-center justify-between">
            <span>Performance</span>
            <span className="text-emerald-700 font-mono font-medium">Live AI Responses</span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#687080] text-xs">
            <span className="font-mono uppercase tracking-wider text-[10px] font-semibold">Storage Used</span>
            <ShieldCheck className="w-4 h-4 text-[#C5A059]" />
          </div>
          <div className="mt-2.5">
            <span className="text-xl sm:text-2xl font-bold font-display text-[#20242C]">{storageUsageKB}</span>
            <span className="text-xs text-[#687080] ml-1.5">KB</span>
          </div>
          <div className="mt-2.5 text-[11px] text-[#687080] flex items-center justify-between">
            <span>Mode</span>
            <span className="text-[#20242C] font-mono font-medium">Browser Local Storage</span>
          </div>
        </div>
      </section>

      {/* Main Grid: Priority Agenda & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Left 2 Cols: Priority Agenda */}
        <section className="lg:col-span-2 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#20242C] tracking-wide font-display">
                Today's Priorities
              </h3>
              <p className="text-xs text-[#687080]">Tasks requiring attention</p>
            </div>
            <button
              onClick={() => onNavigate('planner')}
              className="text-xs text-[#8C6D2B] hover:text-[#20242C] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-[#C5A059] p-1 rounded-md"
            >
              <span>Open Planner</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {tasks.length === 0 ? (
              <div className="p-7 rounded-xl bg-white border border-[#E8E4DC] text-center shadow-xs">
                <CalendarCheck className="w-7 h-7 text-[#C5A059] mx-auto mb-2 opacity-80" />
                <p className="text-sm font-semibold text-[#20242C]">Nothing on your agenda yet.</p>
                <p className="text-xs text-[#687080] mt-1">
                  Add a task to start organizing your day.
                </p>
                <button
                  onClick={() => onNavigate('planner')}
                  className="mt-3.5 px-3.5 py-2 rounded-lg bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E8DFC8] transition-colors min-h-[44px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add New Task
                </button>
              </div>
            ) : pendingTasks.length === 0 ? (
              <div className="p-7 rounded-xl bg-white border border-[#E8E4DC] text-center shadow-xs">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto mb-2 opacity-80" />
                <p className="text-sm font-semibold text-[#20242C]">All tasks completed.</p>
                <p className="text-xs text-[#687080] mt-1">
                  Enjoy the progress or plan your next milestone.
                </p>
                <button
                  onClick={() => onNavigate('planner')}
                  className="mt-3.5 px-3.5 py-2 rounded-lg bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E8DFC8] transition-colors min-h-[44px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add New Task
                </button>
              </div>
            ) : (
              pendingTasks.slice(0, 4).map((task) => (
                <div
                  key={task.id}
                  className="group p-3 sm:p-3.5 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all flex items-start justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      onClick={() => toggleTask(task.id)}
                      className="mt-0.5 text-[#A0A6B2] hover:text-[#C5A059] transition-colors cursor-pointer shrink-0 min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md"
                      aria-label={`Mark task ${task.title} as completed`}
                    >
                      <Circle className="w-4.5 h-4.5" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-[#687080] truncate mt-0.5 font-sans">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                        task.priority === 'high'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : task.priority === 'medium'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {task.priority}
                    </span>
                    {task.dueDate && (
                      <span className="text-[11px] font-mono text-[#687080] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#A0A6B2]" />
                        {task.dueDate}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right Col: Quick Executive Tools */}
        <section className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#20242C] tracking-wide font-display">
              Executive Workspaces
            </h3>
            <p className="text-xs text-[#687080]">Direct shortcuts to specialized engines</p>
          </div>

          <div className="space-y-2">
            {/* AI Assistant */}
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all cursor-pointer flex items-center justify-between group shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none min-h-[46px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059] shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                      AI Assistant
                    </h4>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#FAF9F6] text-[#8C6D2B] border border-[#E8E4DC] font-bold">
                      Chat AI
                    </span>
                  </div>
                  <p className="text-[11px] text-[#687080] truncate">Live conversational partner</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </button>

            {/* Smart Planner */}
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all cursor-pointer flex items-center justify-between group shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none min-h-[46px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#FAF7F0] border border-[#DCD5C6] flex items-center justify-center text-[#7A5B20] shrink-0">
                  <CalendarCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                      Smart Planner
                    </h4>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#FAF9F6] text-[#7A5B20] border border-[#E8E4DC] font-bold">
                      To-Dos
                    </span>
                  </div>
                  <p className="text-[11px] text-[#687080] truncate">Daily agendas & priorities</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </button>

            {/* Problem Solver */}
            <button
              type="button"
              onClick={() => onNavigate('solver')}
              className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all cursor-pointer flex items-center justify-between group shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none min-h-[46px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F5EEDB] border border-[#C5A059]/40 flex items-center justify-center text-[#8C6D2B] shrink-0">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                      Problem Solver
                    </h4>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#FAF9F6] text-[#8C6D2B] border border-[#E8E4DC] font-bold">
                      Decide
                    </span>
                  </div>
                  <p className="text-[11px] text-[#687080] truncate">3-step dilemma resolution</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </button>

            {/* Smart Notes */}
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all cursor-pointer flex items-center justify-between group shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none min-h-[46px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F7F4EE] border border-[#E0D8C8] flex items-center justify-center text-[#5C6470] shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                      Smart Notes
                    </h4>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#FAF9F6] text-[#687080] border border-[#E8E4DC] font-bold">
                      Vault
                    </span>
                  </div>
                  <p className="text-[11px] text-[#687080] truncate">{notes.length} saved reference memos</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </button>

            {/* Document Studio */}
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50 transition-all cursor-pointer flex items-center justify-between group shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none min-h-[46px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#FAF5EB] border border-[#E2D8C3] flex items-center justify-center text-[#8C6D2B] shrink-0">
                  <FileEdit className="w-4 h-4" />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors truncate">
                      Document Studio
                    </h4>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#FAF9F6] text-[#8C6D2B] border border-[#E8E4DC] font-bold">
                      Editor
                    </span>
                  </div>
                  <p className="text-[11px] text-[#687080] truncate">Summarize, elevate & polish</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </button>
          </div>
        </section>
      </div>

      {/* Recent Notes Preview Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#20242C] tracking-wide font-display">
              Recent Knowledge Memos
            </h3>
            <p className="text-xs text-[#687080]">Latest active reference notes</p>
          </div>
          <button
            onClick={() => onNavigate('notes')}
            className="text-xs text-[#8C6D2B] hover:text-[#20242C] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none p-1 rounded-md"
          >
            <span>View All Notes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notes.slice(0, 2).map((note) => (
            <button
              type="button"
              key={note.id}
              onClick={() => onNavigate('notes')}
              className="w-full text-left p-4 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/40 transition-all cursor-pointer flex flex-col justify-between shadow-xs focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/30 font-bold">
                    {note.category}
                  </span>
                  <span className="text-[10px] text-[#687080] font-mono">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-[#20242C] mb-1.5">{note.title}</h4>
                <p className="text-xs text-[#687080] line-clamp-2 leading-relaxed">
                  {note.content}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-[#F0ECE4] text-[11px] text-[#687080] flex items-center justify-between">
                <span>Click to view & edit</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#A0A6B2]" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
