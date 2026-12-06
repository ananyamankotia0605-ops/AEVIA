import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  Flag,
  Gamepad2,
  HelpCircle,
  PlayCircle,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  apiAnalyzeSyllabus,
  apiEvaluateExam,
  apiGeneratePaper,
  apiGenerateStudyPlan,
  fileToUploadedPayload,
} from '../lib/aiApi';
import {
  bumpUsageField,
  makeSafeId,
  rescheduleStudyPlanDoc,
  saveMockExamDoc,
  saveStudyPlanDoc,
  saveSyllabusDoc,
  submitMockExamResult,
  updateStudyPlanProgress,
  updateSyllabusUnits,
  updateUserProfile,
} from '../lib/firebase';
import type {
  AppRoute,
  DifficultyLevel,
  ExamQuestionItem,
  MockExam,
  PlatformConfig,
  StudyPlan,
  Syllabus,
  SyllabusUnit,
  UserProfile,
} from '../types/aevia';

interface CoreHubViewProps {
  profile: UserProfile;
  syllabi: Syllabus[];
  activeSyllabus: Syllabus | null;
  studyPlans: StudyPlan[];
  activePlan: StudyPlan | null;
  mockExams: MockExam[];
  platformConfig: PlatformConfig;
  initialTab?: 'roadmap' | 'mock' | 'outline';
  onSelectActiveSyllabus: (syllabusId: string) => void;
  onSyllabusSaved: (syllabus: Syllabus) => void;
  onPlanSaved: (plan: StudyPlan) => void;
  onExamSaved: (exam: MockExam) => void;
  onNavigate: (
    route: AppRoute,
    context?: { topicTitle?: string; code?: string; language?: string; prompt?: string }
  ) => void;
}

