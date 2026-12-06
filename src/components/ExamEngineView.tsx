import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { apiEvaluateExam, apiGeneratePaper } from '../lib/aiApi';
import { saveMockExamDoc, submitMockExamResult } from '../lib/firebase';
import type {
  ExamQuestionItem,
  ExamStructure,
  MockExam,
  PlatformConfig,
  Syllabus,
  UserProfile,
} from '../types/aevia';

interface ExamEngineViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  mockExams: MockExam[];
  platformConfig: PlatformConfig;
  onExamSaved: (exam: MockExam) => void;
  onGoUpgrade: () => void;
}

export const ExamEngineView: React.FC<ExamEngineViewProps> = ({
  profile,
  activeSyllabus,
  mockExams,
  platformConfig,
  onExamSaved,
  onGoUpgrade,
}) => {
  const [tab, setTab] = useState<'generator' | 'pattern' | 'mock'>('generator');

  // Pattern state
  const [pattern, setPattern] = useState<ExamStructure>(
    activeSyllabus?.examStructure || {
      totalMarks: 70,
      durationMinutes: 180,
      isUploadedPattern: false,
      sections: [
        { name: 'Section A (Objective & Short)', description: '10 questions x 2 marks', marks: 20 },
        { name: 'Section B (Programming & Output)', description: '5 questions x 6 marks', marks: 30 },
        { name: 'Section C (Long Design & Algorithms)', description: '2 questions x 10 marks', marks: 20 },
      ],
      assessmentNotes: 'Customizable Generic Format (upload official pattern in Syllabus Upload to override).',
    }
  );

  // Generator state
  const [subjectName, setSubjectName] = useState(
    activeSyllabus?.subjectName || 'Programming in C'
  );
  const [subjectCode, setSubjectCode] = useState(activeSyllabus?.subjectCode || '');
  const [language, setLanguage] = useState(
    activeSyllabus?.programmingLanguages[0] || profile.targetLanguage || 'C'
  );
  const [totalMarks, setTotalMarks] = useState(pattern.totalMarks || 70);
  const [durationMinutes, setDurationMinutes] = useState(pattern.durationMinutes || 180);
  const [difficulty, setDifficulty] = useState('university');
  const [selectedFormats, setSelectedFormats] = useState<string[]>([
    'mcq',
    'short-answer',
    'long-answer',
    'programming',
    'output',
    'debugging',
  ]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeExam, setActiveExam] = useState<MockExam | null>(mockExams[0] || null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  // Timed Mock State
  const [mockRunning, setMockRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [mockAnswers, setMockAnswers] = useState<Record<string, string>>({});
  const [markedReview, setMarkedReview] = useState<Record<string, boolean>>({});
  const [submittingMock, setSubmittingMock] = useState(false);
  const [evalReport, setEvalReport] = useState<{
    totalObtained: number;
    totalMax: number;
    accuracyPercent: number;
    strongTopics: string[];
    weakTopics: string[];
    recommendedRevision: string[];
    evaluations: {
      questionId: string;
      marksObtained: number;
      maxMarks: number;
      isCorrect: boolean;
      feedback: string;
      idealAnswer: string;
    }[];
  } | null>(null);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;

  useEffect(() => {
    if (!mockRunning || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [mockRunning, secondsLeft]);

  const flatQuestions: ExamQuestionItem[] = activeExam
    ? activeExam.sections.flatMap((s) => s.questions)
    : [];

  const handleGeneratePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const unitsToUse =
        activeSyllabus?.units || [
          {
            id: 'u1',
            title: `${language} Core Concepts & Problem Solving`,
            estimatedHours: 10,
            weightageMarks: totalMarks,
            topics: [
              {
                id: 't1',
                title: `${language} Fundamentals, Control Flow, Functions & Data Handling`,
                subtopics: ['Syntax', 'Logic', 'Debugging'],
                difficulty: 'intermediate' as const,
                dependencies: [],
                keyConcepts: [],
              },
            ],
          },
        ];

      const paper = await apiGeneratePaper({
        subjectName,
        subjectCode,
        university: profile.university || 'University Examination',
        language,
        units: unitsToUse,
        totalMarks,
        durationMinutes,
        difficulty,
        formats: selectedFormats,
        universityPattern: pattern,
      });

      const saved = await saveMockExamDoc(profile.uid, {
        title: paper.paperTitle,
        subjectName,
        language,
        totalMarks: paper.totalMarks,
        durationMinutes: paper.durationMinutes,
        patternLabel: paper.patternLabel,
        sections: paper.sections,
        answerKey: paper.answerKey,
        status: 'ready',
      });

      onExamSaved(saved);
      setActiveExam(saved);
      setShowAnswerKey(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate question paper.');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartTimedMock = (exam: MockExam) => {
    if (!limits.mockExamsEnabled) {
      setError('Timed Mock Examinations require Premium (demo toggle available in Plan & Limits).');
      return;
    }
    setActiveExam(exam);
    setMockAnswers({});
    setMarkedReview({});
    setEvalReport(null);
    setCurrentQIdx(0);
    setSecondsLeft(exam.durationMinutes * 60);
    setMockRunning(true);
    setTab('mock');
  };

  const handleSubmitMock = async () => {
    if (!activeExam) return;
    setSubmittingMock(true);
    setError(null);
    try {
      const res = await apiEvaluateExam({
        examTitle: activeExam.title,
        questions: flatQuestions,
        answers: mockAnswers,
        answerKey: activeExam.answerKey,
      });

      const elapsed = activeExam.durationMinutes * 60 - secondsLeft;
      await submitMockExamResult(profile.uid, activeExam.id, {
        scoreObtained: res.totalObtained,
        accuracyPercent: res.accuracyPercent,
        strongTopics: res.strongTopics,
        weakTopics: res.weakTopics,
        timeTakenSeconds: elapsed,
      });

      const updated: MockExam = {
        ...activeExam,
        status: 'submitted',
        scoreObtained: res.totalObtained,
        accuracyPercent: res.accuracyPercent,
        strongTopics: res.strongTopics,
        weakTopics: res.weakTopics,
        timeTakenSeconds: elapsed,
      };
      onExamSaved(updated);
      setActiveExam(updated);
      setEvalReport(res);
      setMockRunning(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mock exam evaluation failed.');
    } finally {
      setSubmittingMock(false);
    }
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            University Exam &amp; Paper Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Configure university patterns, generate printable question papers with answer keys, and sit timed mock exams.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
          {[
            { id: 'generator', label: 'Paper Generator' },
            { id: 'pattern', label: 'Exam Pattern' },
            { id: 'mock', label: 'Mock Exam' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'generator' | 'pattern' | 'mock')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2 no-print">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          {!limits.mockExamsEnabled && (
            <button
              type="button"
              onClick={onGoUpgrade}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Upgrade Demo
            </button>
          )}
        </div>
      )}

      {tab === 'pattern' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold">University Examination Structure</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pattern.isUploadedPattern
                  ? 'Extracted from your uploaded university examination pattern.'
                  : 'Customizable Generic Format — AEVIA never invents official university rules.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              {pattern.isUploadedPattern ? 'Uploaded Pattern' : 'Generic Template'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">University</label>
              <input
                type="text"
                defaultValue={profile.university || ''}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Total Marks</label>
              <input
                type="number"
                value={pattern.totalMarks}
                onChange={(e) => {
                  const val = Number(e.target.value) || 70;
                  setPattern({ ...pattern, totalMarks: val });
                  setTotalMarks(val);
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Duration (Minutes)</label>
              <input
                type="number"
                value={pattern.durationMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value) || 180;
                  setPattern({ ...pattern, durationMinutes: val });
                  setDurationMinutes(val);
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Sections</div>
            {pattern.sections.map((sec, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
              >
                <input
                  type="text"
                  value={sec.name}
                  onChange={(e) => {
                    const next = [...pattern.sections];
                    next[idx] = { ...sec, name: e.target.value };
                    setPattern({ ...pattern, sections: next });
                  }}
                  className="sm:col-span-4 px-2.5 py-1 text-xs font-semibold rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={sec.description}
                  onChange={(e) => {
                    const next = [...pattern.sections];
                    next[idx] = { ...sec, description: e.target.value };
                    setPattern({ ...pattern, sections: next });
                  }}
                  className="sm:col-span-6 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  value={sec.marks}
                  onChange={(e) => {
                    const next = [...pattern.sections];
                    next[idx] = { ...sec, marks: Number(e.target.value) || 10 };
                    setPattern({ ...pattern, sections: next });
                  }}
                  className="sm:col-span-2 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'generator' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGeneratePaper}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 no-print"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Total Marks</label>
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value) || 70)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Duration (min)</label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 180)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {['mcq', 'short-answer', 'long-answer', 'programming', 'output', 'debugging'].map((fmt) => {
                  const checked = selectedFormats.includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() =>
                        setSelectedFormats((prev) =>
                          checked ? prev.filter((x) => x !== fmt) : [...prev, fmt]
                        )
                      }
                      className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                        checked
                          ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>

              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="beginner">Beginner Friendly</option>
                <option value="university">University Standard</option>
                <option value="challenging">Challenging</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
            >
              {generating ? 'Generating Question Paper & Answer Key...' : 'Generate Question Paper'}
            </button>
          </form>

          {mockExams.length > 0 && (
            <div className="flex flex-wrap gap-2 no-print">
              {mockExams.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setActiveExam(ex)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    activeExam?.id === ex.id
                      ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  {ex.title} ({ex.totalMarks}m)
                </button>
              ))}
            </div>
          )}

          {activeExam && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {activeExam.patternLabel} · {activeExam.language} · {activeExam.durationMinutes} mins · {activeExam.totalMarks} Marks
                  </div>
                  <h2 className="font-display text-xl font-bold mt-0.5">{activeExam.title}</h2>
                </div>
                <div className="flex flex-wrap gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => setShowAnswerKey((v) => !v)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    {showAnswerKey ? 'View Question Paper' : 'View Separate Answer Key'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Export PDF / Print
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartTimedMock(activeExam)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                  >
                    Attempt as Timed Mock
                  </button>
                </div>
              </div>

              {!showAnswerKey ? (
                <div className="space-y-6">
                  {activeExam.sections.map((sec, sIdx) => (
                    <div key={sIdx} className="space-y-3">
                      <div className="border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        <h3 className="font-display text-base font-bold">{sec.sectionTitle}</h3>
                        <p className="text-xs text-slate-500">{sec.sectionNote}</p>
                      </div>
                      <div className="space-y-4">
                        {sec.questions.map((q) => (
                          <div key={q.id} className="space-y-1.5">
                            <div className="flex items-start justify-between gap-4 text-sm">
                              <span className="font-medium">
                                <strong>{q.numberLabel}.</strong> {q.prompt}
                              </span>
                              <span className="font-mono text-xs font-semibold shrink-0 tabular-nums">
                                [{q.marks}m]
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {q.topic} · {q.type} · Source: {q.sourceTag}
                            </div>
                            {q.codeSnippet && (
                              <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                                {q.codeSnippet}
                              </pre>
                            )}
                            {q.options && q.options.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-4 text-xs text-slate-700 dark:text-slate-300">
                                {q.options.map((o, i) => (
                                  <div key={i}>• {o}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-bold">Official Answer Key &amp; Marking Scheme</h3>
                  {activeExam.answerKey.map((ak) => (
                    <div
                      key={ak.questionId}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                    >
                      <div className="font-semibold text-sm">
                        {ak.numberLabel}. Answer: {ak.correctAnswer}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{ak.detailedSolution}</p>
                      {ak.codeSolution && (
                        <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono overflow-x-auto">
                          {ak.codeSolution}
                        </pre>
                      )}
                      {ak.expectedOutput && (
                        <div className="font-mono text-slate-500">
                          Expected Output: {ak.expectedOutput}
                        </div>
                      )}
                      <div className="text-blue-700 dark:text-blue-400">
                        Marking Scheme: {ak.markingScheme}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'mock' && (
        <div className="space-y-6">
          {!activeExam ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <FileText className="w-8 h-8 text-blue-700 mx-auto" />
              <h2 className="font-display text-lg font-bold">Generate a Question Paper First</h2>
              <p className="text-sm text-slate-500">
                Create a paper in the Paper Generator tab, then launch it in timed Mock Exam mode.
              </p>
              <button
                type="button"
                onClick={() => setTab('generator')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white cursor-pointer"
              >
                Go to Paper Generator
              </button>
            </div>
          ) : !mockRunning && !evalReport ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4">
              <h2 className="font-display text-xl font-bold">{activeExam.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Total Marks: <strong className="tabular-nums">{activeExam.totalMarks}</strong> · Duration:{' '}
                <strong className="tabular-nums">{activeExam.durationMinutes} minutes</strong> · Questions:{' '}
                <strong className="tabular-nums">{flatQuestions.length}</strong>
              </p>
              {!limits.mockExamsEnabled && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Timed Mock Exams are part of Premium. Enable the demo subscription toggle in Plan &amp; Limits to start.
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => handleStartTimedMock(activeExam)}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
              >
                Begin Timed Examination
              </button>
            </div>
          ) : mockRunning && flatQuestions[currentQIdx] ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-xs font-semibold text-slate-500">
                    Question {currentQIdx + 1} of {flatQuestions.length} ·{' '}
                    <span className="tabular-nums">{flatQuestions[currentQIdx].marks} Marks</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                    <Clock className="w-4 h-4" />
                    {formatTimer(secondsLeft)}
                  </span>
                </div>

                <p className="text-base font-medium text-slate-900 dark:text-white">
                  {flatQuestions[currentQIdx].prompt}
                </p>

                {flatQuestions[currentQIdx].codeSnippet && (
                  <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                    {flatQuestions[currentQIdx].codeSnippet}
                  </pre>
                )}

                {flatQuestions[currentQIdx].options?.length > 0 ? (
                  <div className="space-y-2">
                    {flatQuestions[currentQIdx].options.map((opt) => {
                      const qid = flatQuestions[currentQIdx].id;
                      const picked = mockAnswers[qid] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setMockAnswers((p) => ({ ...p, [qid]: opt }))}
                          className={`w-full text-left px-4 py-2.5 text-sm rounded-lg border cursor-pointer ${
                            picked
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
                  <textarea
                    rows={7}
                    value={mockAnswers[flatQuestions[currentQIdx].id] || ''}
                    onChange={(e) =>
                      setMockAnswers((p) => ({
                        ...p,
                        [flatQuestions[currentQIdx].id]: e.target.value,
                      }))
                    }
                    placeholder="Write your code or descriptive answer here..."
                    className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs sm:text-sm"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const qid = flatQuestions[currentQIdx].id;
                      setMarkedReview((p) => ({ ...p, [qid]: !p[qid] }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-amber-600" />
                    {markedReview[flatQuestions[currentQIdx].id] ? 'Marked for Review' : 'Mark for Review'}
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={currentQIdx === 0}
                      onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    {currentQIdx < flatQuestions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setCurrentQIdx((i) => i + 1)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                      >
                        Save &amp; Continue
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submittingMock}
                        onClick={handleSubmitMock}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        {submittingMock ? 'Evaluating Exam...' : 'Submit Examination'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Question Navigation Palette */}
              <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
                <div className="font-display text-sm font-bold">Question Navigator</div>
                <div className="grid grid-cols-5 gap-2">
                  {flatQuestions.map((q, idx) => {
                    const answered = Boolean((mockAnswers[q.id] || '').trim());
                    const flagged = Boolean(markedReview[q.id]);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentQIdx(idx)}
                        className={`py-2 text-xs font-mono font-semibold rounded-lg border cursor-pointer tabular-nums ${
                          currentQIdx === idx
                            ? 'border-blue-700 ring-2 ring-blue-500/30'
                            : flagged
                            ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                            : answered
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={submittingMock}
                  onClick={handleSubmitMock}
                  className="w-full py-2.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  {submittingMock ? 'Evaluating...' : 'Submit Examination Now'}
                </button>
              </div>
            </div>
          ) : evalReport ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Total Marks</div>
                  <div className="font-display text-2xl font-bold tabular-nums">
                    {evalReport.totalObtained} / {evalReport.totalMax}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Accuracy</div>
                  <div className="font-display text-2xl font-bold tabular-nums">
                    {evalReport.accuracyPercent}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Strong Topics</div>
                  <div className="text-xs font-medium mt-1">
                    {evalReport.strongTopics.join(', ') || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Weak Topics</div>
                  <div className="text-xs font-medium text-amber-700 dark:text-amber-400 mt-1">
                    {evalReport.weakTopics.join(', ') || 'None'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <h3 className="font-display text-base font-bold">Question-Wise Evaluation &amp; Feedback</h3>
                {evalReport.evaluations.map((ev, idx) => (
                  <div
                    key={ev.questionId}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-4 h-4 ${ev.isCorrect ? 'text-emerald-600' : 'text-amber-600'}`}
                        />
                        Question {idx + 1}
                      </span>
                      <span className="font-mono tabular-nums">
                        {ev.marksObtained} / {ev.maxMarks} marks
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{ev.feedback}</p>
                    <p className="text-slate-500">
                      <strong>Ideal Answer:</strong> {ev.idealAnswer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
