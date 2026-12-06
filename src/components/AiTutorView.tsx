import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Code2,
  HelpCircle,
  MessageSquare,
  PlayCircle,
  Send,
} from 'lucide-react';
import { InteractiveFlowchart } from './InteractiveFlowchart';
import { apiTeachTopic, apiTutorChat } from '../lib/aiApi';
import {
  bumpUsageField,
  saveFlashcardDoc,
  saveTopicLessonDoc,
} from '../lib/firebase';
import type {
  AppRoute,
  ExplanationLang,
  Flashcard,
  LessonContent,
  LessonDepth,
  PlatformConfig,
  Syllabus,
  TopicLesson,
  UsageRecord,
  UserProfile,
} from '../types/aevia';

interface AiTutorViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  lessons: TopicLesson[];
  usage: UsageRecord | null;
  platformConfig: PlatformConfig;
  initialTopic?: string;
  onLessonSaved: (lesson: TopicLesson) => void;
  onFlashcardSaved: (card: Flashcard) => void;
  onNavigate: (route: AppRoute, context?: { topicTitle?: string; code?: string; language?: string }) => void;
}

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  profile,
  activeSyllabus,
  lessons,
  usage,
  platformConfig,
  initialTopic,
  onLessonSaved,
  onFlashcardSaved,
  onNavigate,
}) => {
  const syllabusTopics = activeSyllabus
    ? activeSyllabus.units.flatMap((u) =>
        u.topics.map((t) => ({ unitTitle: u.title, topic: t }))
      )
    : [];

  const [topicTitle, setTopicTitle] = useState(
    initialTopic || syllabusTopics[0]?.topic.title || 'Loops and Iteration'
  );
  const [language, setLanguage] = useState(
    activeSyllabus?.programmingLanguages[0] || profile.targetLanguage || 'Python'
  );
  const [level, setLevel] = useState<LessonDepth>('beginner');
  const [explanationLang, setExplanationLang] = useState<ExplanationLang>(
    profile.explanationLang || 'english'
  );
  const [lesson, setLesson] = useState<LessonContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showPracticeHint, setShowPracticeHint] = useState(false);
  const [showPracticeSolution, setShowPracticeSolution] = useState(false);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [flashcardSavedMsg, setFlashcardSavedMsg] = useState<string | null>(null);

  // Follow-up contextual chat
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'tutor'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;
  const explanationsUsed = usage?.aiExplanations ?? 0;

  useEffect(() => {
    if (initialTopic) {
      setTopicTitle(initialTopic);
    }
  }, [initialTopic]);

  const loadOrGenerateLesson = async (
    targetTopic = topicTitle,
    targetLang = language,
    targetLevel = level,
    targetExplLang = explanationLang
  ) => {
    setError(null);
    setShowPracticeHint(false);
    setShowPracticeSolution(false);
    setSelectedQuizOption(null);

    // Check Firestore cache first
    const cached = lessons.find(
      (l) =>
        l.topicTitle.toLowerCase() === targetTopic.trim().toLowerCase() &&
        l.language === targetLang &&
        l.level === targetLevel &&
        l.explanationLang === targetExplLang
    );
    if (cached) {
      setLesson(cached.content);
      return;
    }

    if (explanationsUsed >= limits.aiExplanationsPerDay) {
      setError(
        `Daily AI explanation limit reached (${explanationsUsed}/${limits.aiExplanationsPerDay} on ${profile.tier} plan). Upgrade in Plan & Limits for higher limits.`
      );
      return;
    }

    setLoading(true);
    try {
      const matched = syllabusTopics.find(
        (s) => s.topic.title.toLowerCase() === targetTopic.trim().toLowerCase()
      );
      const generated = await apiTeachTopic({
        topicTitle: targetTopic.trim(),
        unitTitle: matched?.unitTitle || '',
        subjectName: activeSyllabus?.subjectName || 'Programming',
        language: targetLang,
        level: targetLevel,
        explanationLang: targetExplLang,
        subtopics: matched?.topic.subtopics || [],
      });
      setLesson(generated);
      const saved = await saveTopicLessonDoc(profile.uid, {
        topicTitle: targetTopic.trim(),
        language: targetLang,
        level: targetLevel,
        explanationLang: targetExplLang,
        content: generated,
      });
      onLessonSaved(saved);
      await bumpUsageField(profile.uid, 'aiExplanations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI lesson.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRevisionCard = async () => {
    if (!lesson) return;
    try {
      const saved = await saveFlashcardDoc(profile.uid, {
        topic: topicTitle,
        language,
        front: `Explain ${topicTitle} in ${language} and its syntax.`,
        back: `${lesson.step1Meaning}\n\nSummary: ${lesson.quickRevisionSummary.join(' · ')}`,
        syntaxNote: lesson.syntaxReference,
        mistakesCount: 0,
        intervalDays: 1,
        nextReviewAt: new Date().toISOString(),
      });
      onFlashcardSaved(saved);
      setFlashcardSavedMsg('Saved to Smart Revision flashcards.');
      setTimeout(() => setFlashcardSavedMsg(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save flashcard.');
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const msg = chatInput.trim();
    setChatInput('');
    const nextHistory = [...chatHistory, { role: 'user' as const, text: msg }];
    setChatHistory(nextHistory);
    setChatLoading(true);
    try {
      const res = await apiTutorChat({
        topicTitle,
        language,
        explanationLang,
        level,
        history: nextHistory,
        message: msg,
      });
      setChatHistory((prev) => [...prev, { role: 'tutor', text: res.reply }]);
    } catch (err) {
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'tutor',
          text: `Error: ${err instanceof Error ? err.message : 'Unable to reply.'}`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            9-Step AI Teaching Engine &amp; Tutor
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Beginner-friendly programming explanations assuming zero prior jargon, with instant English/Hinglish switching.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Today&apos;s AI explanations: {explanationsUsed} / {limits.aiExplanationsPerDay}
        </div>
      </div>

      {/* Topic, Language, Depth & English/Hinglish Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Programming Topic
            </label>
            <input
              list="aevia-syllabus-topics"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="e.g., Pointers, Loops, Recursion, Joins in SQL"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <datalist id="aevia-syllabus-topics">
              {syllabusTopics.map((item) => (
                <option key={item.topic.id} value={item.topic.title} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-3">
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

          <div className="md:col-span-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => loadOrGenerateLesson()}
              className="w-full py-2 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Preparing 9-Step Lesson...' : 'Teach This Topic'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          {/* Explanation Level */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Depth:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['beginner', 'university', 'advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevel(lvl);
                    if (lesson) loadOrGenerateLesson(topicTitle, language, lvl, explanationLang);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    level === lvl
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* English / Hinglish Switch */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Explanation Language:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['english', 'hinglish'] as const).map((langOpt) => (
                <button
                  key={langOpt}
                  type="button"
                  onClick={() => {
                    setExplanationLang(langOpt);
                    if (lesson) loadOrGenerateLesson(topicTitle, language, level, langOpt);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    explanationLang === langOpt
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {langOpt === 'english' ? 'English' : 'Hinglish'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Lesson + Contextual Chat Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {!lesson && !loading && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <h2 className="font-display text-lg font-bold">
                Pick a topic above and click &ldquo;Teach This Topic&rdquo;
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                AEVIA breaks down every programming concept into 9 beginner-proof steps—from meaning and real-world analogies to line-by-line code walkthroughs and comprehension tests.
              </p>
            </div>
          )}

          {loading && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4 animate-pulse">
              <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
              <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded w-full" />
            </div>
          )}

          {lesson && !loading && (
            <div className="space-y-5">
              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {topicTitle} · {language} · {level} · {explanationLang}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('studio', {
                        topicTitle,
                        language,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-[#0F294A] text-[#0F294A] dark:border-blue-500 dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    Audio &amp; Video Studio
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveRevisionCard}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save Flashcard
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('playground', {
                        topicTitle,
                        code: lesson.step5CodeExample,
                        language,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    Run in Coding Lab
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quiz', { topicTitle })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Take Topic Quiz
                  </button>
                </div>
              </div>

              {flashcardSavedMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                  {flashcardSavedMsg}
                </div>
              )}

              {/* Steps 1 to 4 */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  { num: 'Step 1', title: 'What Does It Mean?', body: lesson.step1Meaning },
                  { num: 'Step 2', title: 'Why Is It Needed?', body: lesson.step2WhyNeeded },
                  { num: 'Step 3', title: 'Simple Real-World Analogy', body: lesson.step3RealWorldAnalogy },
                  { num: 'Step 4', title: 'Programming Logic', body: lesson.step4ProgrammingLogic },
                ].map((s) => (
                  <div key={s.num} className="p-5">
                    <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 mb-1">
                      {s.num}
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                      {s.title}
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                      {s.body}
                    </p>
                  </div>
                ))}
              </div>

              {/* Visual Interactive Flowchart */}
              {lesson.flowchartSteps.length > 0 && (
                <InteractiveFlowchart
                  title={`${topicTitle} — Execution Flowchart`}
                  nodes={lesson.flowchartSteps.map((stepText, idx) => ({
                    id: `tutor-node-${idx}`,
                    stepNum: idx + 1,
                    kind:
                      idx === 0
                        ? 'start'
                        : idx === lesson.flowchartSteps.length - 1
                        ? 'end'
                        : stepText.toLowerCase().includes('if') ||
                          stepText.toLowerCase().includes('check') ||
                          stepText.toLowerCase().includes('?')
                        ? 'decision'
                        : stepText.toLowerCase().includes('loop') ||
                          stepText.toLowerCase().includes('repeat')
                        ? 'loop'
                        : 'process',
                    label: stepText,
                    explanation: stepText,
                    codeLine:
                      lesson.step6LineByLine[idx]?.line ||
                      lesson.step5CodeExample.split('\n')[idx] ||
                      '',
                    yesLabel: 'True → Continue',
                    noLabel: 'False → Branch/Exit',
                  }))}
                />
              )}

              {/* Steps 5, 6, 7: Code, Line-by-Line, Output */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                <div>
                  <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 mb-1">
                    Step 5 · {language} Code Example
                  </div>
                  <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs sm:text-sm font-mono overflow-x-auto">
                    {lesson.step5CodeExample}
                  </pre>
                </div>

                <div>
                  <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 mb-2">
                    Step 6 · Line-by-Line Explanation
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {lesson.step6LineByLine.map((item, idx) => (
                      <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                        <code className="sm:col-span-5 font-mono text-blue-700 dark:text-blue-400 break-all">
                          {item.line}
                        </code>
                        <span className="sm:col-span-7 text-slate-600 dark:text-slate-300">
                          {item.explanation}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 mb-1">
                    Step 7 · Expected Output
                  </div>
                  <pre className="p-3.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200">
                    {lesson.step7ExpectedOutput}
                  </pre>
                </div>
              </div>

              {/* Step 8 & Step 9 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                    Step 8 · Mini Practice Question
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {lesson.step8MiniPractice.question}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPracticeHint((v) => !v)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      {showPracticeHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPracticeSolution((v) => !v)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      {showPracticeSolution ? 'Hide Solution' : 'Reveal Solution'}
                    </button>
                  </div>
                  {showPracticeHint && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
                      Hint: {lesson.step8MiniPractice.hint}
                    </div>
                  )}
                  {showPracticeSolution && (
                    <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                      {lesson.step8MiniPractice.solution}
                    </pre>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                    Step 9 · Comprehension Check
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {lesson.step9ComprehensionCheck.question}
                  </p>
                  <div className="space-y-2">
                    {lesson.step9ComprehensionCheck.options.map((opt, idx) => {
                      const picked = selectedQuizOption === idx;
                      const isRight = idx === lesson.step9ComprehensionCheck.correctIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedQuizOption(idx)}
                          className={`w-full text-left px-3 py-2 text-xs rounded-lg border cursor-pointer ${
                            selectedQuizOption !== null
                              ? isRight
                                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                                : picked
                                ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                : 'border-slate-200 dark:border-slate-800'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedQuizOption !== null && (
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{lesson.step9ComprehensionCheck.explanation}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Definitions, Syntax, Common Mistakes, Summary */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                <div>
                  <h3 className="font-display text-sm font-bold mb-2">Syntax Reference</h3>
                  <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                    {lesson.syntaxReference}
                  </pre>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <h3 className="font-display text-sm font-bold mb-2">Important Definitions</h3>
                    <dl className="space-y-2 text-xs">
                      {lesson.importantDefinitions.map((d, i) => (
                        <div key={i}>
                          <dt className="font-semibold text-slate-900 dark:text-white">{d.term}</dt>
                          <dd className="text-slate-600 dark:text-slate-300">{d.definition}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-bold mb-2">Common Mistakes to Avoid</h3>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {lesson.commonMistakes.map((m, i) => (
                        <li key={i}>· {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="font-display text-sm font-bold mb-2">Quick Revision Summary</h3>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {lesson.quickRevisionSummary.map((r, i) => (
                      <li key={i}>✓ {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Contextual Follow-Up Tutor Chat */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-[580px] sticky top-20">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <div>
              <div className="font-display text-sm font-bold">Ask Follow-Up Doubt</div>
              <div className="text-xs text-slate-500 truncate">
                Context: {topicTitle} ({language})
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {chatHistory.length === 0 ? (
              <div className="text-slate-500 dark:text-slate-400 space-y-2">
                <p>Ask anything you did not understand—for example:</p>
                <button
                  type="button"
                  onClick={() =>
                    setChatInput(`Explain ${topicTitle} again with an even simpler example in ${explanationLang}`)
                  }
                  className="block w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  &ldquo;Explain {topicTitle} with an even simpler example&rdquo;
                </button>
                <button
                  type="button"
                  onClick={() => setChatInput(`What exam questions are asked from ${topicTitle}?`)}
                  className="block w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  &ldquo;What exam questions are asked from {topicTitle}?&rdquo;
                </button>
              </div>
            ) : (
              chatHistory.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-700 text-white ml-6'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 mr-4'
                  }`}
                >
                  {m.text}
                </div>
              ))
            )}
            {chatLoading && (
              <div className="text-slate-400 italic">AI Tutor is writing...</div>
            )}
          </div>

          <form
            onSubmit={handleSendFollowUp}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Ask a doubt in ${explanationLang}...`}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="px-3 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              aria-label="Send question"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
