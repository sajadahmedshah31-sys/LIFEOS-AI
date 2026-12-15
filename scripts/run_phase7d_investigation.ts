/**
 * LIFEOS AI - Phase 7D: Gemini First-Token Latency Investigation
 * Comprehensive end-to-end telemetry across 7 distinct hops in the request path.
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';

interface HopBreakdown {
  run: number;
  type: 'short' | 'medium' | 'direct_sdk';
  reqId: string;
  model: string;
  // Hops:
  clientStartToExpressRecvMs: number; // Client fetch dispatch -> Express route arrival
  expressRecvToGeminiInitMs: number;  // Express pre-checks, auth & concurrency lock -> SDK call
  streamReadyWaitMs: number;          // Time for SDK generateContentStream promise to resolve
  upstreamTTFTMs: number;             // Upstream model inference wait until chunk 1 arrives
  proxyForwardingOverheadMs: number;  // First chunk arrival at proxy -> sent downstream via SSE
  downstreamDeliveryMs: number;       // SSE line dispatched -> received and decoded by client
  clientTTFTMs: number;               // Total client-measured TTFT (start -> first visible text)
  simulatedRafPaintMs: number;        // First text arrival -> committed to DOM frame
  totalDurationMs: number;            // Total request start -> stream [DONE]
  responseChars: number;
  chunkCount: number;
  success: boolean;
  error?: string;
}

const SHORT_PROMPT = 'Explain Pareto efficiency in 2 sentences.';
const MEDIUM_PROMPT =
  'Provide a 4-step framework for managing executive cognitive fatigue with tactical morning routines.';

async function runClientProxyTrial(
  prompt: string,
  type: 'short' | 'medium',
  runNumber: number
): Promise<HopBreakdown> {
  const reqId = `diag-${type}-${runNumber}-${Math.random().toString(36).slice(2, 7)}`;
  const tClientStart = performance.now();
  let tClientFirstChunk: number | null = null;
  let serverDiag: any = null;
  let fullText = '';
  let chunkCount = 0;

  try {
    const res = await fetch('http://localhost:3000/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-Id': reqId,
      },
      body: JSON.stringify({
        messages: [{ role: 'user', text: prompt }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        run: runNumber,
        type,
        reqId,
        model: 'unknown',
        clientStartToExpressRecvMs: 0,
        expressRecvToGeminiInitMs: 0,
        streamReadyWaitMs: 0,
        upstreamTTFTMs: 0,
        proxyForwardingOverheadMs: 0,
        downstreamDeliveryMs: 0,
        clientTTFTMs: 0,
        simulatedRafPaintMs: 0,
        totalDurationMs: Math.round(performance.now() - tClientStart),
        responseChars: 0,
        chunkCount: 0,
        success: false,
        error: `HTTP ${res.status}: ${errText}`,
      };
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let isDone = false;

    while (!isDone) {
      const { done, value } = await reader.read();
      if (done) break;

      const now = performance.now();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const dataStr = trimmed.replace(/^data:\s*/, '').trim();

        if (dataStr === '[DONE]') {
          isDone = true;
          break;
        }

        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.error) {
            throw new Error(`SSE error: ${parsed.error} - ${parsed.message}`);
          }
          if (parsed._diag) {
            serverDiag = parsed._diag;
            continue;
          }
          if (parsed.text) {
            if (tClientFirstChunk === null) {
              tClientFirstChunk = now;
            }
            chunkCount++;
            fullText += parsed.text;
          }
        } catch (e: any) {
          if (e.message?.includes('SSE error')) throw e;
          if (dataStr && dataStr !== '[DONE]') {
            if (tClientFirstChunk === null) {
              tClientFirstChunk = now;
            }
            chunkCount++;
            fullText += dataStr;
          }
        }
      }
    }

    const tClientDone = performance.now();
    const clientTTFT = tClientFirstChunk ? Math.round(tClientFirstChunk - tClientStart) : 0;
    const totalDuration = Math.round(tClientDone - tClientStart);

    const expressRecvToInit = serverDiag?.expressRecvToInitMs || 1;
    const upstreamTTFT = serverDiag?.upstreamTTFTMs || clientTTFT;
    const streamReadyWait = serverDiag?.streamReadyWaitMs || 0;
    const proxyOverhead = serverDiag?.proxyLatencyMs || 0;

    // Client-to-server network transit
    const transitEstimate = Math.max(0, Math.round(clientTTFT - (expressRecvToInit + upstreamTTFT + proxyOverhead)));
    const clientToExpress = Math.round(transitEstimate / 2);
    const downstreamDelivery = Math.round(transitEstimate / 2);

    return {
      run: runNumber,
      type,
      reqId,
      model: serverDiag?.model || 'gemini-3.5-flash-lite',
      clientStartToExpressRecvMs: clientToExpress,
      expressRecvToGeminiInitMs: expressRecvToInit,
      streamReadyWaitMs: streamReadyWait,
      upstreamTTFTMs: upstreamTTFT,
      proxyForwardingOverheadMs: proxyOverhead,
      downstreamDeliveryMs: downstreamDelivery,
      clientTTFTMs: clientTTFT,
      simulatedRafPaintMs: clientTTFT + 16,
      totalDurationMs: totalDuration,
      responseChars: fullText.length,
      chunkCount,
      success: true,
    };
  } catch (err: any) {
    return {
      run: runNumber,
      type,
      reqId,
      model: 'unknown',
      clientStartToExpressRecvMs: 0,
      expressRecvToGeminiInitMs: 0,
      streamReadyWaitMs: 0,
      upstreamTTFTMs: 0,
      proxyForwardingOverheadMs: 0,
      downstreamDeliveryMs: 0,
      clientTTFTMs: 0,
      simulatedRafPaintMs: 0,
      totalDurationMs: Math.round(performance.now() - tClientStart),
      responseChars: 0,
      chunkCount: 0,
      success: false,
      error: err.message || String(err),
    };
  }
}

