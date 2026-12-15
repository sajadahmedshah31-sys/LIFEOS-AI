/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronRight, RefreshCw, Clock } from 'lucide-react';
import { ActiveModule, AIHealthStatus } from '../../types';

interface TopHeaderProps {
  activeModule: ActiveModule;
  activeLabel: string;
  health: AIHealthStatus | null;
  isCheckingHealth: boolean;
  onRefreshHealth: () => void;
  onQuickAction?: () => void;
}

export function TopHeader({
  activeModule,
  activeLabel,
  health,
  isCheckingHealth,
  onRefreshHealth,
}: TopHeaderProps) {
  const currentTime = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="hidden md:flex items-center justify-between px-8 py-4 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E8E4DC] sticky top-0 z-20">
      <div>
        <div className="flex items-center gap-2 text-xs text-[#687080] mb-1 font-sans">
          <span className="font-display tracking-wider uppercase text-[#485060] font-semibold">LIFEOS AI</span>
          <ChevronRight className="w-3 h-3 text-[#A0A6B2]" />
          <span className="text-[#8C6D2B] font-semibold">{activeLabel}</span>
        </div>
        <h1 className="text-xl font-bold text-[#20242C] tracking-tight font-sans">
          {activeLabel}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        {/* Date pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E8E4DC] text-xs text-[#485060] font-mono shadow-xs">
          <Clock className="w-3.5 h-3.5 text-[#687080]" />
          <span>{currentTime}</span>
        </div>

        {/* AI Health Status Pill */}
        <button
          onClick={onRefreshHealth}
          disabled={isCheckingHealth}
          className="group flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2EA] border border-[#E8E4DC] hover:border-[#C5A059]/40 text-xs text-[#20242C] transition-all cursor-pointer shadow-xs"
          title="Click to re-verify server AI proxy connectivity"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              health?.hasApiKey ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50' : 'bg-amber-500'
            }`}
          />
          <span className="font-mono text-[11px] font-medium">
            {health?.hasApiKey ? (health?.model || 'Gemini Live') : 'API Key Setup'}
          </span>
          <RefreshCw
            className={`w-3 h-3 text-[#687080] group-hover:text-[#C5A059] transition-transform ${
              isCheckingHealth ? 'animate-spin' : ''
            }`}
          />
        </button>
      </div>
    </header>
  );
}
