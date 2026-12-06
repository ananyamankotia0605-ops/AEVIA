import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Download,
  HelpCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { apiGenerateQuiz } from '../lib/aiApi';
import {
  bumpUsageField,
  saveBankQuestionDoc,
  saveFlashcardDoc,
  saveQuizAttemptDoc,
  toggleQuestionBookmark,
} from '../lib/firebase';
import type {
  BankQuestion,
  Flashcard,
  PlatformConfig,
  QuestionSourceType,
  QuizAttempt,
  QuizQuestion,
  Syllabus,
  UsageRecord,
  UserProfile,
} from '../types/aevia';

interface QuizAndBankViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  quizAttempts: QuizAttempt[];
  questionBank: BankQuestion[];
  usage: UsageRecord | null;
  platformConfig: PlatformConfig;
  initialTopic?: string;
  onQuizAttemptSaved: (attempt: QuizAttempt) => void;
  onQuestionSaved: (q: BankQuestion) => void;
  onQuestionUpdated: (q: BankQuestion) => void;
  onFlashcardSaved: (card: Flashcard) => void;
}

export const QuizAndBankView: React.FC<QuizAndBankViewProps> = ({
  profile,
  activeSyllabus,
  quizAttempts,
  questionBank,
  usage,
  platformConfig,
  initialTopic,
  onQuizAttemptSaved,
  onQuestionSaved,
  onQuestionUpdated,
  onFlashcardSaved,
}) => {
  const [activeTab, setActiveTab] = useState<'quiz' | 'bank'>('quiz');
  const syllabusTopics = activeSyllabus
    ? activeSyllabus.units.flatMap((u) => u.topics.map((t) => ({ unit: u.title, topic: t })))
    : [];

  // Quiz state
  const [topicTitle, setTopicTitle] = useState(
    initialTopic || syllabusTopics[0]?.topic.title || 'Arrays and Loops'
  );
  const [language, setLanguage] = useState(
    activeSyllabus?.programmingLanguages[0] || profile.targetLanguage || 'Python'
  );
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState('mixed');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [askedPrompts, setAskedPrompts] = useState<string[]>([]);

  // Question Bank filters & add form
  const [bankFilterCategory, setBankFilterCategory] = useState('all');
  const [bankFilterBookmarked, setBankFilterBookmarked] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQTopic, setNewQTopic] = useState(topicTitle);
  const [newQMarks, setNewQMarks] = useState(5);
  const [newQCategory, setNewQCategory] = useState('Programming problems');
  const [newQSource, setNewQSource] = useState<QuestionSourceType>('Uploaded study material');
  const [newQAnswer, setNewQAnswer] = useState('');

  useEffect(() => {
    if (initialTopic) setTopicTitle(initialTopic);
  }, [initialTopic]);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;
  const quizzesUsed = usage?.quizzesGenerated ?? 0;

  const handleGenerateQuiz = async (extraPractice = false) => {
    if (quizzesUsed >= limits.quizzesPerDay) {
      setQuizError(
        `Daily quiz limit reached (${quizzesUsed}/${limits.quizzesPerDay} on ${profile.tier} tier). Upgrade in Plan & Limits for higher limits.`
      );
      return;
    }
    setQuizError(null);
    setSubmitted(false);
    setAnswers({});
    setGeneratingQuiz(true);
    try {
      const matched = syllabusTopics.find(
        (s) => s.topic.title.toLowerCase() === topicTitle.trim().toLowerCase()
      );
      const res = await apiGenerateQuiz({
        topicTitle: topicTitle.trim(),
        language,
        subtopics: matched?.topic.subtopics || [],
        count: questionCount,
        difficulty: extraPractice ? 'beginner' : difficulty,
        previousQuestions: askedPrompts,
      });
      setQuestions(res.questions);
      setAskedPrompts((prev) => [...prev, ...res.questions.map((q) => q.prompt)].slice(-25));
      await bumpUsageField(profile.uid, 'quizzesGenerated');
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const evaluateQuiz = async () => {
    if (questions.length === 0) return;
    setSubmitted(true);
    let score = 0;
    let maxScore = 0;
    const weakSubs: string[] = [];

    for (const q of questions) {
      maxScore += q.marks || 1;
      const ans = (answers[q.id] || '').trim().toLowerCase();
      const expected = q.correctAnswer.trim().toLowerCase();
      const isCorrect =
        ans === expected ||
        (ans.length > 2 && expected.includes(ans) && q.options.length === 0);
      if (isCorrect) {
        score += q.marks || 1;
      } else {
        weakSubs.push(q.format);
        // Save wrong question to smart revision flashcards automatically
        try {
          const fc = await saveFlashcardDoc(profile.uid, {
            topic: topicTitle,
            language,
            front: q.prompt + (q.codeSnippet ? `\n\n${q.codeSnippet}` : ''),
            back: `Answer: ${q.correctAnswer}\n\n${q.explanation}`,
            mistakesCount: 1,
            intervalDays: 1,
            nextReviewAt: new Date().toISOString(),
          });
          onFlashcardSaved(fc);
        } catch {
          // non-blocking
        }
      }
    }

    const accuracyPercent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    try {
      const saved = await saveQuizAttemptDoc(profile.uid, {
        topicTitle,
        language,
        score,
        maxScore,
        accuracyPercent,
        questionsCount: questions.length,
        weakSubtopics: Array.from(new Set(weakSubs)),
      });
      onQuizAttemptSaved(saved);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Could not save quiz score.');
    }
  };

  const handleSaveAiQuestionsToBank = async () => {
    try {
      for (const q of questions) {
        const saved = await saveBankQuestionDoc(profile.uid, {
          university: profile.university || '',
          course: profile.degree || '',
          semester: profile.semester || '',
          subject: activeSyllabus?.subjectName || language,
          topic: topicTitle,
          difficulty,
          marks: q.marks || 2,
          category: q.format,
          sourceType: 'AI-generated practice question',
          prompt: q.prompt,
          codeSnippet: q.codeSnippet,
          answer: `${q.correctAnswer}\n\n${q.explanation}`,
          bookmarked: false,
        });
        onQuestionSaved(saved);
      }
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Could not save questions.');
    }
  };

  const handleAddBankQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQPrompt.trim()) return;
    try {
      const saved = await saveBankQuestionDoc(profile.uid, {
        university: profile.university || '',
        course: profile.degree || '',
        semester: profile.semester || '',
        subject: activeSyllabus?.subjectName || language,
        topic: newQTopic || topicTitle,
        difficulty: 'university',
        marks: newQMarks,
        category: newQCategory,
        sourceType: newQSource,
        prompt: newQPrompt.trim(),
        answer: newQAnswer.trim(),
        bookmarked: true,
      });
      onQuestionSaved(saved);
      setNewQPrompt('');
      setNewQAnswer('');
      setShowAddForm(false);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Failed to save question.');
    }
  };

  const handleDownloadBank = () => {
    const content = filteredBank
      .map(
        (q, i) =>
          `Q${i + 1}. [${q.marks} Marks] (${q.sourceType}) - ${q.topic}\n${q.prompt}\n${
            q.codeSnippet ? q.codeSnippet + '\n' : ''
          }${q.answer ? 'Answer: ' + q.answer + '\n' : ''}`
      )
      .join('\n----------------------------------------\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AEVIA_Question_Bank.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredBank = questionBank.filter((q) => {
    if (bankFilterBookmarked && !q.bookmarked) return false;
    if (bankFilterCategory !== 'all' && q.category !== bankFilterCategory) return false;
    if (
      bankSearch.trim() &&
      !`${q.topic} ${q.prompt} ${q.subject}`.toLowerCase().includes(bankSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const lastScore =
    submitted && questions.length > 0
      ? (() => {
          let s = 0;
          let m = 0;
          questions.forEach((q) => {
            m += q.marks || 1;
            const ans = (answers[q.id] || '').trim().toLowerCase();
            const exp = q.correctAnswer.trim().toLowerCase();
            if (ans === exp || (ans.length > 2 && exp.includes(ans) && q.options.length === 0)) {
              s += q.marks || 1;
            }
          });
          return { s, m, pct: m > 0 ? Math.round((s / m) * 100) : 0 };
        })()
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Quiz Generator &amp; Question Bank
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Auto-generated mixed-format topic quizzes and source-labeled university question bank.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'quiz'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Quiz Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'bank'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Question Bank ({questionBank.length})
          </button>
        </div>
      </div>

      {quizError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{quizError}</span>
        </div>
      )}

      {activeTab === 'quiz' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Topic ({quizzesUsed}/{limits.quizzesPerDay} today)
              </label>
              <input
                list="aevia-quiz-topics"
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <datalist id="aevia-quiz-topics">
                {syllabusTopics.map((t) => (
                  <option key={t.topic.id} value={t.topic.title} />
                ))}
              </datalist>
            </div>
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
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Questions / Level
              </label>
              <div className="flex gap-2">
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                >
                  {[4, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>{n} Qs</option>
                  ))}
                </select>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-1/2 px-2 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="mixed">Mixed</option>
                  <option value="beginner">Easy</option>
                  <option value="university">Exam</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={generatingQuiz}
              onClick={() => handleGenerateQuiz(false)}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
            >
              {generatingQuiz ? 'Generating...' : 'Generate Quiz'}
            </button>
          </div>

          {questions.length > 0 && (
            <div className="space-y-4">
              {lastScore && (
                <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="font-display text-lg font-bold tabular-nums">
                      Score: {lastScore.s} / {lastScore.m} ({lastScore.pct}%)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {lastScore.pct < 70
                        ? 'Incorrect items were added to your Smart Revision flashcards. Try remedial practice below.'
                        : 'Strong understanding! Save useful items to your Question Bank if desired.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {lastScore.pct < 70 && (
                      <button
                        type="button"
                        onClick={() => handleGenerateQuiz(true)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                      >
                        Generate Additional Practice
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveAiQuestionsToBank}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                    >
                      Save to Question Bank
                    </button>
                  </div>
                </div>
              )}

              {questions.map((q, idx) => {
                const ans = (answers[q.id] || '').trim().toLowerCase();
                const exp = q.correctAnswer.trim().toLowerCase();
                const isRight =
                  ans === exp || (ans.length > 2 && exp.includes(ans) && q.options.length === 0);

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Q{idx + 1} · {q.format}
                      </span>
                      <span className="tabular-nums">{q.marks} mark(s)</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{q.prompt}</p>
                    {q.codeSnippet && (
                      <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                        {q.codeSnippet}
                      </pre>
                    )}

                    {q.options && q.options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => {
                          const selected = answers[q.id] === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={submitted}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                              className={`text-left px-3.5 py-2 text-xs rounded-lg border cursor-pointer ${
                                submitted
                                  ? opt.trim().toLowerCase() === exp
                                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                                    : selected
                                    ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                                    : 'border-slate-200 dark:border-slate-800'
                                  : selected
                                  ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/40 dark:border-blue-500'
                                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <input
                        type="text"
                        disabled={submitted}
                        value={answers[q.id] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Type your exact answer..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                    )}

                    {submitted && (
                      <div
                        className={`p-3 rounded-lg text-xs space-y-1 ${
                          isRight
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Correct Answer: {q.correctAnswer}
                        </div>
                        <p>{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}

              {!submitted && (
                <button
                  type="button"
                  onClick={evaluateQuiz}
                  className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  Submit Quiz &amp; Grade
                </button>
              )}
            </div>
          )}

          {quizAttempts.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="font-display text-sm font-bold mb-3">Recent Quiz Scores</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {quizAttempts.slice(0, 6).map((qa) => (
                  <div key={qa.id} className="py-2 flex items-center justify-between">
                    <span>
                      <strong>{qa.topicTitle}</strong> · {qa.language} · {qa.questionsCount} Qs
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {qa.score}/{qa.maxScore} ({qa.accuracyPercent}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Question Bank Tab */
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search topic, question, or subject..."
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 min-w-[200px]"
              />
              <select
                value={bankFilterCategory}
                onChange={(e) => setBankFilterCategory(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="all">All Categories</option>
                {[
                  'Important definitions',
                  'Short-answer questions',
                  'Long-answer questions',
                  'Programming problems',
                  'Output questions',
                  'Debugging problems',
                  'Viva questions',
                  'Practical questions',
                ].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setBankFilterBookmarked((v) => !v)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                  bankFilterBookmarked
                    ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Bookmarked Only
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Question
              </button>
              <button
                type="button"
                disabled={filteredBank.length === 0}
                onClick={handleDownloadBank}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddBankQuestion}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newQTopic}
                  onChange={(e) => setNewQTopic(e.target.value)}
                  placeholder="Topic"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <select
                  value={newQCategory}
                  onChange={(e) => setNewQCategory(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {[
                    'Important definitions',
                    'Short-answer questions',
                    'Long-answer questions',
                    'Programming problems',
                    'Output questions',
                    'Debugging problems',
                    'Viva questions',
                    'Practical questions',
                  ].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={newQSource}
                  onChange={(e) => setNewQSource(e.target.value as QuestionSourceType)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Uploaded previous-year paper">Uploaded previous-year paper</option>
                  <option value="Uploaded study material">Uploaded study material</option>
                  <option value="AI-generated practice question">AI-generated practice question</option>
                  <option value="AI-estimated important question">AI-estimated important question</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={newQMarks}
                  onChange={(e) => setNewQMarks(Number(e.target.value) || 5)}
                  placeholder="Marks"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </div>
              <textarea
                rows={2}
                required
                value={newQPrompt}
                onChange={(e) => setNewQPrompt(e.target.value)}
                placeholder="Enter question text..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                rows={2}
                value={newQAnswer}
                onChange={(e) => setNewQAnswer(e.target.value)}
                placeholder="Optional answer / solution..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
              >
                Save to Question Bank
              </button>
            </form>
          )}

          {filteredBank.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              No questions in your bank yet. Save repeated questions from PYQ Analyser, generated quizzes, or add teacher-provided questions above.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBank.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {q.subject} · {q.topic} · {q.category} · <strong className="tabular-nums">{q.marks}m</strong> · Source: <strong>{q.sourceType}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = !q.bookmarked;
                        onQuestionUpdated({ ...q, bookmarked: next });
                        await toggleQuestionBookmark(profile.uid, q.id, next);
                      }}
                      className={`p-1 rounded cursor-pointer ${
                        q.bookmarked ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400'
                      }`}
                      aria-label="Toggle bookmark"
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{q.prompt}</p>
                  {q.codeSnippet && (
                    <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                      {q.codeSnippet}
                    </pre>
                  )}
                  {q.answer && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      <strong>Solution:</strong> {q.answer}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
