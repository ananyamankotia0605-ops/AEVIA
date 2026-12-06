import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { apiVivaStep } from '../lib/aiApi';
import {
  deleteFlashcardDoc,
  saveFlashcardDoc,
  saveVivaSessionDoc,
  updateFlashcardReview,
  updateVivaSessionDoc,
} from '../lib/firebase';
import type {
  Flashcard,
  PlatformConfig,
  Syllabus,
  UserProfile,
  VivaSession,
  VivaTurn,
} from '../types/aevia';

interface VivaAndRevisionViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  vivaSessions: VivaSession[];
  flashcards: Flashcard[];
  platformConfig: PlatformConfig;
  initialLanguage?: string;
  initialTab?: 'viva' | 'revision';
  onVivaSaved: (session: VivaSession) => void;
  onFlashcardSaved: (card: Flashcard) => void;
  onFlashcardUpdated: (card: Flashcard) => void;
  onFlashcardDeleted: (id: string) => void;
  onGoUpgrade: () => void;
}

export const VivaAndRevisionView: React.FC<VivaAndRevisionViewProps> = ({
  profile,
  activeSyllabus,
  vivaSessions,
  flashcards,
  platformConfig,
  initialLanguage,
  initialTab,
  onVivaSaved,
  onFlashcardSaved,
  onFlashcardUpdated,
  onFlashcardDeleted,
  onGoUpgrade,
}) => {
  const [tab, setTab] = useState<'viva' | 'revision'>(initialTab || 'viva');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [vivaLevel, setVivaLevel] = useState<'beginner' | 'university' | 'practical' | 'advanced'>('university');
  const [language, setLanguage] = useState(
    initialLanguage || activeSyllabus?.programmingLanguages[0] || profile.targetLanguage || 'C'
  );
  const [subjectName, setSubjectName] = useState(activeSyllabus?.subjectName || 'Programming');
  const [activeSession, setActiveSession] = useState<VivaSession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<string>('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [loadingViva, setLoadingViva] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Flashcard study state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newTopic, setNewTopic] = useState('');

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;

  const topicsList = activeSyllabus
    ? activeSyllabus.units.flatMap((u) => u.topics.map((t) => t.title)).slice(0, 12)
    : ['Variables', 'Loops', 'Functions', 'Arrays', 'Pointers/References', 'Recursion'];

  const handleStartViva = async () => {
    if (!limits.vivaEnabled) {
      setError('AI Programming Viva Simulator requires Premium (demo toggle available in Plan & Limits).');
      return;
    }
    setError(null);
    setLoadingViva(true);
    try {
      const res = await apiVivaStep({
        action: 'start',
        level: vivaLevel,
        language,
        subjectName,
        topics: topicsList,
        history: [],
      });
      const created = await saveVivaSessionDoc(profile.uid, {
        level: vivaLevel,
        language,
        subjectName,
        avgScore: 0,
        turnsCount: 0,
        turns: [],
      });
      setActiveSession(created);
      onVivaSaved(created);
      setCurrentQuestion(res.nextQuestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start viva.');
    } finally {
      setLoadingViva(false);
    }
  };

  const handleSubmitVivaAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !studentAnswer.trim()) return;
    setError(null);
    setLoadingViva(true);
    try {
      const ans = studentAnswer.trim();
      setStudentAnswer('');
      const res = await apiVivaStep({
        action: 'answer',
        level: vivaLevel,
        language,
        subjectName,
        topics: topicsList,
        history: activeSession.turns.map((t) => ({ question: t.question, answer: t.answer })),
        currentQuestion,
        studentAnswer: ans,
      });

      const newTurn: VivaTurn = {
        question: currentQuestion,
        answer: ans,
        scoreOutOf10: res.evaluation?.scoreOutOf10 ?? 7,
        feedback: res.evaluation?.feedback ?? '',
        suggestedAnswer: res.evaluation?.suggestedAnswer ?? '',
        missingConcepts: res.evaluation?.missingConcepts ?? [],
      };

      const nextTurns = [...activeSession.turns, newTurn];
      const avgScore =
        Math.round(
          (nextTurns.reduce((a, b) => a + b.scoreOutOf10, 0) / nextTurns.length) * 10
        ) / 10;

      await updateVivaSessionDoc(profile.uid, activeSession.id, {
        avgScore,
        turnsCount: nextTurns.length,
        turns: nextTurns,
      });

      const updated = {
        ...activeSession,
        avgScore,
        turnsCount: nextTurns.length,
        turns: nextTurns,
      };
      setActiveSession(updated);
      onVivaSaved(updated);
      setCurrentQuestion(res.nextQuestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Viva evaluation error.');
    } finally {
      setLoadingViva(false);
    }
  };

  const handleReviewCard = async (card: Flashcard, quality: 'again' | 'good' | 'easy') => {
    const nextInterval =
      quality === 'again' ? 1 : quality === 'good' ? Math.max(3, card.intervalDays * 2) : Math.max(7, card.intervalDays * 3);
    const nextMistakes = quality === 'again' ? card.mistakesCount + 1 : card.mistakesCount;
    const nextDate = new Date(Date.now() + nextInterval * 86400000).toISOString();

    await updateFlashcardReview(profile.uid, card.id, nextMistakes, nextInterval, nextDate);
    onFlashcardUpdated({
      ...card,
      mistakesCount: nextMistakes,
      intervalDays: nextInterval,
      nextReviewAt: nextDate,
    });
    setFlipped(false);
    setCardIdx((idx) => (flashcards.length > 0 ? (idx + 1) % flashcards.length : 0));
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    const created = await saveFlashcardDoc(profile.uid, {
      topic: newTopic.trim() || 'Core Revision',
      language,
      front: newFront.trim(),
      back: newBack.trim(),
      mistakesCount: 0,
      intervalDays: 1,
      nextReviewAt: new Date().toISOString(),
    });
    onFlashcardSaved(created);
    setNewFront('');
    setNewBack('');
    setNewTopic('');
  };

  const currentCard = flashcards[cardIdx % Math.max(1, flashcards.length)] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Viva Simulator &amp; Smart Revision
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Practise conversational practical vivas one question at a time and drill spaced-repetition flashcards.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('viva')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'viva'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            AI Viva Simulator
          </button>
          <button
            type="button"
            onClick={() => setTab('revision')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'revision'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Smart Revision ({flashcards.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          {!limits.vivaEnabled && (
            <button type="button" onClick={onGoUpgrade} className="font-semibold underline cursor-pointer">
              Upgrade Demo
            </button>
          )}
        </div>
      )}

      {tab === 'viva' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Viva Type</label>
              <select
                value={vivaLevel}
                onChange={(e) => setVivaLevel(e.target.value as 'beginner' | 'university' | 'practical' | 'advanced')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="beginner">Beginner Viva</option>
                <option value="university">University Viva</option>
                <option value="practical">Practical Lab Viva</option>
                <option value="advanced">Advanced Technical Viva</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {platformConfig.languages.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button
              type="button"
              disabled={loadingViva}
              onClick={handleStartViva}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
            >
              <Mic className="w-4 h-4" />
              {loadingViva ? 'Starting...' : 'Start New Viva'}
            </button>
          </div>

          {activeSession && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-3">
                <span>
                  {activeSession.subjectName} · {activeSession.language} · {activeSession.level} viva
                </span>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                  Avg Score: {activeSession.avgScore}/10 ({activeSession.turnsCount} answered)
                </span>
              </div>

              {activeSession.turns.map((turn, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2 text-xs"
                >
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Examiner Q{idx + 1}: {turn.question}
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">
                    <strong>Your Answer:</strong> {turn.answer}
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between font-semibold text-blue-700 dark:text-blue-400">
                      <span>Evaluation Feedback</span>
                      <span className="font-mono tabular-nums">{turn.scoreOutOf10}/10</span>
                    </div>
                    <p>{turn.feedback}</p>
                    {turn.missingConcepts.length > 0 && (
                      <p className="text-amber-700 dark:text-amber-400">
                        Missing concepts: {turn.missingConcepts.join(', ')}
                      </p>
                    )}
                    <p className="text-slate-500">
                      <strong>Suggested Model Answer:</strong> {turn.suggestedAnswer}
                    </p>
                  </div>
                </div>
              ))}

              {currentQuestion && (
                <form onSubmit={handleSubmitVivaAnswer} className="space-y-3">
                  <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                    <div className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">
                      Current Viva Question
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {currentQuestion}
                    </p>
                  </div>
                  <textarea
                    rows={3}
                    value={studentAnswer}
                    onChange={(e) => setStudentAnswer(e.target.value)}
                    placeholder="Type your viva answer clearly as if explaining to an examiner..."
                    className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={loadingViva || !studentAnswer.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {loadingViva ? 'Evaluating Answer...' : 'Submit Answer'}
                  </button>
                </form>
              )}
            </div>
          )}

          {vivaSessions.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="font-display text-sm font-bold mb-3">Past Viva Sessions</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {vivaSessions.slice(0, 5).map((vs) => (
                  <div key={vs.id} className="py-2 flex items-center justify-between">
                    <span>
                      <strong>{vs.subjectName}</strong> · {vs.language} · {vs.level} ({vs.turnsCount} Qs)
                    </span>
                    <span className="font-mono font-semibold tabular-nums">{vs.avgScore}/10</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Smart Revision Flashcards */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {currentCard ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {currentCard.topic} · {currentCard.language} · Card {(cardIdx % flashcards.length) + 1} of{' '}
                    {flashcards.length}
                  </span>
                  <span className="tabular-nums">
                    Interval: {currentCard.intervalDays}d · Mistakes: {currentCard.mistakesCount}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full min-h-[180px] p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-left flex flex-col justify-center cursor-pointer"
                >
                  <div className="text-xs font-mono text-blue-700 dark:text-blue-400 mb-2">
                    {flipped ? 'ANSWER & REVISION NOTE' : 'PROMPT (CLICK TO FLIP)'}
                  </div>
                  <div className="text-sm sm:text-base font-medium whitespace-pre-wrap leading-relaxed">
                    {flipped ? currentCard.back : currentCard.front}
                  </div>
                  {flipped && currentCard.syntaxNote && (
                    <pre className="mt-3 p-3 rounded bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
                      {currentCard.syntaxNote}
                    </pre>
                  )}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewCard(currentCard, 'again')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 hover:bg-red-50 cursor-pointer"
                    >
                      Needs Review (1d)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewCard(currentCard, 'good')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                    >
                      Recalled (+3d)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewCard(currentCard, 'easy')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-500 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      Mastered (+7d)
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFlashcardDoc(profile.uid, currentCard.id);
                      onFlashcardDeleted(currentCard.id);
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete Flashcard"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
                <RotateCcw className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="font-display font-bold">No Revision Flashcards Yet</div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Flashcards are created automatically from missed quiz questions and saved AI Tutor summaries—or create one on the right.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleAddCard}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-blue-700" />
                Create Custom Revision Flashcard
              </h3>
              <input
                type="text"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="Topic (e.g., Pointers vs References)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                rows={2}
                required
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder="Front: Question or confused concept..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                rows={3}
                required
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder="Back: Clear explanation & syntax..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
              >
                Add Flashcard
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-2">
              <div className="font-display font-bold text-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-700" />
                Frequently Confused Concepts
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                · <strong>= vs ==</strong>: Assignment vs equality comparison.
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                · <strong>while vs do-while</strong>: Entry-controlled vs exit-controlled (runs at least once).
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                · <strong>WHERE vs HAVING (SQL)</strong>: Filter rows before grouping vs filter groups after GROUP BY.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
