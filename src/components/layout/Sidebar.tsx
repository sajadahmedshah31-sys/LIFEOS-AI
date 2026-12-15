/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  LayoutDashboard,
  Bot,
  CalendarCheck,
  Lightbulb,
  FileText,
  FileEdit,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ActiveModule } from '../../types';
import { useLifeOS } from '../../context/LifeOSContext';

export interface NavigationItem {
  id: ActiveModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tagline: string;
  categoryBadge: string;
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    tagline: 'Daily cockpit & priorities',
    categoryBadge: 'Pulse',
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    icon: Bot,
    tagline: 'Live chat & analysis',
    categoryBadge: 'Chat AI',
  },
  {
    id: 'planner',
    label: 'Smart Planner',
    icon: CalendarCheck,
    tagline: 'Tasks, agendas & deadlines',
    categoryBadge: 'To-Dos',
  },
  {
    id: 'solver',
    label: 'Problem Solver',
    icon: Lightbulb,
    tagline: 'Step-by-step dilemmas',
    categoryBadge: 'Decide',
  },
  {
    id: 'notes',
    label: 'Smart Notes',
    icon: FileText,
    tagline: 'Memos & knowledge vault',
    categoryBadge: 'Notes',
  },
  {
    id: 'documents',
    label: 'Document Studio',
    icon: FileEdit,
    tagline: 'Draft, summarize & polish',
    categoryBadge: 'Editor',
  },
  {
    id: 'settings',
    label: 'Settings & Data',
    icon: SettingsIcon,
    tagline: 'Storage & backup governance',
    categoryBadge: 'System',
  },
];

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
}

export function Sidebar({ activeModule, onSelectModule }: SidebarProps) {
  const { tasks, storageUsageKB } = useLifeOS();
  const pendingTasksCount = tasks.filter((t) => !t.isCompleted).length;

  return (
    <aside className="hidden md:flex flex-col w-64 lg:w-72 bg-[#FAF9F6] border-r border-[#E8E4DC] shrink-0 sticky top-0 h-screen select-none z-30">
      {/* Brand Header */}
      <div className="p-6 border-b border-[#E8E4DC] bg-[#FAF9F6]">
        <div className="flex items-center gap-3.5">
          <div className="relative w-10 h-10 rounded-xl bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center shadow-xs">
            <div className="w-5 h-5 relative flex items-center justify-center">
              <span className="absolute inset-0 rotate-45 border border-[#C5A059]/50 rounded-sm" />
              <Sparkles className="w-3.5 h-3.5 text-[#C5A059] relative z-10" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display tracking-[0.16em] text-sm font-bold text-[#20242C] uppercase">
                LIFE<span className="text-[#C5A059]">OS</span>
              </span>
              <span className="text-[9px] font-mono tracking-widest px-1.5 py-0.5 rounded bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/30 uppercase font-bold">
                AI
              </span>
            </div>
            <p className="text-[11px] text-[#687080] tracking-wide font-sans mt-0.5">
              Ivory Executive Suite
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-5 px-3 space-y-6 overflow-y-auto">
        <div>
          <div className="px-3 mb-2 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#687080] uppercase font-mono">
            <span>Workspaces</span>
            {pendingTasksCount > 0 && (
              <span className="text-[#8C6D2B] font-mono font-bold">{pendingTasksCount} tasks open</span>
            )}
          </div>
          <nav className="space-y-1">
            {NAVIGATION_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectModule(item.id)}
                  className={`w-full group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all text-left ${
                    isActive
                      ? 'bg-[#F0E8D8] text-[#20242C] font-semibold border border-[#C5A059]/40 shadow-xs'
                      : 'text-[#485060] hover:text-[#20242C] hover:bg-white/80 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-[#FFFFFF] text-[#C5A059] shadow-xs'
                          : 'text-[#687080] group-hover:text-[#20242C] group-hover:bg-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium leading-tight">{item.label}</p>
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                            isActive
                              ? 'bg-white text-[#8C6D2B] border-[#C5A059]/40'
                              : 'bg-[#FAF9F6] text-[#687080] border-[#E8E4DC]'
                          }`}
                        >
                          {item.categoryBadge}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#687080] truncate mt-0.5 font-sans">
                        {item.tagline}
                      </p>
                    </div>
                  </div>

                  {isActive && (
                    <div className="w-1.5 h-1.5 rounded-full bg-[#C5A059] shadow-xs" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Local Sovereignty Indicator */}
        <div className="mx-1 p-3.5 rounded-xl bg-white border border-[#E8E4DC] text-xs shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2 text-[#20242C] font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
              <span className="text-xs">Device Storage</span>
            </div>
            <span className="text-[10px] font-mono text-[#687080]">{storageUsageKB} KB</span>
          </div>
          <p className="text-[#687080] text-[11px] leading-relaxed">
            Tasks and notes stay on this device. Prompts you submit are processed by Gemini AI.
          </p>
        </div>
      </div>

      {/* User / Session Footer */}
      <div className="p-4 border-t border-[#E8E4DC] bg-[#F5F2EA] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white border border-[#E8E4DC] flex items-center justify-center text-xs font-semibold text-[#C5A059] font-display shadow-xs">
            LO
          </div>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-[#20242C]">Local Instance</p>
            <p className="text-[10px] text-emerald-600 font-mono flex items-center gap-1 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Active
            </p>
          </div>
        </div>

        <button
          onClick={() => onSelectModule('settings')}
          className="p-2 rounded-lg text-[#687080] hover:text-[#C5A059] hover:bg-white transition-colors cursor-pointer"
          title="Open Settings"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
