import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Code2,
  FileText,
  Flame,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  MessageSquare,
  PlayCircle,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import type {
  AppRoute,
  Flashcard,
  MockExam,
  PracticeSubmission,
  QuizAttempt,
  StudyPlan,
  Syllabus,
  UserProfile,
} from '../types/aevia';
import type { RouteContext } from './AppShell';

interface DashboardViewProps {
  profile: UserProfile;
  syllabi: Syllabus[];
  activeSyllabus: Syllabus | null;
  activePlan: StudyPlan | null;
  quizAttempts: QuizAttempt[];
  practiceSubmissions: PracticeSubmission[];
  mockExams: MockExam[];
  flashcards: Flashcard[];
  onNavigate: (route: AppRoute, context?: RouteContext) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  syllabi,
  activeSyllabus,
  activePlan,
  quizAttempts,
  practiceSubmissions,
  mockExams,
  flashcards,
  onNavigate,
}) => {
  const totalTopics = activeSyllabus
    ? activeSyllabus.units.reduce((acc, u) => acc + u.topics.length, 0)
    : 0;
  const completedDaysCount = activePlan ? activePlan.completedDayNumbers.length : 0;
  const totalPlanDays = activePlan ? activePlan.days.length : 0;
  const syllabusCompletionPercent =
    totalPlanDays > 0 ? Math.round((completedDaysCount / totalPlanDays) * 100) : 0;

  const nextDay = activePlan
    ? activePlan.days.find((d) => !activePlan.completedDayNumbers.includes(d.dayNumber)) ||
      activePlan.days[0]
    : null;

  const dueFlashcards = flashcards.filter(
    (c) => new Date(c.nextReviewAt).getTime() <= Date.now()
  );

  const avgQuizAccuracy =
    quizAttempts.length > 0
      ? Math.round(
          quizAttempts.reduce((acc, q) => acc + q.accuracyPercent, 0) / quizAttempts.length
        )
      : null;

  // Derive real weak topics from quizzes and mock exams
  const weakTopicsSet = new Set<string>();
  quizAttempts.forEach((q) => {
    if (q.accuracyPercent < 70) weakTopicsSet.add(q.topicTitle);
    (q.weakSubtopics || []).forEach((s) => weakTopicsSet.add(s));
  });
  mockExams.forEach((m) => {
    (m.weakTopics || []).forEach((w) => weakTopicsSet.add(w));
  });
  const weakTopics = Array.from(weakTopicsSet).slice(0, 6);

  // Real charts data
  const quizTrendData = [...quizAttempts]
    .slice(0, 8)
    .reverse()
    .map((q, idx) => ({
      label:
        q.topicTitle.length > 14
          ? q.topicTitle.slice(0, 14) + '…'
          : q.topicTitle || `Quiz ${idx + 1}`,
      accuracy: Math.round(q.accuracyPercent),
    }));

  const topicPerfMap = new Map<string, { total: number; count: number }>();
  quizAttempts.forEach((q) => {
    const existing = topicPerfMap.get(q.topicTitle) || { total: 0, count: 0 };
    topicPerfMap.set(q.topicTitle, {
      total: existing.total + q.accuracyPercent,
      count: existing.count + 1,
    });
  });
  const topicPerfData = Array.from(topicPerfMap.entries())
    .slice(0, 6)
    .map(([topic, stats]) => ({
      topic: topic.length > 14 ? topic.slice(0, 14) + '…' : topic,
      score: Math.round(stats.total / stats.count),
    }));

  const dailyProgressData = activePlan
    ? activePlan.days.slice(0, 14).map((d) => ({
        day: `D${d.dayNumber}`,
        completed: activePlan.completedDayNumbers.includes(d.dayNumber) ? 100 : 0,
        plannedMinutes: d.estimatedMinutes,
      }))
    : [];

  const codingSuccessCount = practiceSubmissions.filter((s) => s.isCorrect).length;

  // Recommended next activity
  const recommendedAction = !activeSyllabus
    ? {
        title: 'Provide Your Programming Syllabus',
        desc: 'Upload a PDF or type your syllabus topics to generate your study plan, roadmap, and mock test immediately.',
        cta: 'Open Core Hub',
        route: 'hub' as AppRoute,
      }
    : !activePlan
    ? {
        title: 'Generate Your Study Plan & Roadmap',
        desc: `Turn ${totalTopics} extracted topics in ${activeSyllabus.subjectName} into a day-by-day timetable.`,
        cta: 'Open Roadmap',
        route: 'planner' as AppRoute,
      }
    : weakTopics.length > 0
    ? {
        title: `Revise Weak Topic: ${weakTopics[0]}`,
        desc: 'Your recent assessment showed lower accuracy here. Review with the 9-Step AI Tutor.',
        cta: 'Open AI Tutor',
        route: 'tutor' as AppRoute,
        topicTitle: weakTopics[0],
      }
    : nextDay
    ? {
        title: `Day ${nextDay.dayNumber}: ${nextDay.topicTitle}`,
        desc: nextDay.introObjective,
        cta: 'Continue Learning',
        route: 'tutor' as AppRoute,
        topicTitle: nextDay.topicTitle,
      }
    : {
        title: 'Take a Syllabus Mock Exam',
        desc: 'Attempt a timed mock test aligned directly with your syllabus.',
        cta: 'Open Mock Tests',
        route: 'exams' as AppRoute,
      };

  return (
    <div className="space-y-8">
      {/* Header Welcome + Continue Learning CTA */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{profile.university || 'Workspace Overview'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {profile.degree || 'Engineering'} {profile.branch ? `(${profile.branch})` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.targetLanguage}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white">
            Welcome back, {profile.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {activeSyllabus
              ? `Active Syllabus: ${activeSyllabus.subjectName} (${totalTopics} topics)`
              : 'Provide your programming syllabus in Core Hub to personalize your roadmap and tests.'}
            {activePlan ? ` · ${activePlan.durationDays}-Day Schedule` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate(
              recommendedAction.route,
              recommendedAction.topicTitle
                ? { topicTitle: recommendedAction.topicTitle }
                : undefined
            )
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{recommendedAction.cta}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Swiss Hairline KPI Grid */}
      <div className="border border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800">
        <div className="p-5 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#0A0F1C] dark:text-white">
            {profile.streak || 1} {profile.streak === 1 ? 'Day' : 'Days'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Target: {profile.dailyHours} hrs/day
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Syllabus Completion</span>
            <CheckCircle2 className="w-4 h-4 text-[#0F294A] dark:text-blue-400" />
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#0A0F1C] dark:text-white">
            {syllabusCompletionPercent}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {completedDaysCount}/{totalPlanDays || 0} plan days done
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Coding Practice</span>
            <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#0A0F1C] dark:text-white">
            {codingSuccessCount} Solved
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {practiceSubmissions.length} total attempts
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Avg Quiz Accuracy</span>
            <GraduationCap className="w-4 h-4 text-[#0F294A] dark:text-blue-400" />
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#0A0F1C] dark:text-white">
            {avgQuizAccuracy !== null ? `${avgQuizAccuracy}%` : '—'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {dueFlashcards.length} revision cards due
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="font-mono text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 mb-3">
          Quick Actions
        </h2>
        <div className="border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800">
          {[
            { label: 'Syllabus Outline', icon: Upload, route: 'syllabus' as AppRoute },
            { label: 'Study Roadmap', icon: Calendar, route: 'planner' as AppRoute },
            { label: 'Visuals, Audio & Video', icon: PlayCircle, route: 'studio' as AppRoute },
            { label: 'Coding Games', icon: Gamepad2, route: 'games' as AppRoute },
            { label: 'Coding Lab', icon: Code2, route: 'playground' as AppRoute },
            { label: 'Topic Quiz', icon: HelpCircle, route: 'quiz' as AppRoute },
            { label: 'Mock Tests', icon: FileText, route: 'exams' as AppRoute },
            { label: '9-Step AI Tutor', icon: MessageSquare, route: 'tutor' as AppRoute },
          ].map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => onNavigate(action.route)}
              className="p-4 bg-white dark:bg-[#0F172A] hover:bg-slate-50 dark:hover:bg-slate-900 text-left transition-colors cursor-pointer group"
            >
              <action.icon className="w-4 h-4 text-[#0F294A] dark:text-blue-400 mb-2.5" />
              <div className="text-xs font-semibold text-[#0A0F1C] dark:text-white group-hover:text-[#0F294A] dark:group-hover:text-blue-400">
                {action.label}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Today's Learning Targets + Recommended Activity + Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white">
              Today&apos;s Learning Targets
            </h2>
            {activePlan && (
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Full Roadmap →
              </button>
            )}
          </div>

          {nextDay ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
                <span>
                  DAY {String(nextDay.dayNumber).padStart(2, '0')} · {nextDay.unitTitle}
                </span>
                <span className="tabular-nums">{nextDay.estimatedMinutes} mins</span>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white">
                  {nextDay.topicTitle}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {nextDay.introObjective}
                </p>
              </div>
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {nextDay.checklist.map((item, idx) => {
                  const done = activePlan?.completedChecklistKeys?.includes(
                    `${nextDay.dayNumber}:${idx}`
                  );
                  return (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          done
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                      <span className={done ? 'line-through text-slate-400' : ''}>{item}</span>
                    </div>
                  );
                })}
              </div>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('tutor', { topicTitle: nextDay.topicTitle })}
                  className="px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  Learn with 9-Step AI Tutor
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('quiz', { topicTitle: nextDay.topicTitle })}
                  className="px-4 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Take Topic Quiz
                </button>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No active study plan yet. Provide a syllabus ({syllabi.length} saved) in Core Hub to generate your roadmap and mock test.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('hub')}
                className="px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
              >
                {syllabi.length > 0 ? 'Open Core Hub' : 'Provide First Syllabus'}
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#0F294A] dark:text-blue-400 mb-1.5">
              Recommended Next Activity
            </div>
            <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white mb-1.5">
              {recommendedAction.title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              {recommendedAction.desc}
            </p>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  recommendedAction.route,
                  recommendedAction.topicTitle
                    ? { topicTitle: recommendedAction.topicTitle }
                    : undefined
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
            >
              <span>{recommendedAction.cta}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white">
                Weak Topics &amp; Revision
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('viva', { vivaTab: 'revision' })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Revise ({dueFlashcards.length})
              </button>
            </div>
            {weakTopics.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {weakTopics.map((topic) => (
                  <div key={topic} className="py-2 flex items-center justify-between gap-2 text-sm">
                    <span className="text-slate-700 dark:text-slate-200 truncate">{topic}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('tutor', { topicTitle: topic })}
                      className="text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No weak topics flagged yet. Complete quizzes or mock exams to identify areas needing extra practice.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Real User Data Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
          <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white mb-1">
            Quiz Accuracy History
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Based on your completed topic quizzes
          </p>
          {quizTrendData.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={quizTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    stroke="#0F294A"
                    fill="#0F294A"
                    fillOpacity={0.14}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
              <span>No quiz attempts recorded yet.</span>
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="mt-2 text-[#0F294A] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                Attempt a Quiz →
              </button>
            </div>
          )}
        </div>

        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
          <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white mb-1">
            Topic-Wise Performance &amp; Study Completion
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {topicPerfData.length > 0
              ? 'Average accuracy per studied topic'
              : 'Planned minutes across your active study schedule'}
          </p>
          {topicPerfData.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicPerfData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#0F294A" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : dailyProgressData.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyProgressData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="plannedMinutes"
                    name="Minutes"
                    fill="#0F294A"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
              <span>Complete quizzes or generate a study plan to view performance charts.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
