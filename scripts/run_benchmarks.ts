/**
 * LIFEOS AI - Benchmark Validation Runner (Phase 7C)
 * Measures TTFT, total duration, chunk intervals, response lengths, and failover behavior.
 */

interface RunMetric {
  run: number;
  promptType: 'short' | 'medium';
  prompt: string;
  ttftMs: number;
  totalDurationMs: number;
  chunkCount: number;
  avgChunkIntervalMs: number;
  responseLengthChars: number;
  firstChunkLength: number;
  success: boolean;
  error?: string;
  fullText: string;
}

async function runSingleBenchmark(
  prompt: string,
  promptType: 'short' | 'medium',
  runNumber: number,
  systemInstruction?: string
): Promise<RunMetric> {
  const t0 = performance.now();
  let firstChunkTime: number | null = null;
  let chunkTimes: number[] = [];
  let chunkCount = 0;
  let fullText = '';
  let firstChunkLength = 0;

  try {
    const res = await fetch('http://localhost:3000/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', text: prompt }],
        systemInstruction,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        run: runNumber,
        promptType,
        prompt,
        ttftMs: 0,
        totalDurationMs: performance.now() - t0,
        chunkCount: 0,
        avgChunkIntervalMs: 0,
        responseLengthChars: 0,
        firstChunkLength: 0,
        success: false,
        error: `HTTP ${res.status}: ${errText}`,
        fullText: '',
      };
    }

    if (!res.body) {
      throw new Error('No response body');
    }

    const reader = res.body.getReader();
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
          if (parsed.text) {
            if (firstChunkTime === null) {
              firstChunkTime = now;
              firstChunkLength = parsed.text.length;
            }
            chunkTimes.push(now);
            chunkCount++;
            fullText += parsed.text;
          }
        } catch (e: any) {
          if (e.message?.includes('SSE error')) throw e;
          // non-JSON raw chunk fallback
          if (dataStr && dataStr !== '[DONE]') {
            if (firstChunkTime === null) {
              firstChunkTime = now;
              firstChunkLength = dataStr.length;
            }
            chunkTimes.push(now);
            chunkCount++;
            fullText += dataStr;
          }
        }
      }
    }

    try {
      await reader.cancel();
    } catch {}

    const tEnd = performance.now();
    const ttftMs = firstChunkTime !== null ? firstChunkTime - t0 : tEnd - t0;
    const totalDurationMs = tEnd - t0;

    let intervals: number[] = [];
    for (let i = 1; i < chunkTimes.length; i++) {
      intervals.push(chunkTimes[i] - chunkTimes[i - 1]);
    }
    const avgChunkIntervalMs =
      intervals.length > 0
        ? intervals.reduce((a, b) => a + b, 0) / intervals.length
        : 0;

    return {
      run: runNumber,
      promptType,
      prompt,
      ttftMs: Math.round(ttftMs),
      totalDurationMs: Math.round(totalDurationMs),
      chunkCount,
      avgChunkIntervalMs: Math.round(avgChunkIntervalMs),
      responseLengthChars: fullText.length,
      firstChunkLength,
      success: true,
      fullText,
    };
  } catch (err: any) {
    return {
      run: runNumber,
      promptType,
      prompt,
      ttftMs: 0,
      totalDurationMs: Math.round(performance.now() - t0),
      chunkCount,
      avgChunkIntervalMs: 0,
      responseLengthChars: fullText.length,
      firstChunkLength,
      success: false,
      error: err.message || String(err),
      fullText,
    };
  }
}

