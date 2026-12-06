import React, { useState } from 'react';
import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import {
  apiGeneratePractice,
  apiRunOrFeedback,
  type CodeDiagnosticResponse,
  type PracticeExerciseResponse,
} from '../lib/aiApi';
import { savePracticeSubmissionDoc } from '../lib/firebase';
import type { PlatformConfig, PracticeSubmission, UserProfile } from '../types/aevia';

interface PracticeCentreViewProps {
  profile: UserProfile;
  platformConfig: PlatformConfig;
  submissions: PracticeSubmission[];
  onSubmissionSaved: (sub: PracticeSubmission) => void;
}

const ACTIVITIES = [
  { id: 'predict-output', label: 'Predict Output' },
  { id: 'find-error', label: 'Find Error' },
  { id: 'complete-code', label: 'Complete Code' },
  { id: 'write-program', label: 'Write Program' },
  { id: 'logic-builder', label: 'Logic Builder' },
  { id: 'debugging', label: 'Debugging' },
  { id: 'real-world', label: 'Real-World' },
];

export const PracticeCentreView: React.FC<PracticeCentreViewProps> = ({
  profile,
  platformConfig,
  submissions,
  onSubmissionSaved,
}) => {
  const [activityType, setActivityType] = useState('predict-output');
  const [language, setLanguage] = useState(profile.targetLanguage || 'Python');
  const [difficulty, setDifficulty] = useState('beginner');
  const [topicHint, setTopicHint] = useState('');
  const [exercise, setExercise] = useState<PracticeExerciseResponse | null>(null);
  const [studentAnswer, setStudentAnswer] = useState('');
  const [hintStep, setHintStep] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<CodeDiagnosticResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLoadChallenge = async () => {
    setError(null);
    setEvaluation(null);
    setHintStep(0);
    setShowSolution(false);
    setLoading(true);
    try {
      const ex = await apiGeneratePractice({
        activityType,
        language,
        difficulty,
        topicTitle: topicHint,
      });
      setExercise(ex);
      setStudentAnswer(
        activityType === 'predict-output' ? '' : ex.starterCode
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate exercise.');
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluate = async () => {
    if (!exercise || !studentAnswer.trim()) return;
    setError(null);
    setEvaluating(true);
    try {
      let evalRes: CodeDiagnosticResponse;
      if (activityType === 'predict-output') {
        const normalizedStudent = studentAnswer.trim().replace(/\r\n/g, '\n');
        const normalizedExpected = exercise.expectedOutput.trim().replace(/\r\n/g, '\n');
        const exactMatch = normalizedStudent === normalizedExpected;
        evalRes = exactMatch
          ? {
              hasError: false,
              errorType: 'None',
              simulatedStdout: normalizedExpected,
              simulatedStderr: '',
              explanation: `Exact output matched! ${exercise.explanation}`,
              logicalHint: '',
              efficiencyTip: '',
              isCorrect: true,
              scoreOutOf10: 10,
            }
          : await apiRunOrFeedback({
              mode: 'evaluate',
              language,
              code: exercise.starterCode,
              actualOutput: studentAnswer,
              problemPrompt: `Student predicted output "${studentAnswer}" for expected output "${exercise.expectedOutput}". Evaluate closeness and explain why.`,
            });
      } else {
        evalRes = await apiRunOrFeedback({
          mode: 'evaluate',
          language,
          code: studentAnswer,
          problemPrompt: `${exercise.title}: ${exercise.instructions} (Expected Output: ${exercise.expectedOutput})`,
        });
      }
      setEvaluation(evalRes);

      const saved = await savePracticeSubmissionDoc(profile.uid, {
        activityType,
        language,
        title: exercise.title,
        difficulty,
        isCorrect: evalRes.isCorrect,
        scoreOutOf10: evalRes.scoreOutOf10,
      });
      onSubmissionSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Programming Practice Centre
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Build problem-solving logic across 7 interactive challenge modes with progressive hints and AI grading.
        </p>
      </div>

      {/* Activity Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
        {ACTIVITIES.map((act) => (
          <button
            key={act.id}
            type="button"
            onClick={() => {
              setActivityType(act.id);
              setExercise(null);
              setEvaluation(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activityType === act.id
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {act.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Language
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {platformConfig.languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Difficulty
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Topic Focus (optional)
          </label>
          <input
            type="text"
            value={topicHint}
            onChange={(e) => setTopicHint(e.target.value)}
            placeholder="e.g., Loops, Recursion, Pointers"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleLoadChallenge}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Generating...' : 'Generate Challenge'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {exercise && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {language} · {difficulty} · {ACTIVITIES.find((a) => a.id === activityType)?.label}
            </div>
            <h2 className="font-display text-lg font-bold">{exercise.title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {exercise.instructions}
            </p>

            {activityType === 'logic-builder' && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div>
                  <strong className="text-blue-700 dark:text-blue-400">
                    Problem → Logic → Algorithm:
                  </strong>
                  <ol className="list-decimal pl-4 mt-1 space-y-1 text-slate-600 dark:text-slate-300">
                    {exercise.logicSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
                <div>
                  <strong className="text-blue-700 dark:text-blue-400">Flowchart Path:</strong>
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    {exercise.flowchartSteps.join(' → ')}
                  </div>
                </div>
              </div>
            )}

            {exercise.starterCode && (
              <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                {exercise.starterCode}
              </pre>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setHintStep((s) => Math.min(s + 1, 2))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                {hintStep === 0 ? 'Show Hint 1' : hintStep === 1 ? 'Show Hint 2' : 'Hints Shown'}
              </button>
              <button
                type="button"
                onClick={() => setShowSolution((v) => !v)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                {showSolution ? 'Hide Solution' : 'View Solution'}
              </button>
            </div>

            {hintStep >= 1 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <div><strong>Hint 1:</strong> {exercise.hint1}</div>
                {hintStep >= 2 && <div><strong>Hint 2:</strong> {exercise.hint2}</div>}
              </div>
            )}

            {showSolution && (
              <div className="space-y-2">
                <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                  {exercise.solutionCode}
                </pre>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {exercise.explanation}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-base font-bold">
              {activityType === 'predict-output'
                ? 'Your Predicted Output'
                : 'Your Solution Code'}
            </h3>
            <textarea
              rows={12}
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder={
                activityType === 'predict-output'
                  ? 'Type exact expected output...'
                  : 'Edit or write your code here...'
              }
              spellCheck={false}
              className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs sm:text-sm"
            />
            <button
              type="button"
              disabled={evaluating || !studentAnswer.trim()}
              onClick={handleEvaluate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {evaluating ? 'Evaluating...' : 'Submit & Evaluate'}
            </button>

            {evaluation && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  evaluation.isCorrect
                    ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                    : 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {evaluation.isCorrect ? 'Correct Solution' : 'Needs Improvement'}
                  </span>
                  <span className="font-mono tabular-nums">Score: {evaluation.scoreOutOf10}/10</span>
                </div>
                <p>{evaluation.explanation}</p>
                {evaluation.efficiencyTip && (
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong>Tip:</strong> {evaluation.efficiencyTip}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Submissions Score Tracker */}
      {submissions.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="font-display text-sm font-bold mb-3">Recent Practice History</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {submissions.slice(0, 6).map((sub) => (
              <div key={sub.id} className="py-2 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold">{sub.title}</span>
                  <span className="text-slate-500 ml-2">
                    · {sub.language} · {sub.activityType}
                  </span>
                </div>
                <span className="font-mono font-semibold tabular-nums">
                  {sub.scoreOutOf10}/10
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
