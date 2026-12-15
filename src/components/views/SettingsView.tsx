/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  Download,
  Upload,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Lock,
  Cpu,
  Copy,
  Check,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AIHealthStatus } from '../../types';
import { fetchAIHealth } from '../../services/api';
import { useLifeOS } from '../../context/LifeOSContext';

const ALL_FEATURES = [
  'AI Assistant',
  'Smart Planner',
  'Problem Solver',
  'Smart Notes',
  'Document Studio',
];

export function SettingsView() {
  const {
    tasks,
    notes,
    storageUsageKB,
    exportDataJSON,
    importDataJSON,
    clearAllLocalData,
    showToast,
  } = useLifeOS();

  const [health, setHealth] = useState<AIHealthStatus | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Beta Feedback State (Optional, Client-Side Only)
  const [usabilityRating, setUsabilityRating] = useState<string>('5 - Intuitive & Smooth');
  const [speedRating, setSpeedRating] = useState<string>('Fast (< 5s)');
  const [reliabilityRating, setReliabilityRating] = useState<string>('Rock solid');
  const [favoriteFeatures, setFavoriteFeatures] = useState<string[]>([
    'AI Assistant',
    'Smart Planner',
  ]);
  const [frictionPoints, setFrictionPoints] = useState<string>('');
  const [requestedImprovements, setRequestedImprovements] = useState<string>('');
  const [feedbackCopied, setFeedbackCopied] = useState(false);

  const toggleFeature = (feat: string) => {
    setFavoriteFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  const generateFeedbackSummary = () => {
    return [
      '=== LIFEOS AI BETA FEEDBACK ===',
      `Timestamp: ${new Date().toISOString()}`,
      `Usability Rating: ${usabilityRating}`,
      `Response Speed: ${speedRating}`,
      `Reliability & Streaming: ${reliabilityRating}`,
      `Most-Used Features: ${favoriteFeatures.length > 0 ? favoriteFeatures.join(', ') : 'None selected'}`,
      `Confusing Workflows / Friction: ${frictionPoints.trim() || 'None noted'}`,
      `Requested Improvements: ${requestedImprovements.trim() || 'None noted'}`,
      '=== END FEEDBACK SUMMARY ===',
    ].join('\n');
  };

  const handleCopyFeedback = async () => {
    const text = generateFeedbackSummary();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (!successful) throw new Error('Fallback copy failed');
      }
      setFeedbackCopied(true);
      showToast({
        title: 'Feedback Copied',
        message: 'Feedback summary copied to clipboard. Ready to paste.',
        type: 'success',
      });
      setTimeout(() => setFeedbackCopied(false), 3000);
    } catch {
      showToast({
        title: 'Copy Unavailable',
        message: 'Unable to copy to clipboard. Please use the "Send via Email" button.',
        type: 'error',
      });
    }
  };

  const checkHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const res = await fetchAIHealth();
      setHealth(res);
      showToast({
        title: 'Diagnostic Complete',
        message: res.hasApiKey ? 'AI Proxy operational' : 'API key requires configuration',
        type: res.hasApiKey ? 'success' : 'info',
      });
    } catch {
      showToast({ title: 'Diagnostic Error', message: 'Could not reach server', type: 'error' });
    } finally {
      setIsCheckingHealth(false);
    }
  };

  useEffect(() => {
    fetchAIHealth().then(setHealth);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        importDataJSON(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmClear = () => {
    clearAllLocalData();
    setShowClearModal(false);
  };

  const getMailtoUrl = () => {
    const subject = encodeURIComponent('LIFEOS AI — Beta Feedback Summary');
    const summary = generateFeedbackSummary();
    const fullBody = encodeURIComponent(summary);
    const candidate = `mailto:?subject=${subject}&body=${fullBody}`;
    if (candidate.length <= 1800) {
      return candidate;
    }
    // Truncation-safe email body if feedback is exceptionally long
    const fallbackBody = encodeURIComponent(
      `[NOTE: Feedback summary was copied to your clipboard to prevent email link cutoff. Please paste it below]\n\n---\nKey Ratings:\n- Usability: ${usabilityRating}\n- Speed: ${speedRating}\n- Reliability: ${reliabilityRating}\n\n[PASTE FULL SUMMARY HERE]\n`
    );
    return `mailto:?subject=${subject}&body=${fallbackBody}`;
  };

  const handleEmailClick = () => {
    const summary = generateFeedbackSummary();
    const fullBody = encodeURIComponent(summary);
    const candidate = `mailto:?subject=${encodeURIComponent('LIFEOS AI — Beta Feedback Summary')}&body=${fullBody}`;
    if (candidate.length > 1800) {
      // Automatically copy complete text so nothing is lost
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      showToast({
        title: 'Long Feedback Copied',
        message: 'Your extended feedback was copied to your clipboard so no text is truncated. Please paste it into your email draft.',
        type: 'info',
      });
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-16">
      {/* Header */}
      <div className="pb-4 border-b border-[#E8E4DC]">
        <h2 className="text-xl font-bold font-display text-[#20242C] tracking-wide">
          Settings & Sovereignty
        </h2>
        <p className="text-xs text-[#687080] mt-0.5 font-sans">
          On-device storage governance, JSON backup restoration, AI diagnostics, and beta feedback.
        </p>
      </div>

      <div className="space-y-6">
        {/* Section 1: Data Sovereignty & Backups */}
        <div className="p-6 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#20242C] font-display">
                On-Device Data Sovereignty
              </h3>
              <p className="text-xs text-[#687080]">
                Tasks and notes persist exclusively in your browser sandbox.
              </p>
            </div>
          </div>

          {/* Metric Indicators */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <span className="text-[10px] font-mono text-[#687080] uppercase font-bold">Tasks Stored</span>
              <p className="text-lg font-bold font-display text-[#20242C] mt-1">{tasks.length}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <span className="text-[10px] font-mono text-[#687080] uppercase font-bold">Notes Stored</span>
              <p className="text-lg font-bold font-display text-[#20242C] mt-1">{notes.length}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <span className="text-[10px] font-mono text-[#687080] uppercase font-bold">Footprint</span>
              <p className="text-lg font-bold font-display text-[#8C6D2B] mt-1">
                {storageUsageKB} KB
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <span className="text-[10px] font-mono text-[#687080] uppercase font-bold">Storage Mode</span>
              <p className="text-sm font-semibold font-mono text-emerald-700 mt-1.5">Client-Only</p>
            </div>
          </div>

          {/* Backup / Export / Import Controls */}
          <div className="pt-3 border-t border-[#F0ECE4] flex flex-wrap items-center gap-3">
            <button
              onClick={exportDataJSON}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F5F2EA] border border-[#E8E4DC] text-xs text-[#20242C] font-semibold transition-colors cursor-pointer min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
            >
              <Download className="w-4 h-4 text-[#C5A059]" />
              <span>Export JSON Backup</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F5F2EA] border border-[#E8E4DC] text-xs text-[#20242C] font-semibold transition-colors cursor-pointer min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
            >
              <Upload className="w-4 h-4 text-[#C5A059]" />
              <span>Import JSON Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              onClick={() => setShowClearModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs text-rose-700 font-semibold transition-colors ml-auto cursor-pointer min-h-[44px] focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
            >
              <Trash2 className="w-4 h-4" />
              <span>Wipe On-Device Storage</span>
            </button>
          </div>
        </div>

        {/* Section 2: AI Infrastructure & Health */}
        <div className="p-6 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E4DC]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#20242C] font-display">
                  AI Proxy & Model Infrastructure
                </h3>
                <p className="text-xs text-[#687080]">
                  Telemetry and server-side secret management.
                </p>
              </div>
            </div>

            <button
              onClick={checkHealth}
              disabled={isCheckingHealth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/40 text-xs text-[#20242C] hover:bg-white cursor-pointer transition-colors shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#687080] ${isCheckingHealth ? 'animate-spin text-[#C5A059]' : ''}`} />
              <span className="font-medium">Run Diagnostic</span>
            </button>
          </div>

          <div className="text-xs text-[#20242C] space-y-2 font-mono">
            <div className="flex items-center justify-between py-1.5 border-b border-[#F0ECE4]">
              <span className="text-[#687080]">Runtime Platform:</span>
              <span className="text-[#20242C] font-semibold">Google AI Studio (Cloud Run)</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#F0ECE4]">
              <span className="text-[#687080]">Server Proxy Route:</span>
              <span className="text-emerald-700 font-semibold">Active (/api/ai/chat)</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#F0ECE4]">
              <span className="text-[#687080]">Active Model:</span>
              <span className="text-[#8C6D2B] font-semibold">{health?.model || 'gemini-3.5-flash-lite'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#F0ECE4]">
              <span className="text-[#687080]">Server Rate Limiter:</span>
              <span className="text-[#20242C] font-semibold">
                {health?.rateLimiting
                  ? `${health.rateLimiting.maxRequests} req / ${health.rateLimiting.windowSeconds}s (${health.rateLimiting.scope})`
                  : '20 req / 60s per IP'}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[#687080]">Environment Key State:</span>
              <span className={health?.hasApiKey ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>
                {health ? (health.hasApiKey ? 'Verified & Authenticated' : 'Missing in Secrets') : 'Checking...'}
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Privacy & Data Governance (Audited & Clarified) */}
        <div className="p-6 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-[#E8E4DC]">
            <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#20242C] font-display">
                Privacy & Data Governance
              </h3>
              <p className="text-xs text-[#687080]">
                Clear disclosure of local storage vs. cloud AI processing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed font-sans">
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <div className="flex items-center gap-1.5 font-bold text-[#20242C] mb-1">
                <Database className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Local Tasks & Notes</span>
              </div>
              <p className="text-[#687080]">
                Stored strictly in your local browser (<code className="font-mono text-[11px] text-[#8C6D2B]">localStorage</code>).
                They never leave this device and do not automatically sync across accounts or clouds.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <div className="flex items-center gap-1.5 font-bold text-[#20242C] mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>AI Inquiries & Prompts</span>
              </div>
              <p className="text-[#687080]">
                When using the AI Assistant, Problem Solver, or Document Studio, your prompt is transmitted to
                Google's Gemini API via our backend proxy for real-time text generation.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC]">
              <div className="flex items-center gap-1.5 font-bold text-[#20242C] mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Zero Tracking</span>
              </div>
              <p className="text-[#687080]">
                No third-party analytics SDKs, advertising pixels, or invasive background telemetry are embedded.
                Your session is sovereign.
              </p>
            </div>
          </div>
        </div>

        {/* Section 4: Beta Feedback & Product Validation (Transparent & Optional) */}
        <div className="p-6 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E4DC]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#20242C] font-display">
                  Beta Feedback & Experience Survey
                </h3>
                <p className="text-xs text-[#687080]">
                  Help shape LIFEOS AI. Feedback is completely voluntary and stays private.
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] text-[#8C6D2B] border border-[#E8E4DC] font-bold">
              Controlled Beta
            </span>
          </div>

          <div className="space-y-4 text-xs">
            {/* Question 1: Usability */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1.5">
                1. How intuitive and pleasant is the overall interface?
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  '5 - Intuitive & Smooth',
                  '4 - Good',
                  '3 - Acceptable',
                  '2 - Somewhat Confusing',
                  '1 - Difficult',
                ].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setUsabilityRating(opt)}
                    className={`px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      usabilityRating === opt
                        ? 'bg-[#F0E8D8] border-[#C5A059] text-[#7A5B20] font-semibold shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E8E4DC] text-[#687080] hover:text-[#20242C]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 2: Response Speed */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1.5">
                2. How is the AI response and streaming speed?
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  'Fast (< 5s)',
                  'Acceptable (5-10s)',
                  'Sluggish (> 10s)',
                ].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSpeedRating(opt)}
                    className={`px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      speedRating === opt
                        ? 'bg-[#F0E8D8] border-[#C5A059] text-[#7A5B20] font-semibold shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E8E4DC] text-[#687080] hover:text-[#20242C]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 3: Reliability */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1.5">
                3. Have you encountered stream drops or unexpected errors?
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  'Rock solid',
                  'Occasional minor hiccups',
                  'Frequent errors',
                ].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setReliabilityRating(opt)}
                    className={`px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      reliabilityRating === opt
                        ? 'bg-[#F0E8D8] border-[#C5A059] text-[#7A5B20] font-semibold shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E8E4DC] text-[#687080] hover:text-[#20242C]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 4: Most Used Features */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1.5">
                4. Which modules do you find most valuable? (Select all that apply)
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_FEATURES.map((feat) => {
                  const isSelected = favoriteFeatures.includes(feat);
                  return (
                    <button
                      key={feat}
                      type="button"
                      onClick={() => toggleFeature(feat)}
                      className={`px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#F0E8D8] border-[#C5A059] text-[#7A5B20] font-semibold shadow-xs'
                          : 'bg-[#FAF9F6] border-[#E8E4DC] text-[#687080] hover:text-[#20242C]'
                      }`}
                    >
                      {isSelected ? <Check className="w-3 h-3 text-[#C5A059]" /> : null}
                      <span>{feat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question 5: Confusing Workflows */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1">
                5. What felt clunky, confusing, or unintuitive? (Optional)
              </label>
              <textarea
                rows={2}
                value={frictionPoints}
                onChange={(e) => setFrictionPoints(e.target.value)}
                placeholder="e.g., Finding the retry button, mobile keyboard behavior, organizing tasks..."
                className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3 py-2 text-xs text-[#20242C] placeholder-[#8C94A4] focus:outline-none resize-none font-sans"
              />
            </div>

            {/* Question 6: Requested Improvements */}
            <div>
              <label className="block font-semibold text-[#20242C] mb-1">
                6. What single improvement or feature would make this essential for you? (Optional)
              </label>
              <textarea
                rows={2}
                value={requestedImprovements}
                onChange={(e) => setRequestedImprovements(e.target.value)}
                placeholder="e.g., Calendar sync, export to Markdown, voice dictation..."
                className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3 py-2 text-xs text-[#20242C] placeholder-[#8C94A4] focus:outline-none resize-none font-sans"
              />
            </div>

            {/* Privacy Guarantee & Action Buttons */}
            <div className="pt-3 border-t border-[#F0ECE4] space-y-3">
              <div className="flex items-start gap-2 text-[11px] text-[#687080]">
                <ShieldCheck className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[#485060]">Transparent & Sovereign:</strong> We do not silently send this data to an external server. Clicking below copies your formatted feedback to your clipboard so you can review it before pasting into a message or email.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleCopyFeedback}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white text-xs font-semibold transition-all cursor-pointer min-h-[44px] shadow-sm shadow-[#C5A059]/20"
                >
                  {feedbackCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Feedback Summary</span>
                    </>
                  )}
                </button>

                <a
                  href={getMailtoUrl()}
                  onClick={handleEmailClick}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F5F2EA] border border-[#E8E4DC] text-xs text-[#20242C] font-semibold transition-colors cursor-pointer min-h-[44px]"
                >
                  <Mail className="w-4 h-4 text-[#C5A059]" />
                  <span>Send via Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Wipe Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs"
            onClick={() => setShowClearModal(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-6 z-10 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold text-[#20242C]">Wipe All Local Data</h3>
            </div>
            <p className="text-xs text-[#687080] leading-relaxed">
              This will permanently delete all tasks, saved notes, and conversation histories
              from this device. Are you sure you wish to continue?
            </p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2 rounded-xl text-xs text-[#687080] hover:text-[#20242C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmClear}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs cursor-pointer transition-colors"
              >
                Confirm Wipe
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