function calculateStats(values: number[]) {
  if (values.length === 0) return { mean: 0, median: 0, min: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / sorted.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 !== 0
      ? sorted[mid]
      : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  return {
    mean: Math.round(mean),
    median: Math.round(median),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

async function main() {
  console.log('====================================================');
  console.log('LIFEOS AI - Phase 7C: Benchmark Validation Execution');
  console.log('====================================================\n');

  // Check health first
  const healthRes = await fetch('http://localhost:3000/api/health');
  const healthData = await healthRes.json();
  console.log('Health check status:', healthData);

  const shortPrompt = 'Explain Pareto efficiency in 2 sentences.';
  const mediumPrompt =
    'Provide a 4-step framework for managing executive cognitive fatigue with tactical morning routines.';

  const shortResults: RunMetric[] = [];
  const mediumResults: RunMetric[] = [];

  console.log('\n--- 1. Testing Short Prompt (5 Iterations) ---');
  console.log(`Prompt: "${shortPrompt}"`);

  for (let i = 1; i <= 5; i++) {
    console.log(`  [Short Run ${i}/5 starting at ${new Date().toISOString()}]`);
    const metric = await runSingleBenchmark(shortPrompt, 'short', i);
    shortResults.push(metric);
    console.log(
      `  -> Short Run ${i}: TTFT: ${metric.ttftMs}ms | Total: ${metric.totalDurationMs}ms | Chunks: ${metric.chunkCount} | Chars: ${metric.responseLengthChars} | Success: ${metric.success}`
    );
    if (!metric.success) {
      console.log(`     Error details: ${metric.error}`);
    }
    // Give 3s pause to allow server in-flight lock to fully release and keep within rate limits
    await new Promise((r) => setTimeout(r, 3000));
  }

  console.log('\n--- 2. Testing Medium Prompt (5 Iterations) ---');
  console.log(`Prompt: "${mediumPrompt}"`);

  for (let i = 1; i <= 5; i++) {
    console.log(`  [Medium Run ${i}/5 starting at ${new Date().toISOString()}]`);
    const metric = await runSingleBenchmark(mediumPrompt, 'medium', i);
    mediumResults.push(metric);
    console.log(
      `  -> Medium Run ${i}: TTFT: ${metric.ttftMs}ms | Total: ${metric.totalDurationMs}ms | Chunks: ${metric.chunkCount} | Chars: ${metric.responseLengthChars} | Success: ${metric.success}`
    );
    if (!metric.success) {
      console.log(`     Error details: ${metric.error}`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }

  // Concise vs Detailed Comparison Test
  console.log('\n--- 3. Testing Concise Mode vs Detailed Mode Comparison ---');
  const conciseInstruction =
    'You are LIFEOS AI, an intelligent, calm, disciplined, and practical everyday life assistant. ' +
    'Provide a direct, high-density, concise response. Emphasize bullet points and eliminate conversational filler. ' +
    'Never claim professional medical, legal, or financial liability.';

  console.log('Running Medium Prompt in Concise Mode...');
  const conciseMetric = await runSingleBenchmark(
    mediumPrompt,
    'medium',
    1,
    conciseInstruction
  );
  console.log(
    `Concise Mode: TTFT: ${conciseMetric.ttftMs}ms | Total: ${conciseMetric.totalDurationMs}ms | Chunks: ${conciseMetric.chunkCount} | Chars: ${conciseMetric.responseLengthChars} | Success: ${conciseMetric.success}`
  );

  // Compute Statistics
  const shortSuccessful = shortResults.filter((r) => r.success);
  const shortTTFTStats = calculateStats(shortSuccessful.map((r) => r.ttftMs));
  const shortTotalStats = calculateStats(
    shortSuccessful.map((r) => r.totalDurationMs)
  );
  const shortCharStats = calculateStats(
    shortSuccessful.map((r) => r.responseLengthChars)
  );
  const shortChunkStats = calculateStats(
    shortSuccessful.map((r) => r.chunkCount)
  );
  const shortIntervalStats = calculateStats(
    shortSuccessful.map((r) => r.avgChunkIntervalMs)
  );

  const mediumSuccessful = mediumResults.filter((r) => r.success);
  const mediumTTFTStats = calculateStats(mediumSuccessful.map((r) => r.ttftMs));
  const mediumTotalStats = calculateStats(
    mediumSuccessful.map((r) => r.totalDurationMs)
  );
  const mediumCharStats = calculateStats(
    mediumSuccessful.map((r) => r.responseLengthChars)
  );
  const mediumChunkStats = calculateStats(
    mediumSuccessful.map((r) => r.chunkCount)
  );
  const mediumIntervalStats = calculateStats(
    mediumSuccessful.map((r) => r.avgChunkIntervalMs)
  );

  console.log('\n====================================================');
  console.log('SUMMARY BENCHMARK REPORT');
  console.log('====================================================');
  console.log('\nSHORT PROMPT ("Explain Pareto efficiency in 2 sentences."):');
  console.log(`  Runs: 5 total | Successful: ${shortSuccessful.length} | Failed: ${shortResults.length - shortSuccessful.length}`);
  console.log(`  TTFT: Mean = ${shortTTFTStats.mean}ms, Median = ${shortTTFTStats.median}ms, Range = [${shortTTFTStats.min || 0}ms, ${shortTTFTStats.max || 0}ms]`);
  console.log(`  Total Duration: Mean = ${shortTotalStats.mean}ms, Median = ${shortTotalStats.median}ms, Range = [${shortTotalStats.min || 0}ms, ${shortTotalStats.max || 0}ms]`);
  console.log(`  Response Length: Mean = ${shortCharStats.mean} chars, Median = ${shortCharStats.median} chars`);
  console.log(`  Chunks: Mean = ${shortChunkStats.mean}, Avg Interval = ${shortIntervalStats.mean}ms`);

  console.log('\nMEDIUM PROMPT ("Provide a 4-step framework..."):');
  console.log(`  Runs: 5 total | Successful: ${mediumSuccessful.length} | Failed: ${mediumResults.length - mediumSuccessful.length}`);
  console.log(`  TTFT: Mean = ${mediumTTFTStats.mean}ms, Median = ${mediumTTFTStats.median}ms, Range = [${mediumTTFTStats.min || 0}ms, ${mediumTTFTStats.max || 0}ms]`);
  console.log(`  Total Duration: Mean = ${mediumTotalStats.mean}ms, Median = ${mediumTotalStats.median}ms, Range = [${mediumTotalStats.min || 0}ms, ${mediumTotalStats.max || 0}ms]`);
  console.log(`  Response Length: Mean = ${mediumCharStats.mean} chars, Median = ${mediumCharStats.median} chars`);
  console.log(`  Chunks: Mean = ${mediumChunkStats.mean}, Avg Interval = ${mediumIntervalStats.mean}ms`);

  console.log('\nCONCISE VS DETAILED RATIO:');
  console.log(`  Detailed Mean Chars: ${mediumCharStats.mean} chars | Concise Chars: ${conciseMetric.responseLengthChars} chars (Ratio: ${Math.round((conciseMetric.responseLengthChars / (mediumCharStats.mean || 1)) * 100)}%)`);
  console.log(`  Detailed Mean Total Duration: ${mediumTotalStats.mean}ms | Concise Duration: ${conciseMetric.totalDurationMs}ms (Speedup: ${Math.round(((mediumTotalStats.mean - conciseMetric.totalDurationMs) / (mediumTotalStats.mean || 1)) * 100)}%)`);

  console.log('\n--- SAMPLE OUTPUT QUALITY AUDIT ---');
  console.log('\n[Short Prompt Sample Run 1 Text]:');
  console.log(shortResults.find((r) => r.success)?.fullText || 'N/A');
  console.log('\n[Medium Prompt Sample Run 1 Text (Excerpt)]:\n');
  const medSample = mediumResults.find((r) => r.success)?.fullText || 'N/A';
  console.log(medSample.slice(0, 600) + '...\n');
  console.log('\n[Concise Mode Sample Text]:\n');
  console.log(conciseMetric.fullText);
}

main().catch((err) => {
  console.error('Benchmark suite error:', err);
  process.exit(1);
});
