/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Plus,
  Square,
  AlertCircle,
  AlignLeft,
  ArrowRight,
} from 'lucide-react';
import { DocumentAssistMode, ActiveModule } from '../../types';
import { streamDocumentAssistant } from '../../services/api';
import { useLifeOS } from '../../context/LifeOSContext';
import { MarkdownRenderer } from '../common/MarkdownRenderer';

interface ModeOption {
  id: DocumentAssistMode;
  label: string;
  description: string;
}

const MODES: ModeOption[] = [
  {
    id: 'summarize',
    label: 'Executive Summary',
    description: 'Crisp high-leverage takeaways and synthesis',
  },
  {
    id: 'polish',
    label: 'Elevate & Polish',
    description: 'Sophisticated editorial cadence and vocabulary',
  },
  {
    id: 'simplify',
    label: 'Plain Language',
    description: 'Removes corporate jargon for instant comprehension',
  },
  {
    id: 'executive',
    label: 'Formal Memo Format',
    description: 'Structured Context, Proposal, Impact & Next Steps',
  },
];

interface DocumentViewProps {
  onNavigate?: (module: ActiveModule) => void;
}

export function DocumentView({ onNavigate }: DocumentViewProps) {
  const { addNote, showToast } = useLifeOS();
  const [sourceText, setSourceText] = useState('');
  const [mode, setMode] = useState<DocumentAssistMode>('polish');
  const [output, setOutput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isNoteSaved, setIsNoteSaved] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const handleTransform = async () => {
    if (!sourceText.trim() || isProcessing) return;

    setErrorMsg(null);
    setOutput('');
    setIsNoteSaved(false);
    setIsProcessing(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulated = '';

    await streamDocumentAssistant({
      sourceText: sourceText.trim(),
      mode,
      signal: controller.signal,
      onChunk: (chunk) => {
        accumulated += chunk;
        setOutput(accumulated);
      },
      onError: (msg) => {
        setIsProcessing(false);
        abortControllerRef.current = null;
        setErrorMsg(msg);
      },
      onDone: () => {
        setIsProcessing(false);
        abortControllerRef.current = null;
      },
    });
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsProcessing(false);
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    showToast({ title: 'Text Copied', message: 'Refined draft copied to clipboard', type: 'success' });
  };

  const handleSaveToNotes = () => {
    if (!output) return;
    const activeModeObj = MODES.find((m) => m.id === mode);
    addNote({
      title: `${activeModeObj?.label || 'Refined Text'}: ${sourceText.slice(0, 30)}...`,
      content: output,
      category: 'Document Draft',
    });
    setIsNoteSaved(true);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="pb-4 border-b border-[#E8E4DC]">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold font-display text-[#20242C] tracking-wide">
            Document Intelligence Studio
          </h2>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 font-bold">
            Editorial AI
          </span>
        </div>
        <p className="text-xs text-[#687080] mt-0.5 font-sans">
          Transform raw drafts, synthesize documents, or rewrite communications with executive precision.
        </p>
      </div>

      {/* Mode Selection Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {MODES.map((item) => {
          const isSelected = mode === item.id;
          return (
            <button
              key={item.id}
              disabled={isProcessing}
              onClick={() => setMode(item.id)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer min-h-[52px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none ${
                isSelected
                  ? 'bg-[#F0E8D8] border-[#C5A059] text-[#20242C] shadow-xs'
                  : 'bg-white hover:bg-[#FAF9F6] border-[#E8E4DC] text-[#485060]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-[#20242C]">{item.label}</span>
                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[#C5A059]" />}
              </div>
              <p className="text-[11px] text-[#687080] leading-tight font-sans">{item.description}</p>
            </button>
          );
        })}
      </div>

      {/* Split Workbench: Input & Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Column */}
        <div className="p-5 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F0ECE4]">
              <span className="text-xs font-mono uppercase text-[#485060] font-bold">
                Source Manuscript / Draft
              </span>
              <span className="text-[10px] font-mono text-[#8C94A4]">
                {sourceText.length} characters
              </span>
            </div>
            <textarea
              rows={12}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              disabled={isProcessing}
              placeholder="Paste raw notes, proposal draft, message, or notes to refine..."
              className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl p-3.5 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none resize-none font-sans"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE4]">
            <span className="text-[11px] text-[#687080]">
              Selected engine: <strong className="text-[#8C6D2B] font-mono">gemini-3.1-flash-lite</strong>
            </span>

            <div className="flex items-center gap-2">
              {isProcessing ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Halt</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleTransform}
                  disabled={!sourceText.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs tracking-wide shadow-sm shadow-[#C5A059]/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors min-h-[44px]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Refine Text</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Output Column */}
        <div className="p-5 rounded-2xl bg-white border border-[#E8E4DC] shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F0ECE4]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase text-[#485060] font-bold">
                  Refined Deliverable
                </span>
                {isProcessing && (
                  <span className="text-[10px] font-mono text-[#8C6D2B] flex items-center gap-1 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] animate-ping" />
                    Generating...
                  </span>
                )}
              </div>
              {output && (
                <span className="text-[10px] font-mono text-[#8C94A4]">
                  {output.length} characters
                </span>
              )}
            </div>

            {errorMsg ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : output ? (
              <div className="h-[280px] overflow-y-auto p-4 rounded-xl bg-[#FAF9F6] border border-[#E8E4DC] text-sm text-[#20242C] font-sans selection:bg-[#C5A059]/20">
                <MarkdownRenderer content={output} />
              </div>
            ) : (
              <div className="h-[280px] rounded-xl border border-dashed border-[#E8E4DC] flex flex-col items-center justify-center p-6 text-center text-[#8C94A4]">
                <AlignLeft className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-xs">Select a mode and submit text to view executive output.</p>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE4]">
            {isNoteSaved && onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 text-xs font-semibold cursor-pointer transition-colors hover:bg-[#E8DFC8] min-h-[44px]"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>View in Smart Notes</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveToNotes}
                disabled={!output}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F5F2EA] border border-[#E8E4DC] text-xs text-[#8C6D2B] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors min-h-[44px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save to Smart Notes</span>
              </button>
            )}

            <button
              onClick={handleCopy}
              disabled={!output}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F5F2EA] border border-[#E8E4DC] text-xs text-[#20242C] font-semibold hover:text-[#8C6D2B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors min-h-[44px]"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? 'Copied' : 'Copy Text'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
