/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LifeOSProvider, useLifeOS } from './context/LifeOSContext';
import { Sidebar, NAVIGATION_ITEMS } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { MobileNavigation } from './components/layout/MobileNavigation';
import { DashboardView } from './components/views/DashboardView';
import { AssistantView } from './components/views/AssistantView';
import { PlannerView } from './components/views/PlannerView';
import { ProblemSolverView } from './components/views/ProblemSolverView';
import { NotesView } from './components/views/NotesView';
import { DocumentView } from './components/views/DocumentView';
import { SettingsView } from './components/views/SettingsView';
import { ActiveModule, AIHealthStatus } from './types';
import { fetchAIHealth } from './services/api';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

function AppShell() {
  const [activeModule, setActiveModule] = useState<ActiveModule>(() => {
    const hash = window.location.hash.replace('#', '') as ActiveModule;
    const validModules: ActiveModule[] = [
      'dashboard',
      'assistant',
      'planner',
      'solver',
      'notes',
      'documents',
      'settings',
    ];
    return validModules.includes(hash) ? hash : 'dashboard';
  });

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);
  const [health, setHealth] = useState<AIHealthStatus | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  const { toasts, removeToast } = useLifeOS();

  // Listen to browser hash change (Back / Forward buttons)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '') as ActiveModule;
      const validModules: ActiveModule[] = [
        'dashboard',
        'assistant',
        'planner',
        'solver',
        'notes',
        'documents',
        'settings',
      ];
      if (validModules.includes(hash)) {
        setActiveModule(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleRefreshHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const res = await fetchAIHealth();
      setHealth(res);
    } catch {
      // ignore
    } finally {
      setIsCheckingHealth(false);
    }
  };

  useEffect(() => {
    handleRefreshHealth();
  }, []);

  const activeItem =
    NAVIGATION_ITEMS.find((item) => item.id === activeModule) || NAVIGATION_ITEMS[0];

  const handleNavigate = (module: ActiveModule) => {
    setActiveModule(module);
    window.location.hash = `#${module}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#20242C] flex flex-col md:flex-row antialiased selection:bg-[#C5A059]/25 selection:text-[#20242C] overflow-x-hidden">
      {/* Toast Notification Deck */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white border border-[#E8E4DC] shadow-lg animate-in slide-in-from-top-2 duration-200"
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
            )}

            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#20242C] leading-tight">{toast.title}</p>
              {toast.message && (
                <p className="text-[11px] text-[#687080] mt-0.5 leading-snug truncate font-sans">
                  {toast.message}
                </p>
              )}
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#8C94A4] hover:text-[#20242C] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Desktop Ivory Sidebar */}
      <Sidebar activeModule={activeModule} onSelectModule={handleNavigate} />

      {/* Mobile Top Navigation & Drawer */}
      <MobileNavigation
        activeModule={activeModule}
        onSelectModule={handleNavigate}
        isMenuOpen={isMobileMenuOpen}
        setIsMenuOpen={setIsMobileMenuOpen}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#FAF9F6] pb-24 md:pb-0">
        {/* Desktop Top Bar */}
        <TopHeader
          activeModule={activeModule}
          activeLabel={activeItem.label}
          health={health}
          isCheckingHealth={isCheckingHealth}
          onRefreshHealth={handleRefreshHealth}
        />

        {/* View Router */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-y-auto">
          {activeModule === 'dashboard' && (
            <DashboardView
              onNavigate={handleNavigate}
              onInitiateAIChat={(p) => setPendingPrompt(p)}
            />
          )}

          {activeModule === 'assistant' && (
            <AssistantView
              initialPrompt={pendingPrompt}
              onClearInitialPrompt={() => setPendingPrompt(undefined)}
            />
          )}

          {activeModule === 'planner' && <PlannerView />}

          {activeModule === 'solver' && <ProblemSolverView onNavigate={handleNavigate} />}

          {activeModule === 'notes' && <NotesView />}

          {activeModule === 'documents' && <DocumentView onNavigate={handleNavigate} />}

          {activeModule === 'settings' && <SettingsView />}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <LifeOSProvider>
      <AppShell />
    </LifeOSProvider>
  );
}
