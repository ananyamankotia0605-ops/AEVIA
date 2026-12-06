import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { LANGUAGE_TRACKS } from '../data/languageCurricula';
import { apiRunOrFeedback, type CodeDiagnosticResponse } from '../lib/aiApi';
import {
  runJavaScriptInWorker,
  runSqlInBrowser,
  type ExecutionOutcome,
} from '../lib/codeRunner';

interface CodingPlaygroundViewProps {
  initialLanguage?: string;
  initialCode?: string;
  initialPrompt?: string;
}

export const CodingPlaygroundView: React.FC<CodingPlaygroundViewProps> = ({
  initialLanguage,
  initialCode,
  initialPrompt,
}) => {
  const [language, setLanguage] = useState(initialLanguage || 'Python');
  const currentTrack =
    LANGUAGE_TRACKS.find((t) => t.id === language) || LANGUAGE_TRACKS[2];

  const [code, setCode] = useState(initialCode || currentTrack.sampleCode);
  const [stdin, setStdin] = useState('');
  const [problemPrompt, setProblemPrompt] = useState(initialPrompt || '');
  const [running, setRunning] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [outcome, setOutcome] = useState<ExecutionOutcome | null>(null);
  const [aiFeedback, setAiFeedback] = useState<CodeDiagnosticResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialLanguage) setLanguage(initialLanguage);
    if (initialCode) setCode(initialCode);
    if (initialPrompt) setProblemPrompt(initialPrompt);
  }, [initialLanguage, initialCode, initialPrompt]);

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    const nextTrack = LANGUAGE_TRACKS.find((t) => t.id === nextLang) || LANGUAGE_TRACKS[0];
    setCode(nextTrack.sampleCode);
    setOutcome(null);
    setAiFeedback(null);
    setError(null);
  };

  const handleRun = async () => {
    setError(null);
    setAiFeedback(null);
    setRunning(true);
    try {
      if (language === 'JavaScript') {
        const res = await runJavaScriptInWorker(code);
        setOutcome(res);
      } else if (language === 'SQL') {
        const res = runSqlInBrowser(code);
        setOutcome(res);
      } else if (language === 'HTML & CSS') {
        setOutcome({
          mode: 'browser-html',
          stdout: 'Rendered live inside the sandboxed preview pane.',
          stderr: '',
          executionTimeMs: 1,
        });
      } else {
        const sim = await apiRunOrFeedback({
          mode: 'simulate',
          language,
          code,
          stdin,
          problemPrompt,
        });
        setOutcome({
          mode: 'ai-simulated',
          stdout: sim.simulatedStdout || '(No standard output)',
          stderr: sim.simulatedStderr || '',
          executionTimeMs: 0,
        });
        setAiFeedback(sim);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleAiAssist = async (mode: 'hint' | 'explain-error') => {
    setError(null);
    setAiBusy(true);
    try {
      const res = await apiRunOrFeedback({
        mode,
        language,
        code,
        stdin,
        actualOutput: outcome?.stdout,
        errorMessage: outcome?.stderr,
        problemPrompt,
      });
      setAiFeedback(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI assistant error.');
    } finally {
      setAiBusy(false);
    }
  };

  const lineCount = code.split('\n').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Interactive Coding Playground
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Execution Mode: <strong>{currentTrack.executionLabel}</strong> · Browser sandbox for JS/SQL/HTML &amp; AI trace simulation for C/C++/Python/Java.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {LANGUAGE_TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setCode(currentTrack.sampleCode);
              setOutcome(null);
              setAiFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Running...' : 'Run Code'}
          </button>
        </div>
      </div>

      {/* Sample Exercises Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-medium">Sample Programs:</span>
        <button
          type="button"
          onClick={() => {
            setCode(currentTrack.sampleCode);
            setProblemPrompt('');
          }}
          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-600 cursor-pointer"
        >
          Starter Demo
        </button>
        {currentTrack.exercises.map((ex) => (
          <button
            key={ex.title}
            type="button"
            onClick={() => {
              setCode(ex.starterCode);
              setProblemPrompt(`${ex.title}: ${ex.prompt}`);
              setOutcome(null);
              setAiFeedback(null);
            }}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-600 cursor-pointer"
          >
            {ex.title}
          </button>
        ))}
      </div>

      {problemPrompt && (
        <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-slate-800 dark:text-slate-200">
          <strong className="text-blue-800 dark:text-blue-300">Active Practice Problem:</strong>{' '}
          {problemPrompt}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Code Editor */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">{language} Editor</span>
            <span className="tabular-nums">{lineCount} lines</span>
          </div>
          <div className="flex flex-1 min-h-[340px]">
            <div className="py-3 px-2.5 bg-slate-900/80 text-slate-500 font-mono text-xs select-none text-right tabular-nums border-r border-slate-800">
              {Array.from({ length: lineCount }).map((_, idx) => (
                <div key={idx} className="leading-6">
                  {idx + 1}
                </div>
              ))}
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="flex-1 p-3 bg-transparent font-mono text-xs sm:text-sm leading-6 text-slate-100 focus:outline-none resize-none"
            />
          </div>

          {language !== 'HTML & CSS' && language !== 'SQL' && (
            <div className="border-t border-slate-800 p-3 bg-slate-900/60">
              <label className="block text-[11px] font-mono text-slate-400 mb-1">
                Standard Input (stdin, optional)
              </label>
              <input
                type="text"
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                placeholder="e.g., 5 10"
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 font-mono text-xs text-slate-100"
              />
            </div>
          )}
        </div>

        {/* Output Console & AI Diagnostics */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Terminal className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>
                  {language === 'HTML & CSS' ? 'Sandboxed Browser Preview' : 'Output Console'}
                </span>
              </div>
              {outcome && (
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {outcome.mode === 'ai-simulated'
                    ? 'AI Trace Simulation'
                    : `Executed in ${outcome.executionTimeMs}ms`}
                </span>
              )}
            </div>

            {language === 'HTML & CSS' ? (
              <iframe
                title="HTML CSS Live Preview"
                sandbox="allow-scripts"
                srcDoc={code}
                className="w-full flex-1 min-h-[220px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              />
            ) : (
              <div className="flex-1 min-h-[200px] space-y-3">
                {outcome?.stderr && (
                  <pre className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-mono text-red-700 dark:text-red-300 whitespace-pre-wrap">
                    {outcome.stderr}
                  </pre>
                )}

                {outcome?.tableRows && outcome.tableRows.length > 0 ? (
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800">
                        <tr>
                          {Object.keys(outcome.tableRows[0]).map((col) => (
                            <th key={col} className="px-3 py-2 font-semibold">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {outcome.tableRows.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 font-mono tabular-nums">
                                {String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono min-h-[160px] whitespace-pre-wrap overflow-x-auto">
                    {outcome ? outcome.stdout : 'Click "Run Code" to execute or trace your program.'}
                  </pre>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => handleAiAssist('hint')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Get Logical Hint
              </button>
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => handleAiAssist('explain-error')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                {aiBusy ? 'Analyzing...' : 'Explain Error & Efficiency'}
              </button>
            </div>
          </div>

          {aiFeedback && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
              <div className="font-display font-bold text-slate-900 dark:text-white">
                AI Code Mentor Feedback
              </div>
              {aiFeedback.logicalHint && (
                <p className="text-slate-700 dark:text-slate-200">
                  <strong>Hint:</strong> {aiFeedback.logicalHint}
                </p>
              )}
              {aiFeedback.explanation && (
                <p className="text-slate-600 dark:text-slate-300">{aiFeedback.explanation}</p>
              )}
              {aiFeedback.efficiencyTip && (
                <p className="text-blue-700 dark:text-blue-400">
                  <strong>Efficiency Tip:</strong> {aiFeedback.efficiencyTip}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
