/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AIHealthStatus, DocumentAssistMode } from '../types';

export async function fetchAIHealth(): Promise<AIHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      throw new Error(`Health check failed with status: ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    return {
      status: 'error',
      hasApiKey: false,
      model: 'gemini-3.5-flash-lite',
    };
  }
}

export interface DiagnosticTiming {
  reqId: string;
  model: string;
  expressRecvToInitMs: number;
  streamReadyWaitMs: number;
  upstreamTTFTMs: number;
  proxyLatencyMs: number;
}

export interface StreamChatOptions {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  systemInstruction?: string;
  onChunk: (textChunk: string) => void;
  onError: (errorMsg: string, code?: string) => void;
  onDone: () => void;
  onAbort?: () => void;
  onDiag?: (diag: DiagnosticTiming) => void;
  signal?: AbortSignal;
  reqId?: string;
}

export async function streamAIChat({
  messages,
  systemInstruction,
  onChunk,
  onError,
  onDone,
  onAbort,
  onDiag,
  signal,
  reqId,
}: StreamChatOptions): Promise<void> {
  const correlationId = reqId || `client-${Math.random().toString(36).slice(2, 9)}`;
  try {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-Id': correlationId,
      },
      body: JSON.stringify({
        messages,
        systemInstruction,
      }),
      signal,
    });

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        errorData = { error: 'UNKNOWN', message: response.statusText || 'Request failed' };
      }

      onError(errorData.message || 'Failed to connect to AI Assistant', errorData.error);
      return;
    }

    if (!response.body) {
      onError('No response body returned from server.');
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const dataStr = trimmed.replace(/^data:\s*/, '').trim();

        if (dataStr === '[DONE]') {
          onDone();
          return;
        }

        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.error) {
            onError(parsed.message || 'Stream error occurred', parsed.error);
            return;
          }
          if (parsed._diag) {
            if (onDiag) onDiag(parsed._diag);
            continue;
          }
          if (parsed.text) {
            onChunk(parsed.text);
          }
        } catch {
          if (dataStr) {
            onChunk(dataStr);
          }
        }
      }
    }

    onDone();
  } catch (err: unknown) {
    if (signal?.aborted) {
      if (onAbort) {
        onAbort();
      }
      return;
    }
    const message = err instanceof Error ? err.message : 'Unknown communication error';
    onError(message);
  }
}

export async function streamProblemDeconstruction({
  challenge,
  onChunk,
  onError,
  onDone,
  signal,
}: {
  challenge: string;
  onChunk: (text: string) => void;
  onError: (msg: string, code?: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}) {
  const systemInstruction =
    'You are LIFEOS AI Problem Solver — an executive strategist and analytical advisor. ' +
    'Deconstruct the user\'s real-life or business problem into a calm, structured, high-clarity briefing:\n' +
    '1. ROOT ANALYSIS: Identify the single underlying constraint or friction point.\n' +
    '2. THREE-STEP TACTICAL PATHWAY: Step 1 (Immediate leverage action in next 2 hours), Step 2 (Stabilization within 24 hours), Step 3 (Long-term resolution).\n' +
    '3. DECISION CRITERIA: What metric determines success.\n' +
    '4. BOUNDARIES & PROFESSIONAL NOTICE: If this touches legal, medical, or formal financial matters, provide a clear disclaimer.\n' +
    'Maintain a calm, precise, editorial tone. Use clear Markdown headings and bullet points.';

  return streamAIChat({
    messages: [{ role: 'user', text: challenge }],
    systemInstruction,
    onChunk,
    onError,
    onDone,
    signal,
  });
}

export async function streamDocumentAssistant({
  sourceText,
  mode,
  onChunk,
  onError,
  onDone,
  signal,
}: {
  sourceText: string;
  mode: DocumentAssistMode;
  onChunk: (text: string) => void;
  onError: (msg: string, code?: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}) {
  const instructionsByMode: Record<DocumentAssistMode, string> = {
    summarize:
      'You are LIFEOS AI Document Studio. Provide an executive summary of the provided text. ' +
      'Highlight key takeaways in crisp bullet points, followed by a 2-sentence synthesis.',
    polish:
      'You are LIFEOS AI Document Studio. Polish and elevate the tone of the provided text. ' +
      'Enhance vocabulary, grammatical cadence, and rhetorical precision while strictly preserving the author\'s original meaning.',
    simplify:
      'You are LIFEOS AI Document Studio. Simplify the provided text so anyone can understand it in under 60 seconds. ' +
      'Remove jargon, passive voice, and convoluted phrasing. Keep it direct and punchy.',
    executive:
      'You are LIFEOS AI Document Studio. Transform the provided text into a formal executive memo format (Context, Proposal, Impact, Next Steps).',
  };

  return streamAIChat({
    messages: [{ role: 'user', text: sourceText }],
    systemInstruction: instructionsByMode[mode],
    onChunk,
    onError,
    onDone,
    signal,
  });
}