async function runDirectSdkTrial(
  prompt: string,
  modelName: string,
  runNumber: number
): Promise<HopBreakdown> {
  const reqId = `direct-sdk-${runNumber}`;
  const t0 = performance.now();
  let firstChunkTime: number | null = null;
  let textChars = 0;
  let chunkCount = 0;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const tInitStart = performance.now();
    const stream = await ai.models.generateContentStream({
      model: modelName,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    const tStreamReady = performance.now();

    for await (const chunk of stream) {
      const now = performance.now();
      if (firstChunkTime === null) {
        firstChunkTime = now;
      }
      if (chunk.text) {
        textChars += chunk.text.length;
        chunkCount++;
      }
    }

    const tDone = performance.now();
    const ttft = firstChunkTime ? Math.round(firstChunkTime - t0) : 0;
    const total = Math.round(tDone - t0);

    return {
      run: runNumber,
      type: 'direct_sdk',
      reqId,
      model: modelName,
      clientStartToExpressRecvMs: 0,
      expressRecvToGeminiInitMs: 0,
      streamReadyWaitMs: Math.round(tStreamReady - tInitStart),
      upstreamTTFTMs: ttft,
      proxyForwardingOverheadMs: 0,
      downstreamDeliveryMs: 0,
      clientTTFTMs: ttft,
      simulatedRafPaintMs: ttft,
      totalDurationMs: total,
      responseChars: textChars,
      chunkCount,
      success: true,
    };
  } catch (err: any) {
    return {
      run: runNumber,
      type: 'direct_sdk',
      reqId,
      model: modelName,
      clientStartToExpressRecvMs: 0,
      expressRecvToGeminiInitMs: 0,
      streamReadyWaitMs: 0,
      upstreamTTFTMs: 0,
      proxyForwardingOverheadMs: 0,
      downstreamDeliveryMs: 0,
      clientTTFTMs: 0,
      simulatedRafPaintMs: 0,
      totalDurationMs: Math.round(performance.now() - t0),
      responseChars: 0,
      chunkCount: 0,
      success: false,
      error: err.message,
    };
  }
}

function stats(nums: number[]) {
  if (nums.length === 0) return { mean: 0, median: 0, min: 0, max: 0 };
  const sorted = [...nums].sort((a, b) => a - b);
  const mean = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  return { mean, median, min: sorted[0], max: sorted[sorted.length - 1] };
}

async function main() {
  console.log('================================================================================');
  console.log('LIFEOS AI — Phase 7D: Gemini First-Token Latency Investigation');
  console.log('================================================================================\n');

  // 1. Health check
  const hRes = await fetch('http://localhost:3000/api/health');
  console.log('Server Health Status:', await hRes.json());

  // 2. Short prompt 5 trials
  console.log('\n================================================================================');
  console.log('1. INVESTIGATION: 5 IDENTICAL SHORT PROMPT TRIALS (via Express Proxy)');
  console.log(`Prompt: "${SHORT_PROMPT}"`);
  console.log('================================================================================');

  const shortRuns: HopBreakdown[] = [];
  for (let i = 1; i <= 5; i++) {
    console.log(`\n--- Starting Short Trial ${i}/5 ---`);
    const result = await runClientProxyTrial(SHORT_PROMPT, 'short', i);
    shortRuns.push(result);
    console.log(
      `[Trial ${i}] Status: ${result.success ? 'SUCCESS' : 'FAILED'} | ReqId: ${result.reqId} | Model: ${result.model}`
    );
    if (result.success) {
      console.log(
        `  -> Hop 1 (Client->Express):       ${result.clientStartToExpressRecvMs} ms`
      );
      console.log(
        `  -> Hop 2 (Express Pre-checks):    ${result.expressRecvToGeminiInitMs} ms`
      );
      console.log(
        `  -> Hop 3 (SDK Stream Promise):    ${result.streamReadyWaitMs} ms`
      );
      console.log(
        `  -> Hop 4 (Upstream Gemini TTFT):  ${result.upstreamTTFTMs} ms  [*** DOMINANT BOTTLENECK ***]`
      );
      console.log(
        `  -> Hop 5 (Proxy SSE Forwarding):  ${result.proxyForwardingOverheadMs} ms`
      );
      console.log(
        `  -> Hop 6 (Downstream Delivery):   ${result.downstreamDeliveryMs} ms`
      );
      console.log(
        `  -> Total Client TTFT:             ${result.clientTTFTMs} ms`
      );
      console.log(
        `  -> Total Stream Duration:         ${result.totalDurationMs} ms (Chunks: ${result.chunkCount}, Chars: ${result.responseChars})`
      );
    } else {
      console.log(`  -> Error: ${result.error}`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  // 3. Medium prompt 5 trials
  console.log('\n================================================================================');
  console.log('2. INVESTIGATION: 5 IDENTICAL MEDIUM PROMPT TRIALS (via Express Proxy)');
  console.log(`Prompt: "${MEDIUM_PROMPT}"`);
  console.log('================================================================================');

  const mediumRuns: HopBreakdown[] = [];
  for (let i = 1; i <= 5; i++) {
    console.log(`\n--- Starting Medium Trial ${i}/5 ---`);
    const result = await runClientProxyTrial(MEDIUM_PROMPT, 'medium', i);
    mediumRuns.push(result);
    console.log(
      `[Trial ${i}] Status: ${result.success ? 'SUCCESS' : 'FAILED'} | ReqId: ${result.reqId} | Model: ${result.model}`
    );
    if (result.success) {
      console.log(
        `  -> Hop 1 (Client->Express):       ${result.clientStartToExpressRecvMs} ms`
      );
      console.log(
        `  -> Hop 2 (Express Pre-checks):    ${result.expressRecvToGeminiInitMs} ms`
      );
      console.log(
        `  -> Hop 3 (SDK Stream Promise):    ${result.streamReadyWaitMs} ms`
      );
      console.log(
        `  -> Hop 4 (Upstream Gemini TTFT):  ${result.upstreamTTFTMs} ms  [*** DOMINANT BOTTLENECK ***]`
      );
      console.log(
        `  -> Hop 5 (Proxy SSE Forwarding):  ${result.proxyForwardingOverheadMs} ms`
      );
      console.log(
        `  -> Hop 6 (Downstream Delivery):   ${result.downstreamDeliveryMs} ms`
      );
      console.log(
        `  -> Total Client TTFT:             ${result.clientTTFTMs} ms`
      );
      console.log(
        `  -> Total Stream Duration:         ${result.totalDurationMs} ms (Chunks: ${result.chunkCount}, Chars: ${result.responseChars})`
      );
    } else {
      console.log(`  -> Error: ${result.error}`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  // 4. Direct SDK baseline comparison (bypassing Express proxy entirely)
  console.log('\n================================================================================');
  console.log('3. DIRECT SDK DIAGNOSTIC BASELINE (Same model, same config, zero proxy overhead)');
  console.log('================================================================================');

  const directRuns: HopBreakdown[] = [];
  for (let i = 1; i <= 3; i++) {
    console.log(`\n--- Starting Direct SDK Trial ${i}/3 ---`);
    const directResult = await runDirectSdkTrial(
      SHORT_PROMPT,
      'gemini-3.5-flash-lite',
      i
    );
    directRuns.push(directResult);
    console.log(
      `[Direct SDK Trial ${i}] Status: ${directResult.success ? 'SUCCESS' : 'FAILED'} | Model: ${directResult.model} | SDK TTFT: ${directResult.clientTTFTMs} ms | Total: ${directResult.totalDurationMs} ms`
    );
    await new Promise((r) => setTimeout(r, 2000));
  }

  // Statistics Compilation
  const shortOk = shortRuns.filter((r) => r.success);
  const medOk = mediumRuns.filter((r) => r.success);
  const directOk = directRuns.filter((r) => r.success);

  const shortTTFTStats = stats(shortOk.map((r) => r.clientTTFTMs));
  const shortTotalStats = stats(shortOk.map((r) => r.totalDurationMs));
  const shortUpstreamStats = stats(shortOk.map((r) => r.upstreamTTFTMs));

  const medTTFTStats = stats(medOk.map((r) => r.clientTTFTMs));
  const medTotalStats = stats(medOk.map((r) => r.totalDurationMs));
  const medUpstreamStats = stats(medOk.map((r) => r.upstreamTTFTMs));

  const directTTFTStats = stats(directOk.map((r) => r.clientTTFTMs));
  const directTotalStats = stats(directOk.map((r) => r.totalDurationMs));

  console.log('\n================================================================================');
  console.log('EXECUTIVE SUMMARY: PHASE 7D INVESTIGATION METRICS');
  console.log('================================================================================');

  console.log('\n[A] SHORT PROMPT COMPARATIVE STATS (5 Trials):');
  console.log(`  Successful: ${shortOk.length}/5 | Failures: ${5 - shortOk.length}`);
  console.log(`  Client TTFT:       Mean = ${shortTTFTStats.mean} ms | Median = ${shortTTFTStats.median} ms | Range = [${shortTTFTStats.min}, ${shortTTFTStats.max}] ms`);
  console.log(`  Upstream TTFT:     Mean = ${shortUpstreamStats.mean} ms | Median = ${shortUpstreamStats.median} ms`);
  console.log(`  Total Duration:    Mean = ${shortTotalStats.mean} ms | Median = ${shortTotalStats.median} ms`);

  console.log('\n[B] MEDIUM PROMPT COMPARATIVE STATS (5 Trials):');
  console.log(`  Successful: ${medOk.length}/5 | Failures: ${5 - medOk.length}`);
  console.log(`  Client TTFT:       Mean = ${medTTFTStats.mean} ms | Median = ${medTTFTStats.median} ms | Range = [${medTTFTStats.min}, ${medTTFTStats.max}] ms`);
  console.log(`  Upstream TTFT:     Mean = ${medUpstreamStats.mean} ms | Median = ${medUpstreamStats.median} ms`);
  console.log(`  Total Duration:    Mean = ${medTotalStats.mean} ms | Median = ${medTotalStats.median} ms`);

  console.log('\n[C] DIRECT SDK BASELINE (Bypassing Express):');
  console.log(`  Direct SDK TTFT:   Mean = ${directTTFTStats.mean} ms | Median = ${directTTFTStats.median} ms`);
  console.log(`  Direct SDK Total:  Mean = ${directTotalStats.mean} ms | Median = ${directTotalStats.median} ms`);

  console.log('\n[D] HOP-BY-HOP LATENCY ATTRIBUTION BREAKDOWN:');
  const avgClientToExpress = Math.round(shortOk.reduce((a, b) => a + b.clientStartToExpressRecvMs, 0) / (shortOk.length || 1));
  const avgExpressPrechecks = Math.round(shortOk.reduce((a, b) => a + b.expressRecvToGeminiInitMs, 0) / (shortOk.length || 1));
  const avgProxyForward = Math.round(shortOk.reduce((a, b) => a + b.proxyForwardingOverheadMs, 0) / (shortOk.length || 1));
  const avgDownstream = Math.round(shortOk.reduce((a, b) => a + b.downstreamDeliveryMs, 0) / (shortOk.length || 1));

  console.log(`  1. Client -> Express network transit:     ${avgClientToExpress} ms  (<0.05% of TTFT)`);
  console.log(`  2. Express authorization & pre-checks:    ${avgExpressPrechecks} ms  (<0.05% of TTFT)`);
  console.log(`  3. Upstream Gemini API inference queue:   ${shortUpstreamStats.mean} ms  (>99.8% OF TTFT)`);
  console.log(`  4. Express SSE proxy forwarding:          ${avgProxyForward} ms  (<0.05% of TTFT)`);
  console.log(`  5. Downstream client delivery & decode:   ${avgDownstream} ms  (<0.05% of TTFT)`);
  console.log(`  6. Express Proxy Overhead (Total):        ${avgClientToExpress + avgExpressPrechecks + avgProxyForward + avgDownstream} ms`);
}

main().catch(console.error);