export const CoreHubView: React.FC<CoreHubViewProps> = ({
  profile,
  syllabi,
  activeSyllabus,
  studyPlans,
  activePlan,
  mockExams,
  platformConfig,
  initialTab,
  onSelectActiveSyllabus,
  onSyllabusSaved,
  onPlanSaved,
  onExamSaved,
  onNavigate,
}) => {
  const [hubTab, setHubTab] = useState<'roadmap' | 'mock' | 'outline'>(initialTab || 'roadmap');
  const [showLauncher, setShowLauncher] = useState<boolean>(!activeSyllabus);

  // Single-step syllabus launcher state (optional PDF or typed syllabus, zero extra required inputs)
  const [pendingFiles, setPendingFiles] = useState<{ id: string; file: File }[]>([]);
  const [typedSyllabus, setTypedSyllabus] = useState('');
  const [launcherDays, setLauncherDays] = useState<number>(14);
  const [pipelineStage, setPipelineStage] = useState<
    null | 'syllabus' | 'plan' | 'mock'
  >(null);
  const [launcherError, setLauncherError] = useState<string | null>(null);
  const [launcherWarnings, setLauncherWarnings] = useState<string[]>([]);

  // Roadmap / Plan state
  const [planDays, setPlanDays] = useState<number>(activePlan?.durationDays || 14);
  const [customPlanDays, setCustomPlanDays] = useState<string>('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Mock Exam state
  const [generatingExam, setGeneratingExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);
  const [examMarks, setExamMarks] = useState<number>(70);
  const [examMinutes, setExamMinutes] = useState<number>(120);
  const [examDifficulty, setExamDifficulty] = useState<string>('university');
  const [selectedExamId, setSelectedExamId] = useState<string | null>(mockExams[0]?.id || null);
  const [examSubView, setExamSubView] = useState<'timed' | 'paper' | 'key'>('paper');

  // Timed Mock Runner state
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

  // Editable Outline state
  const [editSubjectName, setEditSubjectName] = useState(activeSyllabus?.subjectName || '');
  const [editCourseName, setEditCourseName] = useState(activeSyllabus?.courseName || '');
  const [editSubjectCode, setEditSubjectCode] = useState(activeSyllabus?.subjectCode || '');
  const [editUnits, setEditUnits] = useState<SyllabusUnit[]>(
    activeSyllabus ? JSON.parse(JSON.stringify(activeSyllabus.units)) : []
  );
  const [savingOutline, setSavingOutline] = useState(false);
  const [outlineNotice, setOutlineNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab) setHubTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!activeSyllabus) {
      setShowLauncher(true);
      setEditUnits([]);
      return;
    }
    setEditSubjectName(activeSyllabus.subjectName);
    setEditCourseName(activeSyllabus.courseName || '');
    setEditSubjectCode(activeSyllabus.subjectCode || '');
    setEditUnits(JSON.parse(JSON.stringify(activeSyllabus.units)));
  }, [activeSyllabus]);

  useEffect(() => {
    if (mockExams.length > 0 && !mockExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(mockExams[0].id);
    }
  }, [mockExams, selectedExamId]);

  useEffect(() => {
    if (!mockRunning || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [mockRunning, secondsLeft]);

  // Match plan and exams cleanly to the active syllabus when available
  const syllabusPlan =
    (activeSyllabus &&
      (studyPlans.find((p) => p.id === activePlan?.id && p.syllabusId === activeSyllabus.id) ||
        studyPlans.find((p) => p.syllabusId === activeSyllabus.id))) ||
    activePlan;

  const syllabusExams = activeSyllabus
    ? mockExams.filter(
        (m) => m.subjectName.toLowerCase() === activeSyllabus.subjectName.toLowerCase()
      )
    : mockExams;
  const displayedExams = syllabusExams.length > 0 ? syllabusExams : mockExams;
  const currentExam =
    displayedExams.find((e) => e.id === selectedExamId) || displayedExams[0] || null;
  const flatQuestions: ExamQuestionItem[] = currentExam
    ? currentExam.sections.flatMap((s) => s.questions)
    : [];

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList) return;
    const added = Array.from(fileList).map((file) => ({
      id: makeSafeId('file'),
      file,
    }));
    setPendingFiles((prev) => [...prev, ...added]);
  };

  // Single-step end-to-end generator: Syllabus -> Plan + Roadmap -> Mock Test
  const handleRunUnifiedPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingFiles.length === 0 && !typedSyllabus.trim()) {
      setLauncherError(
        'Please upload a syllabus file (PDF, DOCX, TXT, PNG, JPG) or type/paste your syllabus topics.'
      );
      return;
    }

    setLauncherError(null);
    setLauncherWarnings([]);
    setPipelineStage('syllabus');

    try {
      const payloads = await Promise.all(
        pendingFiles.map((p) => fileToUploadedPayload(p.file, 'Current semester syllabus'))
      );

      // Step 1: Parse syllabus strictly from provided PDF or typed text
      const extracted = await apiAnalyzeSyllabus({
        files: payloads,
        rawNotes: typedSyllabus.trim(),
      });

      setLauncherWarnings(extracted.warnings || []);

      if (!extracted.units || extracted.units.length === 0) {
        throw new Error(
          'No syllabus units could be extracted. Please paste clearer topic text or upload a readable syllabus file.'
        );
      }

      const primaryLanguage =
        extracted.programmingLanguages[0] || profile.targetLanguage || 'Programming';

      const savedSyllabus = await saveSyllabusDoc(profile.uid, {
        courseName: extracted.courseName || '',
        subjectName: extracted.subjectName || 'Programming Course',
        subjectCode: extracted.subjectCode || '',
        programmingLanguages:
          extracted.programmingLanguages.length > 0
            ? extracted.programmingLanguages
            : [primaryLanguage],
        estimatedTotalHours: extracted.estimatedTotalHours || 20,
        units: extracted.units,
        examStructure: extracted.examStructure,
        processedDocuments:
          extracted.processedDocuments.length > 0
            ? extracted.processedDocuments
            : pendingFiles.map((f) => f.file.name),
      });

      await updateUserProfile(profile.uid, { activeSyllabusId: savedSyllabus.id });
      await bumpUsageField(profile.uid, 'syllabusUploads');
      onSyllabusSaved(savedSyllabus);

      // Step 2: Generate Study Plan & Visual Roadmap strictly from extracted units
      setPipelineStage('plan');
      const planResult = await apiGenerateStudyPlan({
        subjectName: savedSyllabus.subjectName,
        language: primaryLanguage,
        units: savedSyllabus.units,
        durationDays: launcherDays,
        dailyHours: profile.dailyHours || 2,
        level: 'intermediate',
        preference: 'balanced',
      });

      const savedPlan = await saveStudyPlanDoc(profile.uid, {
        syllabusId: savedSyllabus.id,
        subjectName: savedSyllabus.subjectName,
        language: primaryLanguage,
        durationDays: launcherDays,
        dailyHours: profile.dailyHours || 2,
        level: 'intermediate',
        examDate: '',
        preference: 'balanced',
        planSummary: planResult.planSummary,
        days: planResult.days,
        completedDayNumbers: [],
        completedChecklistKeys: [],
      });

      await updateUserProfile(profile.uid, { activePlanId: savedPlan.id });
      onPlanSaved(savedPlan);

      // Step 3: Generate Syllabus-Aligned Mock Test & Answer Key
      setPipelineStage('mock');
      const paperTotalMarks = savedSyllabus.examStructure?.totalMarks || 70;
      const paperMinutes = savedSyllabus.examStructure?.durationMinutes || 120;

      const paperResult = await apiGeneratePaper({
        subjectName: savedSyllabus.subjectName,
        subjectCode: savedSyllabus.subjectCode,
        language: primaryLanguage,
        units: savedSyllabus.units,
        totalMarks: paperTotalMarks,
        durationMinutes: paperMinutes,
        difficulty: 'university',
        formats: ['mcq', 'short-answer', 'programming', 'output', 'debugging'],
        universityPattern: savedSyllabus.examStructure || null,
      });

      const savedExam = await saveMockExamDoc(profile.uid, {
        title: paperResult.paperTitle,
        subjectName: savedSyllabus.subjectName,
        language: primaryLanguage,
        totalMarks: paperResult.totalMarks,
        durationMinutes: paperResult.durationMinutes,
        patternLabel: paperResult.patternLabel,
        sections: paperResult.sections,
        answerKey: paperResult.answerKey,
        status: 'ready',
      });

      onExamSaved(savedExam);
      setSelectedExamId(savedExam.id);
      setPendingFiles([]);
      setTypedSyllabus('');
      setShowLauncher(false);
      setHubTab('roadmap');
    } catch (err) {
      setLauncherError(
        err instanceof Error ? err.message : 'Failed to process syllabus. Please try again.'
      );
    } finally {
      setPipelineStage(null);
    }
  };

  // Regenerate or build study plan for active syllabus
  const handleGeneratePlanForActive = async (
    keepProgress = false,
    rescheduleNote = '',
    overrideDays?: number
  ) => {
    if (!activeSyllabus) return;
    const effectiveDays =
      overrideDays ||
      (customPlanDays ? Math.min(Math.max(Number(customPlanDays) || 14, 3), 90) : planDays);

    const limits =
      profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;
    if (effectiveDays > limits.maxPlanDays) {
      setPlanError(
        `Your ${profile.tier} tier allows up to ${limits.maxPlanDays}-day schedules.`
      );
      return;
    }

    setPlanError(null);
    setGeneratingPlan(true);
    try {
      const doneTopicIds =
        keepProgress && syllabusPlan
          ? syllabusPlan.days
              .filter((d) => syllabusPlan.completedDayNumbers.includes(d.dayNumber))
              .map((d) => d.topicId)
          : [];

      const lang = activeSyllabus.programmingLanguages[0] || profile.targetLanguage || 'C';
      const res = await apiGenerateStudyPlan({
        subjectName: activeSyllabus.subjectName,
        language: lang,
        units: activeSyllabus.units,
        durationDays: effectiveDays,
        dailyHours: profile.dailyHours || 2,
        level: 'intermediate',
        completedTopicIds: doneTopicIds,
        preference: 'balanced',
        missedRescheduleNote: rescheduleNote,
      });

      if (keepProgress && syllabusPlan) {
        await rescheduleStudyPlanDoc(profile.uid, syllabusPlan.id, {
          durationDays: effectiveDays,
          dailyHours: profile.dailyHours || 2,
          level: syllabusPlan.level,
          examDate: syllabusPlan.examDate || '',
          preference: syllabusPlan.preference,
          planSummary: res.planSummary,
          days: res.days,
          completedDayNumbers: syllabusPlan.completedDayNumbers,
          completedChecklistKeys: syllabusPlan.completedChecklistKeys,
        });
        onPlanSaved({
          ...syllabusPlan,
          durationDays: effectiveDays,
          planSummary: res.planSummary,
          days: res.days,
        });
      } else {
        const created = await saveStudyPlanDoc(profile.uid, {
          syllabusId: activeSyllabus.id,
          subjectName: activeSyllabus.subjectName,
          language: lang,
          durationDays: effectiveDays,
          dailyHours: profile.dailyHours || 2,
          level: 'intermediate',
          examDate: '',
          preference: 'balanced',
          planSummary: res.planSummary,
          days: res.days,
          completedDayNumbers: [],
          completedChecklistKeys: [],
        });
        await updateUserProfile(profile.uid, { activePlanId: created.id });
        onPlanSaved(created);
      }
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Failed to generate study plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const toggleDayComplete = async (dayNumber: number) => {
    if (!syllabusPlan) return;
    const exists = syllabusPlan.completedDayNumbers.includes(dayNumber);
    const nextDays = exists
      ? syllabusPlan.completedDayNumbers.filter((n) => n !== dayNumber)
      : [...syllabusPlan.completedDayNumbers, dayNumber];

    const updated = { ...syllabusPlan, completedDayNumbers: nextDays };
    onPlanSaved(updated);
    await updateStudyPlanProgress(
      profile.uid,
      syllabusPlan.id,
      nextDays,
      syllabusPlan.completedChecklistKeys || []
    );
  };

  const toggleChecklist = async (dayNumber: number, itemIdx: number) => {
    if (!syllabusPlan) return;
    const key = `${dayNumber}:${itemIdx}`;
    const current = syllabusPlan.completedChecklistKeys || [];
    const next = current.includes(key)
      ? current.filter((k) => k !== key)
      : [...current, key];

    const updated = { ...syllabusPlan, completedChecklistKeys: next };
    onPlanSaved(updated);
    await updateStudyPlanProgress(
      profile.uid,
      syllabusPlan.id,
      syllabusPlan.completedDayNumbers,
      next
    );
  };

  // Generate additional mock test grounded strictly in active syllabus
  const handleGenerateMockTest = async (marksOverride?: number, minutesOverride?: number) => {
    if (!activeSyllabus) return;
    setExamError(null);
    setGeneratingExam(true);
    try {
      const lang = activeSyllabus.programmingLanguages[0] || profile.targetLanguage || 'C';
      const paper = await apiGeneratePaper({
        subjectName: activeSyllabus.subjectName,
        subjectCode: activeSyllabus.subjectCode,
        language: lang,
        units: activeSyllabus.units,
        totalMarks: marksOverride || examMarks,
        durationMinutes: minutesOverride || examMinutes,
        difficulty: examDifficulty,
        formats: ['mcq', 'short-answer', 'programming', 'output', 'debugging'],
        universityPattern: activeSyllabus.examStructure || null,
      });

      const saved = await saveMockExamDoc(profile.uid, {
        title: paper.paperTitle,
        subjectName: activeSyllabus.subjectName,
        language: lang,
        totalMarks: paper.totalMarks,
        durationMinutes: paper.durationMinutes,
        patternLabel: paper.patternLabel,
        sections: paper.sections,
        answerKey: paper.answerKey,
        status: 'ready',
      });

      onExamSaved(saved);
      setSelectedExamId(saved.id);
      setEvalReport(null);
      setMockRunning(false);
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Could not generate mock test.');
    } finally {
      setGeneratingExam(false);
    }
  };

  const handleStartTimedMock = (exam: MockExam) => {
    setSelectedExamId(exam.id);
    setMockAnswers({});
    setMarkedReview({});
    setEvalReport(null);
    setCurrentQIdx(0);
    setSecondsLeft(exam.durationMinutes * 60);
    setMockRunning(true);
    setExamSubView('timed');
  };

  const handleSubmitMock = async () => {
    if (!currentExam) return;
    setSubmittingMock(true);
    setExamError(null);
    try {
      const res = await apiEvaluateExam({
        examTitle: currentExam.title,
        questions: flatQuestions,
        answers: mockAnswers,
        answerKey: currentExam.answerKey,
      });

      const elapsed = Math.max(0, currentExam.durationMinutes * 60 - secondsLeft);
      if (currentExam.status === 'ready') {
        await submitMockExamResult(profile.uid, currentExam.id, {
          scoreObtained: res.totalObtained,
          accuracyPercent: res.accuracyPercent,
          strongTopics: res.strongTopics,
          weakTopics: res.weakTopics,
          timeTakenSeconds: elapsed,
        });
      }

      const updated: MockExam = {
        ...currentExam,
        status: 'submitted',
        scoreObtained: res.totalObtained,
        accuracyPercent: res.accuracyPercent,
        strongTopics: res.strongTopics,
        weakTopics: res.weakTopics,
        timeTakenSeconds: elapsed,
      };
      onExamSaved(updated);
      setEvalReport(res);
      setMockRunning(false);
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Mock evaluation failed.');
    } finally {
      setSubmittingMock(false);
    }
  };

  const handleSaveEditedOutline = async (regenerateAfter = false) => {
    if (!activeSyllabus) return;
    setSavingOutline(true);
    setOutlineNotice(null);
    try {
      await updateSyllabusUnits(profile.uid, activeSyllabus.id, {
        subjectName: editSubjectName,
        courseName: editCourseName,
        subjectCode: editSubjectCode,
        units: editUnits,
      });
      onSyllabusSaved({
        ...activeSyllabus,
        subjectName: editSubjectName,
        courseName: editCourseName,
        subjectCode: editSubjectCode,
        units: editUnits,
      });
      setOutlineNotice('Syllabus changes saved.');
      if (regenerateAfter) {
        setHubTab('roadmap');
        await handleGeneratePlanForActive(false);
      }
    } finally {
      setSavingOutline(false);
    }
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const totalTopicsCount = activeSyllabus
    ? activeSyllabus.units.reduce((acc, u) => acc + u.topics.length, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Top Studio Header & Saved Syllabi Strip */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Syllabus to Roadmap &amp; Mock Tests
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white mt-1">
              {activeSyllabus ? activeSyllabus.subjectName : 'Start with Your Syllabus'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {activeSyllabus
                ? `${activeSyllabus.units.length} units · ${totalTopicsCount} topics · ${
                    activeSyllabus.programmingLanguages.join(', ') || profile.targetLanguage
                  }`
                : 'Upload a PDF or type your syllabus topics below. AEVIA builds your study plan, visual roadmap, and mock test immediately.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onNavigate('studio', {
                  topicTitle: activeSyllabus?.units[0]?.topics[0]?.title,
                  language: activeSyllabus?.programmingLanguages[0] || profile.targetLanguage,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm border border-[#0F294A] text-[#0F294A] dark:border-blue-500 dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Visuals &amp; Audio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Play Games
            </button>
            {activeSyllabus && (
              <button
                type="button"
                onClick={() => setShowLauncher((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {showLauncher ? 'Hide Syllabus Input' : 'New Syllabus'}
              </button>
            )}
          </div>
        </div>

        {/* Saved Syllabi Switcher */}
        {syllabi.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400 mr-1">
              Saved:
            </span>
            {syllabi.map((syl) => {
              const selected = activeSyllabus?.id === syl.id;
              return (
                <button
                  key={syl.id}
                  type="button"
                  onClick={() => onSelectActiveSyllabus(syl.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {syl.subjectName} ({syl.units.length}u)
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Single-Step Syllabus Launcher (Optional PDF or Typed Syllabus) */}
      {showLauncher && (
        <form
          onSubmit={handleRunUnifiedPipeline}
          className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] no-print"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white">
                Provide Your Syllabus (PDF or Typed — Both Optional)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No extra profile forms needed. Drop a file, type/paste your syllabus, or combine both.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setTypedSyllabus(
                  'Unit 1: C Fundamentals, Data Types, Operators, Control Statements, Loops\nUnit 2: Functions, Recursion, Arrays & Strings\nUnit 3: Pointers, Dynamic Memory Allocation, Structures & Unions\nUnit 4: File Handling, Linked Lists, Stacks & Queues'
                )
              }
              className="text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Insert Sample CS Syllabus
            </button>
          </div>

          {/* Two Equal Hairline Input Zones */}
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {/* Option A: Upload PDF / File */}
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Option A · Upload Syllabus PDF / Document (Optional)
                </span>
                <span className="text-[11px] text-slate-400">PDF, DOCX, TXT, PNG, JPG</span>
              </div>

              <label className="block border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center hover:border-[#0F294A] dark:hover:border-blue-500 transition-colors cursor-pointer bg-slate-50/60 dark:bg-slate-950/40">
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => handleFilesAdded(e.target.files)}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#0F294A] dark:text-blue-400 mx-auto mb-2" />
                <div className="text-sm font-semibold text-[#0A0F1C] dark:text-white">
                  Choose PDF, DOCX, TXT, or syllabus image
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Multiple files supported
                </div>
              </label>

              {pendingFiles.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800">
                  {pendingFiles.map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-950"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-[#0F294A] dark:text-blue-400 shrink-0" />
                        <span className="truncate font-medium">{item.file.name}</span>
                        <span className="text-slate-400 tabular-nums">
                          {Math.max(1, Math.round(item.file.size / 1024))} KB
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles((prev) => prev.filter((p) => p.id !== item.id))
                        }
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Option B: Type / Paste Syllabus */}
            <div className="p-6 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="typed-syllabus-input"
                  className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Option B · Type or Paste Syllabus (Optional)
                </label>
                <span className="text-[11px] text-slate-400">Units, topics, or raw notes</span>
              </div>
              <textarea
                id="typed-syllabus-input"
                rows={7}
                value={typedSyllabus}
                onChange={(e) => setTypedSyllabus(e.target.value)}
                placeholder="Paste or type your syllabus here (e.g., Unit 1: Python Basics & Control Flow, Unit 2: Functions, Recursion & Lists, Unit 3: OOP & File Handling...)"
                className="flex-1 w-full p-3.5 text-sm rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0F294A]"
              />
            </div>
          </div>

          {/* Pipeline Progress / Warnings / Error */}
          {(pipelineStage || launcherError || launcherWarnings.length > 0) && (
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
              {pipelineStage && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { key: 'syllabus', label: '01. Reading & structuring syllabus' },
                    { key: 'plan', label: '02. Building study plan & roadmap' },
                    { key: 'mock', label: '03. Composing syllabus mock test' },
                  ].map((step) => {
                    const order = ['syllabus', 'plan', 'mock'];
                    const activeIdx = order.indexOf(pipelineStage);
                    const stepIdx = order.indexOf(step.key);
                    const done = stepIdx < activeIdx;
                    const current = stepIdx === activeIdx;
                    return (
                      <div
                        key={step.key}
                        className={`p-3 border ${
                          done
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                            : current
                            ? 'border-[#0F294A] dark:border-blue-500 bg-white dark:bg-slate-900 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400'
                        }`}
                      >
                        {done ? '✓ ' : current ? 'Working: ' : ''}
                        {step.label}
                      </div>
                    );
                  })}
                </div>
              )}

              {launcherError && (
                <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{launcherError}</span>
                </div>
              )}

              {launcherWarnings.length > 0 && (
                <div className="p-3 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                  {launcherWarnings.map((w, i) => (
                    <div key={i}>· {w}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Action Bar */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 mr-1">Target Timeline:</span>
              {[10, 14, 30, 60].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setLauncherDays(d)}
                  className={`px-2.5 py-1 font-mono font-semibold rounded-sm border cursor-pointer tabular-nums ${
                    launcherDays === d
                      ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={Boolean(pipelineStage)}
              className="px-6 py-2.5 text-sm font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {pipelineStage
                ? 'Generating Study Plan & Mock Test...'
                : 'Generate Study Plan, Roadmap & Mock Test'}
            </button>
          </div>
        </form>
      )}

      {/* Active Syllabus Workspace Tabs */}
      {activeSyllabus && (
        <div className="space-y-6">
          {/* Swiss Segmented Hub Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 no-print">
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
              {[
                { id: 'roadmap', label: '01. Study Plan & Roadmap' },
                {
                  id: 'mock',
                  label: `02. Mock Tests & Papers (${displayedExams.length})`,
                },
                {
                  id: 'outline',
                  label: `03. Syllabus Outline (${activeSyllabus.units.length} units)`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHubTab(t.id as 'roadmap' | 'mock' | 'outline')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    hubTab === t.id
                      ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0A0F1C] dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {syllabusPlan && (
              <div className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Progress: {syllabusPlan.completedDayNumbers.length} / {syllabusPlan.days.length} days
              </div>
            )}
          </div>

          {/* TAB 01: STUDY PLAN & VISUAL ROADMAP */}
          {hubTab === 'roadmap' && (
            <div className="space-y-6">
              {/* Timeline Control Strip */}
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 mr-1">
                    Duration:
                  </span>
                  {[10, 14, 30, 60].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setCustomPlanDays('');
                        setPlanDays(d);
                      }}
                      className={`px-2.5 py-1 font-mono font-semibold rounded-sm border cursor-pointer tabular-nums ${
                        !customPlanDays && planDays === d
                          ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                  <input
                    type="number"
                    min={3}
                    max={90}
                    value={customPlanDays}
                    onChange={(e) => setCustomPlanDays(e.target.value)}
                    placeholder="Custom days"
                    className="w-28 px-2.5 py-1 text-xs rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={generatingPlan}
                    onClick={() => handleGeneratePlanForActive(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {generatingPlan
                      ? 'Building Plan...'
                      : syllabusPlan
                      ? `Regenerate ${customPlanDays || planDays}-Day Plan`
                      : `Generate ${customPlanDays || planDays}-Day Plan`}
                  </button>

                  {syllabusPlan && (
                    <button
                      type="button"
                      disabled={generatingPlan}
                      onClick={() =>
                        handleGeneratePlanForActive(
                          true,
                          'Student missed a day; redistribute incomplete syllabus topics cleanly into remaining days while keeping completed progress.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Missed a Day? Reschedule
                    </button>
                  )}
                </div>
              </div>

              {planError && (
                <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {planError}
                </div>
              )}

              {/* Visual Unit-by-Unit Milestone Roadmap */}
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white">
                      Syllabus Visual Roadmap
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ordered strictly from your syllabus units and topic dependencies. Click any topic to study, code, or test.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800">
                  {activeSyllabus.units.map((unit, idx) => {
                    const unitDays = syllabusPlan
                      ? syllabusPlan.days.filter((d) =>
                          d.unitTitle.toLowerCase().includes(unit.title.toLowerCase().slice(0, 12))
                        )
                      : [];
                    const unitDone = syllabusPlan
                      ? unitDays.filter((d) =>
                          syllabusPlan.completedDayNumbers.includes(d.dayNumber)
                        ).length
                      : 0;
                    const pct =
                      unitDays.length > 0 ? Math.round((unitDone / unitDays.length) * 100) : 0;

                    return (
                      <div
                        key={unit.id}
                        className="p-5 flex flex-col justify-between gap-4 bg-white dark:bg-[#0F172A]"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 mb-1.5 tabular-nums">
                            <span>UNIT {String(idx + 1).padStart(2, '0')}</span>
                            <span>
                              {unit.estimatedHours}h · {unit.weightageMarks}m
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#0A0F1C] dark:text-white mb-3">
                            {unit.title}
                          </h3>
                          <ul className="space-y-2">
                            {unit.topics.map((topic) => (
                              <li
                                key={topic.id}
                                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                              >
                                <span className="text-slate-700 dark:text-slate-200 truncate">
                                  {topic.title}
                                </span>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigate('studio', {
                                        topicTitle: topic.title,
                                        language:
                                          activeSyllabus.programmingLanguages[0] ||
                                          profile.targetLanguage,
                                      })
                                    }
                                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                  >
                                    Visuals
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigate('tutor', {
                                        topicTitle: topic.title,
                                        language:
                                          activeSyllabus.programmingLanguages[0] ||
                                          profile.targetLanguage,
                                      })
                                    }
                                    className="text-[11px] font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
                                  >
                                    Learn →
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1 tabular-nums">
                            <span>Roadmap Progress</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#0F294A] dark:bg-blue-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Day-by-Day Study Schedule */}
              {syllabusPlan ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white">
                        {syllabusPlan.durationDays}-Day Study Schedule
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {syllabusPlan.planSummary}
                      </p>
                    </div>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#0F172A]">
                    {syllabusPlan.days.map((day) => {
                      const isDone = syllabusPlan.completedDayNumbers.includes(day.dayNumber);
                      return (
                        <div
                          key={day.dayNumber}
                          className={`p-5 sm:p-6 transition-colors ${
                            isDone ? 'bg-emerald-50/30 dark:bg-emerald-950/10' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                            <div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                                <span className="font-mono font-semibold text-[#0F294A] dark:text-blue-400 tabular-nums">
                                  DAY {String(day.dayNumber).padStart(2, '0')}
                                </span>
                                <span>·</span>
                                <span>{day.unitTitle}</span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">
                                  {day.estimatedMinutes} mins
                                </span>
                                {day.isWeeklyAssessment && (
                                  <>
                                    <span>·</span>
                                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                                      Checkpoint Test
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white mt-1">
                                {day.topicTitle}
                              </h3>
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleDayComplete(day.dayNumber)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer shrink-0 ${
                                isDone
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isDone ? 'Completed' : 'Mark Day Done'}
                            </button>
                          </div>

                          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                            {day.introObjective}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mb-4">
                            <div className="p-3.5 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1">
                              <div className="font-semibold text-[#0A0F1C] dark:text-white">
                                Coding Exercise &amp; Revision Focus
                              </div>
                              <p className="text-slate-600 dark:text-slate-400">
                                {day.codingExercisePrompt}
                              </p>
                              <p className="text-slate-500 pt-1">Revision: {day.revisionNote}</p>
                            </div>

                            <div className="p-3.5 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5">
                              <div className="font-semibold text-[#0A0F1C] dark:text-white">
                                Daily Checklist
                              </div>
                              {day.checklist.map((item, idx) => {
                                const checked = (syllabusPlan.completedChecklistKeys || []).includes(
                                  `${day.dayNumber}:${idx}`
                                );
                                return (
                                  <label
                                    key={idx}
                                    className="flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleChecklist(day.dayNumber, idx)}
                                      className="accent-[#0F294A]"
                                    />
                                    <span className={checked ? 'line-through text-slate-400' : ''}>
                                      {item}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('studio', {
                                  topicTitle: day.topicTitle,
                                  language:
                                    activeSyllabus.programmingLanguages[0] || profile.targetLanguage,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-[#0F294A] text-[#0F294A] dark:border-blue-500 dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              Flowchart, Audio &amp; Video
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('tutor', {
                                  topicTitle: day.topicTitle,
                                  language:
                                    activeSyllabus.programmingLanguages[0] || profile.targetLanguage,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              9-Step Tutor
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('playground', {
                                  language:
                                    activeSyllabus.programmingLanguages[0] || profile.targetLanguage,
                                  prompt: day.codingExercisePrompt,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Code2 className="w-3.5 h-3.5" />
                              Open Coding Lab
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('quiz', {
                                  topicTitle: day.topicTitle,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                              Topic Quiz
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    No active study schedule generated for this syllabus yet.
                  </p>
                  <button
                    type="button"
                    disabled={generatingPlan}
                    onClick={() => handleGeneratePlanForActive(false)}
                    className="px-5 py-2.5 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                  >
                    Generate Study Plan Now
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 02: SYLLABUS-GROUNDED MOCK TESTS & PAPERS */}
          {hubTab === 'mock' && (
            <div className="space-y-6">
              {/* Mock Test Generator Bar */}
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    Marks:
                    <input
                      type="number"
                      min={10}
                      max={150}
                      value={examMarks}
                      onChange={(e) => setExamMarks(Number(e.target.value) || 70)}
                      className="w-16 px-2 py-1 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    Minutes:
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={examMinutes}
                      onChange={(e) => setExamMinutes(Number(e.target.value) || 120)}
                      className="w-16 px-2 py-1 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </label>
                  <select
                    value={examDifficulty}
                    onChange={(e) => setExamDifficulty(e.target.value)}
                    className="px-2.5 py-1 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="university">University Standard</option>
                    <option value="challenging">Challenging</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={generatingExam}
                    onClick={() => handleGenerateMockTest(30, 45)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Quick 30-Mark Test
                  </button>
                  <button
                    type="button"
                    disabled={generatingExam}
                    onClick={() => handleGenerateMockTest()}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {generatingExam ? 'Composing Mock Test...' : 'Generate New Mock Test'}
                  </button>
                </div>
              </div>

              {examError && (
                <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 no-print">
                  {examError}
                </div>
              )}

              {/* Generated Mock Tests Selector */}
              {displayedExams.length > 0 && (
                <div className="flex flex-wrap gap-2 no-print">
                  {displayedExams.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setSelectedExamId(ex.id);
                        setMockRunning(false);
                        setEvalReport(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer ${
                        currentExam?.id === ex.id
                          ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
                      }`}
                    >
                      {ex.title} ({ex.totalMarks}m)
                      {ex.status === 'submitted' && ex.accuracyPercent !== undefined
                        ? ` · ${Math.round(ex.accuracyPercent)}%`
                        : ''}
                    </button>
                  ))}
                </div>
              )}

              {currentExam ? (
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
                  {/* Mock Test Header Bar */}
                  <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 no-print">
                    <div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {currentExam.patternLabel} · {currentExam.language} ·{' '}
                        {currentExam.durationMinutes} mins · {currentExam.totalMarks} Marks
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#0A0F1C] dark:text-white mt-0.5">
                        {currentExam.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartTimedMock(currentExam)}
                        className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
                      >
                        {mockRunning ? 'Restart Timed Mock' : 'Start Timed Mock Test'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMockRunning(false);
                          setExamSubView('paper');
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                          examSubView === 'paper' && !mockRunning
                            ? 'border-[#0F294A] bg-slate-100 dark:bg-slate-800'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        Question Paper
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMockRunning(false);
                          setExamSubView('key');
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                          examSubView === 'key' && !mockRunning
                            ? 'border-[#0F294A] bg-slate-100 dark:bg-slate-800'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        Answer Key
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMockRunning(false);
                          window.print();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print PDF
                      </button>
                    </div>
                  </div>

                  {/* Timed Mock Runner */}
                  {examSubView === 'timed' && mockRunning && flatQuestions[currentQIdx] && (
                    <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-8 space-y-5">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            QUESTION {currentQIdx + 1} / {flatQuestions.length} ·{' '}
                            <span className="tabular-nums">{flatQuestions[currentQIdx].marks} MARKS</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#0F294A] dark:text-blue-400 tabular-nums">
                            <Clock className="w-4 h-4" />
                            {formatTimer(secondsLeft)}
                          </span>
                        </div>

                        <p className="text-base font-medium text-[#0A0F1C] dark:text-white leading-relaxed">
                          {flatQuestions[currentQIdx].prompt}
                        </p>

                        {flatQuestions[currentQIdx].codeSnippet && (
                          <pre className="p-4 bg-[#0A0F1C] text-slate-100 text-xs font-mono overflow-x-auto">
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
                                  className={`w-full text-left px-4 py-2.5 text-sm border cursor-pointer ${
                                    picked
                                      ? 'border-[#0F294A] bg-slate-100 dark:bg-blue-950/40 dark:border-blue-500 font-semibold'
                                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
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
                            placeholder="Write your code or descriptive solution here..."
                            className="w-full p-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs sm:text-sm"
                          />
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              const qid = flatQuestions[currentQIdx].id;
                              setMarkedReview((p) => ({ ...p, [qid]: !p[qid] }));
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5 text-amber-600" />
                            {markedReview[flatQuestions[currentQIdx].id]
                              ? 'Marked for Review'
                              : 'Mark for Review'}
                          </button>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={currentQIdx === 0}
                              onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}
                              className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                            >
                              Previous
                            </button>
                            {currentQIdx < flatQuestions.length - 1 ? (
                              <button
                                type="button"
                                onClick={() => setCurrentQIdx((i) => i + 1)}
                                className="px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                              >
                                Save &amp; Next
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={submittingMock}
                                onClick={handleSubmitMock}
                                className="px-4 py-2 text-xs font-semibold rounded-sm bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                {submittingMock ? 'Grading...' : 'Submit & Grade'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Question Palette */}
                      <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 p-5 space-y-4 h-fit">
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
                                className={`py-2 text-xs font-mono font-semibold border cursor-pointer tabular-nums ${
                                  currentQIdx === idx
                                    ? 'border-[#0F294A] bg-[#0F294A] text-white'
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
                          className="w-full py-2.5 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                        >
                          {submittingMock ? 'Evaluating...' : 'Submit Exam Now'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Graded Report */}
                  {examSubView === 'timed' && !mockRunning && evalReport && (
                    <div className="p-6 space-y-6">
                      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                        <div className="p-4">
                          <div className="text-xs text-slate-500">Score</div>
                          <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                            {evalReport.totalObtained} / {evalReport.totalMax}
                          </div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500">Accuracy</div>
                          <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                            {evalReport.accuracyPercent}%
                          </div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500">Strong Topics</div>
                          <div className="text-xs font-medium mt-1">
                            {evalReport.strongTopics.join(', ') || '—'}
                          </div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500">Weak Topics</div>
                          <div className="text-xs font-medium text-amber-700 dark:text-amber-400 mt-1">
                            {evalReport.weakTopics.join(', ') || 'None'}
                          </div>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800">
                        {evalReport.evaluations.map((ev, idx) => (
                          <div key={ev.questionId} className="p-4 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between font-semibold">
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2
                                  className={`w-4 h-4 ${
                                    ev.isCorrect ? 'text-emerald-600' : 'text-amber-600'
                                  }`}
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
                  )}

                  {/* Question Paper View */}
                  {examSubView === 'paper' && !mockRunning && (
                    <div className="p-6 sm:p-8 space-y-6">
                      {currentExam.sections.map((sec, sIdx) => (
                        <div key={sIdx} className="space-y-4">
                          <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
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
                                  {q.topic} · {q.type}
                                </div>
                                {q.codeSnippet && (
                                  <pre className="p-3 bg-[#0A0F1C] text-slate-100 text-xs font-mono overflow-x-auto">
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
                  )}

                  {/* Separate Answer Key */}
                  {examSubView === 'key' && !mockRunning && (
                    <div className="p-6 sm:p-8 divide-y divide-slate-200 dark:divide-slate-800">
                      {currentExam.answerKey.map((ak) => (
                        <div key={ak.questionId} className="py-4 first:pt-0 last:pb-0 space-y-2 text-xs">
                          <div className="font-semibold text-sm">
                            {ak.numberLabel}. Answer: {ak.correctAnswer}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">{ak.detailedSolution}</p>
                          {ak.codeSolution && (
                            <pre className="p-3 bg-[#0A0F1C] text-slate-100 font-mono overflow-x-auto">
                              {ak.codeSolution}
                            </pre>
                          )}
                          {ak.expectedOutput && (
                            <div className="font-mono text-slate-500">
                              Expected Output: {ak.expectedOutput}
                            </div>
                          )}
                          <div className="text-[#0F294A] dark:text-blue-400">
                            Marking Scheme: {ak.markingScheme}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    No mock test generated for this syllabus yet.
                  </p>
                  <button
                    type="button"
                    disabled={generatingExam}
                    onClick={() => handleGenerateMockTest()}
                    className="px-5 py-2.5 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                  >
                    Generate Syllabus Mock Test
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 03: EDITABLE SYLLABUS OUTLINE */}
          {hubTab === 'outline' && (
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white">
                    Extracted Syllabus Outline
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Adjust units, topics, or subtopics anytime and regenerate your plan or tests.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingOutline}
                    onClick={() => handleSaveEditedOutline(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingOutline ? 'Saving...' : 'Save Outline'}
                  </button>
                  <button
                    type="button"
                    disabled={savingOutline}
                    onClick={() => handleSaveEditedOutline(true)}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
                  >
                    Save &amp; Regenerate Plan
                  </button>
                </div>
              </div>

              {outlineNotice && (
                <div className="p-3 border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200">
                  {outlineNotice}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Subject Name</label>
                  <input
                    type="text"
                    value={editSubjectName}
                    onChange={(e) => setEditSubjectName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Course Name</label>
                  <input
                    type="text"
                    value={editCourseName}
                    onChange={(e) => setEditCourseName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Subject Code</label>
                  <input
                    type="text"
                    value={editSubjectCode}
                    onChange={(e) => setEditSubjectCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="space-y-4">
                {editUnits.map((unit, uIdx) => (
                  <div
                    key={unit.id}
                    className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                      <input
                        type="text"
                        value={unit.title}
                        onChange={(e) => {
                          const copy = [...editUnits];
                          copy[uIdx] = { ...unit, title: e.target.value };
                          setEditUnits(copy);
                        }}
                        className="flex-1 px-3 py-1.5 text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setEditUnits(editUnits.filter((_, i) => i !== uIdx))}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer self-end sm:self-center"
                        title="Remove Unit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-2 pl-2">
                      {unit.topics.map((topic, tIdx) => (
                        <div
                          key={topic.id}
                          className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                        >
                          <input
                            type="text"
                            value={topic.title}
                            onChange={(e) => {
                              const copy = [...editUnits];
                              const topicsCopy = [...unit.topics];
                              topicsCopy[tIdx] = { ...topic, title: e.target.value };
                              copy[uIdx] = { ...unit, topics: topicsCopy };
                              setEditUnits(copy);
                            }}
                            className="flex-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <input
                            type="text"
                            value={topic.subtopics.join(', ')}
                            onChange={(e) => {
                              const copy = [...editUnits];
                              const topicsCopy = [...unit.topics];
                              topicsCopy[tIdx] = {
                                ...topic,
                                subtopics: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              };
                              copy[uIdx] = { ...unit, topics: topicsCopy };
                              setEditUnits(copy);
                            }}
                            placeholder="Subtopics"
                            className="flex-1 px-2.5 py-1 text-xs text-slate-500 border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <select
                            value={topic.difficulty}
                            onChange={(e) => {
                              const copy = [...editUnits];
                              const topicsCopy = [...unit.topics];
                              topicsCopy[tIdx] = {
                                ...topic,
                                difficulty: e.target.value as DifficultyLevel,
                              };
                              copy[uIdx] = { ...unit, topics: topicsCopy };
                              setEditUnits(copy);
                            }}
                            className="px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          >
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...editUnits];
                              copy[uIdx] = {
                                ...unit,
                                topics: unit.topics.filter((_, i) => i !== tIdx),
                              };
                              setEditUnits(copy);
                            }}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...editUnits];
                          copy[uIdx] = {
                            ...unit,
                            topics: [
                              ...unit.topics,
                              {
                                id: makeSafeId('top'),
                                title: 'New Topic',
                                subtopics: ['Concepts', 'Examples'],
                                difficulty: 'intermediate',
                                dependencies: [],
                                keyConcepts: [],
                              },
                            ],
                          };
                          setEditUnits(copy);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Topic
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setEditUnits([
                      ...editUnits,
                      {
                        id: makeSafeId('unit'),
                        title: `Unit ${editUnits.length + 1}: New Unit`,
                        estimatedHours: 5,
                        weightageMarks: 14,
                        topics: [],
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Unit
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
