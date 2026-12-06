import React, { useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Code2,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { apiGenerateStudyPlan } from '../lib/aiApi';
import {
  rescheduleStudyPlanDoc,
  saveStudyPlanDoc,
  updateStudyPlanProgress,
  updateUserProfile,
} from '../lib/firebase';
import type {
  AppRoute,
  DifficultyLevel,
  PlanPreference,
  PlatformConfig,
  StudyPlan,
  Syllabus,
  UserProfile,
} from '../types/aevia';

interface StudyPlanViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  activePlan: StudyPlan | null;
  platformConfig: PlatformConfig;
  onPlanSaved: (plan: StudyPlan) => void;
  onNavigate: (route: AppRoute, context?: { topicTitle?: string }) => void;
}

export const StudyPlanView: React.FC<StudyPlanViewProps> = ({
  profile,
  activeSyllabus,
  activePlan,
  platformConfig,
  onPlanSaved,
  onNavigate,
}) => {
  const [durationDays, setDurationDays] = useState<number>(activePlan?.durationDays || 10);
  const [customDays, setCustomDays] = useState<string>('');
  const [dailyHours, setDailyHours] = useState<number>(activePlan?.dailyHours || profile.dailyHours || 2);
  const [level, setLevel] = useState<DifficultyLevel>(activePlan?.level || 'beginner');
  const [examDate, setExamDate] = useState<string>(activePlan?.examDate || '');
  const [preference, setPreference] = useState<PlanPreference>(activePlan?.preference || 'balanced');
  const [completedTopicIds, setCompletedTopicIds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;

  const effectiveDays = customDays ? Math.min(Math.max(Number(customDays) || 10, 3), 90) : durationDays;

  const handleGenerate = async (keepExistingProgress = false, rescheduleNote = '') => {
    if (!activeSyllabus) {
      setError('Please upload or select an active syllabus first.');
      return;
    }
    if (effectiveDays > limits.maxPlanDays) {
      setError(
        `Your ${profile.tier} plan supports up to ${limits.maxPlanDays}-day schedules. Upgrade to Premium (demo toggle available in Plan & Limits) for 30 & 60-day timelines.`
      );
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const doneTopics = keepExistingProgress && activePlan
        ? Array.from(
            new Set([
              ...completedTopicIds,
              ...activePlan.days
                .filter((d) => activePlan.completedDayNumbers.includes(d.dayNumber))
                .map((d) => d.topicId),
            ])
          )
        : completedTopicIds;

      const res = await apiGenerateStudyPlan({
        subjectName: activeSyllabus.subjectName,
        language: activeSyllabus.programmingLanguages[0] || profile.targetLanguage,
        units: activeSyllabus.units,
        durationDays: effectiveDays,
        dailyHours,
        level,
        examDate,
        completedTopicIds: doneTopics,
        preference,
        missedRescheduleNote: rescheduleNote,
      });

      if (keepExistingProgress && activePlan) {
        await rescheduleStudyPlanDoc(profile.uid, activePlan.id, {
          durationDays: effectiveDays,
          dailyHours,
          level,
          examDate,
          preference,
          planSummary: res.planSummary,
          days: res.days,
          completedDayNumbers: activePlan.completedDayNumbers,
          completedChecklistKeys: activePlan.completedChecklistKeys,
        });
        onPlanSaved({
          ...activePlan,
          durationDays: effectiveDays,
          dailyHours,
          level,
          examDate,
          preference,
          planSummary: res.planSummary,
          days: res.days,
        });
      } else {
        const created = await saveStudyPlanDoc(profile.uid, {
          syllabusId: activeSyllabus.id,
          subjectName: activeSyllabus.subjectName,
          language: activeSyllabus.programmingLanguages[0] || profile.targetLanguage,
          durationDays: effectiveDays,
          dailyHours,
          level,
          examDate,
          preference,
          planSummary: res.planSummary,
          days: res.days,
          completedDayNumbers: [],
          completedChecklistKeys: [],
        });
        await updateUserProfile(profile.uid, { activePlanId: created.id });
        onPlanSaved(created);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleDayComplete = async (dayNumber: number) => {
    if (!activePlan) return;
    const exists = activePlan.completedDayNumbers.includes(dayNumber);
    const nextDays = exists
      ? activePlan.completedDayNumbers.filter((n) => n !== dayNumber)
      : [...activePlan.completedDayNumbers, dayNumber];

    const updated = { ...activePlan, completedDayNumbers: nextDays };
    onPlanSaved(updated);
    await updateStudyPlanProgress(
      profile.uid,
      activePlan.id,
      nextDays,
      activePlan.completedChecklistKeys || []
    );
  };

  const toggleChecklist = async (dayNumber: number, itemIdx: number) => {
    if (!activePlan) return;
    const key = `${dayNumber}:${itemIdx}`;
    const current = activePlan.completedChecklistKeys || [];
    const next = current.includes(key)
      ? current.filter((k) => k !== key)
      : [...current, key];

    const updated = { ...activePlan, completedChecklistKeys: next };
    onPlanSaved(updated);
    await updateStudyPlanProgress(
      profile.uid,
      activePlan.id,
      activePlan.completedDayNumbers,
      next
    );
  };

  if (!activeSyllabus) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
        <CalendarClock className="w-10 h-10 text-blue-700 dark:text-blue-400 mx-auto" />
        <h2 className="font-display text-xl font-bold">Upload a Syllabus First</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Your personalized 10, 30, or 60-day study plan is built directly from your extracted syllabus units and dependencies.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('syllabus')}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
        >
          Go to Syllabus Upload
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Personalized Study Plan Generator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Syllabus: <strong>{activeSyllabus.subjectName}</strong> · Choose crash, standard, detailed, or custom preparation duration.
        </p>
      </div>

      {/* 3 Plan Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            days: 10,
            title: '10-Day Crash Plan',
            subtitle: 'For tight exam deadlines & rapid high-yield coverage',
            locked: false,
          },
          {
            days: 30,
            title: '30-Day Standard Plan',
            subtitle: 'Balanced concept clarity, coding practice & weekly tests',
            locked: limits.maxPlanDays < 30,
          },
          {
            days: 60,
            title: '60-Day Detailed Plan',
            subtitle: 'Thorough deep-dive, debugging mastery & full mock exams',
            locked: limits.maxPlanDays < 60,
          },
        ].map((card) => {
          const selected = !customDays && durationDays === card.days;
          return (
            <button
              key={card.days}
              type="button"
              onClick={() => {
                setCustomDays('');
                setDurationDays(card.days);
              }}
              className={`p-5 rounded-xl border text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                  {card.days} DAYS
                </span>
                {card.locked && (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">Premium</span>
                )}
              </div>
              <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {card.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{card.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Configuration Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Custom Days (optional)
            </label>
            <input
              type="number"
              min={3}
              max={90}
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              placeholder={`Selected: ${durationDays}`}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Daily Study Hours
            </label>
            <input
              type="number"
              min={0.5}
              max={12}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value) || 2)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Current Programming Level
            </label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as DifficultyLevel)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Exam Date (optional)
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Study Focus Preference
            </label>
            <select
              value={preference}
              onChange={(e) => setPreference(e.target.value as PlanPreference)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="balanced">Balanced (Theory + Code)</option>
              <option value="practice">More Coding Practice</option>
              <option value="theory">More Exam Theory</option>
            </select>
          </div>
        </div>

        {/* Already completed topics */}
        <div>
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            Already Completed Topics (checked topics will be skipped or scheduled for light revision):
          </div>
          <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
            {activeSyllabus.units.flatMap((u) => u.topics).map((topic) => {
              const checked = completedTopicIds.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() =>
                    setCompletedTopicIds((prev) =>
                      checked ? prev.filter((id) => id !== topic.id) : [...prev, topic.id]
                    )
                  }
                  className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {topic.title}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate(false)}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
          >
            {generating ? 'Building Realistic Timetable...' : `Generate ${effectiveDays}-Day Study Plan`}
          </button>

          {activePlan && (
            <>
              <button
                type="button"
                disabled={generating}
                onClick={() =>
                  handleGenerate(
                    true,
                    'Student missed a study day; redistribute all incomplete topics cleanly into remaining days while preserving completed progress.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Missed a Day? Reschedule Tasks
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate(true)}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Update Duration (Keep Progress)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Active Study Timetable */}
      {activePlan && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activePlan.durationDays}-Day Schedule · {activePlan.subjectName}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {activePlan.planSummary}
              </p>
            </div>
            <div className="text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              {activePlan.completedDayNumbers.length} / {activePlan.days.length} Days Completed
            </div>
          </div>

          <div className="space-y-3">
            {activePlan.days.map((day) => {
              const isDayDone = activePlan.completedDayNumbers.includes(day.dayNumber);
              return (
                <div
                  key={day.dayNumber}
                  className={`rounded-xl border p-5 transition-colors ${
                    isDayDone
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                          Day {day.dayNumber}
                        </span>
                        <span>·</span>
                        <span>{day.unitTitle}</span>
                        <span>·</span>
                        <span className="tabular-nums">{day.estimatedMinutes} mins</span>
                        {day.isWeeklyAssessment && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              Weekly Assessment
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {day.topicTitle}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleDayComplete(day.dayNumber)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer shrink-0 ${
                        isDayDone
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isDayDone ? 'Completed' : 'Mark Day Done'}
                    </button>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">
                    {day.introObjective}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mb-4">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Coding Exercise &amp; Revision
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">{day.codingExercisePrompt}</p>
                      <p className="text-slate-500 dark:text-slate-400 pt-1">
                        Revision: {day.revisionNote}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Daily Completion Checklist
                      </div>
                      {day.checklist.map((item, idx) => {
                        const checked = (activePlan.completedChecklistKeys || []).includes(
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
                              className="accent-blue-700 rounded"
                            />
                            <span className={checked ? 'line-through text-slate-400' : ''}>
                              {item}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onNavigate('tutor', { topicTitle: day.topicTitle })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Learn Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('playground', { topicTitle: day.topicTitle })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      Practise Code
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('quiz', { topicTitle: day.topicTitle })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
      )}
    </div>
  );
};
