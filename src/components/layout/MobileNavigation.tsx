/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Menu,
  X,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { ActiveModule } from '../../types';
import { NAVIGATION_ITEMS } from './Sidebar';
import { useLifeOS } from '../../context/LifeOSContext';

interface MobileNavigationProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
  isMenuOpen: boolean;
  setIsMenuOpen: (isOpen: boolean) => void;
}

export function MobileNavigation({
  activeModule,
  onSelectModule,
  isMenuOpen,
  setIsMenuOpen,
}: MobileNavigationProps) {
  const { storageUsageKB } = useLifeOS();

  const handleSelect = (module: ActiveModule) => {
    onSelectModule(module);
    setIsMenuOpen(false);
  };

  const primaryItems = NAVIGATION_ITEMS.slice(0, 5); // Dashboard, Assistant, Planner, Solver, Notes

  return (
    <>
      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E8E4DC] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4 text-[#C5A059]" />
          </div>
          <div>
            <span className="font-display font-bold tracking-widest text-sm uppercase text-[#20242C]">
              LIFE<span className="text-[#C5A059]">OS</span> AI
            </span>
            <p className="text-[10px] text-[#687080] font-sans leading-none">Ivory Edition</p>
          </div>
        </div>

        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white border border-[#E8E4DC] text-[#485060] hover:text-[#20242C] transition-colors shadow-xs"
          aria-label={isMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
        >
          {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer Modal */}
      {isMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMenuOpen(false)}
          />

          <div className="relative w-4/5 max-w-xs bg-[#FAF9F6] h-full shadow-2xl border-r border-[#E8E4DC] p-5 flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E8E4DC] mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                  </div>
                  <span className="font-display font-bold tracking-wider text-sm text-[#20242C] uppercase">
                    LIFE<span className="text-[#C5A059]">OS</span> AI
                  </span>
                </div>
                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#687080] hover:text-[#20242C]"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-[#687080] mb-2 font-bold">
                  All Workspaces
                </p>
                {NAVIGATION_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all text-left ${
                        isActive
                          ? 'bg-[#F0E8D8] text-[#20242C] font-semibold border border-[#C5A059]/40 shadow-xs'
                          : 'text-[#485060] hover:bg-white hover:text-[#20242C]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#C5A059]' : 'text-[#687080]'}`} />
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="block leading-tight font-medium">{item.label}</span>
                          <span
                            className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                              isActive
                                ? 'bg-white text-[#8C6D2B] border-[#C5A059]/40'
                                : 'bg-white text-[#687080] border-[#E8E4DC]'
                            }`}
                          >
                            {item.categoryBadge}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#687080] block font-sans">
                          {item.tagline}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E8E4DC] text-xs text-[#687080]">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span className="text-[#20242C] font-semibold text-xs">On-Device Storage</span>
                </div>
                <span className="text-[10px] font-mono text-[#687080]">{storageUsageKB} KB</span>
              </div>
              <p className="text-[10px] text-[#687080] leading-snug">
                Tasks and notes stay on this device. Prompts you submit are processed by Gemini AI.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8E4DC] px-1 py-1 grid grid-cols-6 items-center shadow-lg safe-area-bottom"
      >
        {primaryItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          const visibleLabel =
            item.id === 'dashboard'
              ? 'Home'
              : item.id === 'assistant'
              ? 'Assistant'
              : item.id === 'planner'
              ? 'Planner'
              : item.id === 'solver'
              ? 'Solve'
              : 'Notes';

          return (
            <button
              key={item.id}
              onClick={() => onSelectModule(item.id)}
              aria-label={item.label}
              className={`min-h-[48px] flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none ${
                isActive ? 'text-[#8C6D2B] font-bold' : 'text-[#687080] hover:text-[#20242C]'
              }`}
            >
              <Icon className={`w-4.5 h-4.5 mb-0.5 ${isActive ? 'text-[#C5A059]' : 'text-[#687080]'}`} />
              <span className="text-[10px] tracking-tight leading-none text-center">
                {visibleLabel}
              </span>
            </button>
          );
        })}

        {/* More button */}
        <button
          onClick={() => setIsMenuOpen(true)}
          aria-label="More Workspaces and Settings"
          className={`min-h-[48px] flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none ${
            activeModule === 'documents' || activeModule === 'settings'
              ? 'text-[#8C6D2B] font-bold'
              : 'text-[#687080] hover:text-[#20242C]'
          }`}
        >
          <Menu className="w-4.5 h-4.5 mb-0.5" />
          <span className="text-[10px] tracking-tight leading-none text-center">More</span>
        </button>
      </nav>
    </>
  );
}
