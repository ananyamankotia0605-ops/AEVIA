import React, { useState } from 'react';
import { BookOpen, Code2, HelpCircle } from 'lucide-react';
import { LANGUAGE_TRACKS } from '../data/languageCurricula';
import type { AppRoute } from '../types/aevia';

interface LanguageHubViewProps {
  initialLanguage?: string;
  onNavigate: (
    route: AppRoute,
    context?: { topicTitle?: string; code?: string; language?: string }
  ) => void;
}

export const LanguageHubView: React.FC<LanguageHubViewProps> = ({
  initialLanguage,
  onNavigate,
}) => {
  const [selectedId, setSelectedId] = useState(initialLanguage || LANGUAGE_TRACKS[0].id);
  const track = LANGUAGE_TRACKS.find((t) => t.id === selectedId) || LANGUAGE_TRACKS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Programming Language Tracks
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Dedicated learning paths, syntax rules, progressive exercises, and viva starters—strictly isolated per language.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
        {LANGUAGE_TRACKS.map((lang) => (
          <button
            key={lang.id}
            type="button"
            onClick={() => setSelectedId(lang.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              selectedId === lang.id
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {track.executionLabel}
            </div>
            <h2 className="font-display text-xl font-bold mb-2">{track.name} Curriculum</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{track.tagline}</p>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 mb-5">
              <strong>Core Syntax:</strong> {track.syntaxSummary}
            </div>

            <div className="space-y-2">
              {track.learningPath.map((moduleName, idx) => (
                <div
                  key={moduleName}
                  className="flex items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0 text-sm"
                >
                  <span>
                    <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                      0{idx + 1}
                    </span>
                    {moduleName}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('tutor', { topicTitle: moduleName, language: track.id })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Learn
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display text-base font-bold mb-3">Common {track.name} Viva Questions</h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {track.vivaQuestions.map((vq, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <HelpCircle className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                  <span>{vq}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('viva', { language: track.id })}
              className="mt-4 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Practise Live AI Viva in {track.name} →
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-base font-bold">
              Progressive Coding Exercises ({track.name})
            </h3>
            <div className="space-y-3">
              {track.exercises.map((ex) => (
                <div
                  key={ex.title}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      {ex.level}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('playground', {
                          code: ex.starterCode,
                          language: track.id,
                          topicTitle: ex.title,
                        })
                      }
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      Solve in Playground
                    </button>
                  </div>
                  <div className="font-display text-sm font-bold">{ex.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{ex.prompt}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold">Starter Template</h3>
              <button
                type="button"
                onClick={() =>
                  onNavigate('playground', {
                    code: track.sampleCode,
                    language: track.id,
                  })
                }
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open in Lab →
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
              {track.sampleCode}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
