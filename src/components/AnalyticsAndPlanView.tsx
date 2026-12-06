import React, { useState } from 'react';
import { Check, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { updateDemoTier, updateUserProfile } from '../lib/firebase';
import type {
  ExplanationLang,
  Flashcard,
  MockExam,
  PlatformConfig,
  PracticeSubmission,
  QuizAttempt,
  StudyPlan,
  UsageRecord,
  UserProfile,
} from '../types/aevia';

export const AnalyticsView: React.FC<{
  profile: UserProfile;
  activePlan: StudyPlan | null;
  quizAttempts: QuizAttempt[];
  practiceSubmissions: PracticeSubmission[];
  mockExams: MockExam[];
  flashcards: Flashcard[];
}> = ({
  profile,
  activePlan,
  quizAttempts,
  practiceSubmissions,
  mockExams,
  flashcards,
}) => {
  const submittedMocks = mockExams.filter((m) => m.status === 'submitted');
  const avgQuiz =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((a, b) => a + b.accuracyPercent, 0) / quizAttempts.length)
      : 0;
  const planPct =
    activePlan && activePlan.days.length > 0
      ? Math.round((activePlan.completedDayNumbers.length / activePlan.days.length) * 100)
      : 0;
  const solvedCount = practiceSubmissions.filter((s) => s.isCorrect).length;

  const topicStatsMap = new Map<string, { sum: number; count: number }>();
  quizAttempts.forEach((qa) => {
    const prev = topicStatsMap.get(qa.topicTitle) || { sum: 0, count: 0 };
    topicStatsMap.set(qa.topicTitle, {
      sum: prev.sum + qa.accuracyPercent,
      count: prev.count + 1,
    });
  });
  const topicChartData = Array.from(topicStatsMap.entries()).map(([topic, val]) => ({
    topic: topic.length > 16 ? topic.slice(0, 16) + '…' : topic,
    accuracy: Math.round(val.sum / val.count),
  }));

  const mockChartData = submittedMocks.map((m) => ({
    exam: m.subjectName.slice(0, 15),
    accuracy: Math.round(m.accuracyPercent || 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Performance Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Real-time metrics computed strictly from your saved quizzes, practice submissions, study plan, and mock examinations.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Overall Study Completion</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{planPct}%</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Quiz Accuracy</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">
            {quizAttempts.length > 0 ? `${avgQuiz}%` : '—'}
          </div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Coding Problems Solved</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{solvedCount}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Learning Streak · Cards</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">
            {profile.streak}d · {flashcards.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display text-base font-bold mb-4">Topic-Wise Quiz Performance</h2>
          {topicChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-slate-500">
              Complete topic quizzes to generate real topic-wise performance charts.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display text-base font-bold mb-4">Mock Examination Scores</h2>
          {mockChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mockChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="exam" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#0284c7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-slate-500">
              Submit a timed mock exam to track examination accuracy over time.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SubscriptionView: React.FC<{
  profile: UserProfile;
  platformConfig: PlatformConfig;
  usage: UsageRecord | null;
  onTierUpdated: (tier: 'free' | 'premium') => void;
}> = ({ profile, platformConfig, usage, onTierUpdated }) => {
  const [updating, setUpdating] = useState(false);

  const handleToggleDemoTier = async (nextTier: 'free' | 'premium') => {
    setUpdating(true);
    try {
      await updateDemoTier(profile.uid, nextTier);
      onTierUpdated(nextTier);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Freemium Plan &amp; Quota Limits
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Current Tier: <strong className="uppercase">{profile.tier}</strong> · MVP Demo Subscription state (real billing activates only after connecting Razorpay or Stripe).
        </p>
      </div>

      <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
        <span>
          This MVP uses a demo subscription toggle so you can test both Free and Premium workflows. Real payments require server-side Razorpay or Stripe webhook configuration.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Syllabus Uploads (Period)</div>
          <div className="font-display text-xl font-bold tabular-nums mt-1">
            {usage?.syllabusUploads ?? 0} /{' '}
            {profile.tier === 'premium'
              ? platformConfig.premiumLimits.syllabusUploadsPerMonth
              : platformConfig.freeLimits.syllabusUploadsPerMonth}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">AI Explanations Today</div>
          <div className="font-display text-xl font-bold tabular-nums mt-1">
            {usage?.aiExplanations ?? 0} /{' '}
            {profile.tier === 'premium'
              ? platformConfig.premiumLimits.aiExplanationsPerDay
              : platformConfig.freeLimits.aiExplanationsPerDay}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Quizzes Generated Today</div>
          <div className="font-display text-xl font-bold tabular-nums mt-1">
            {usage?.quizzesGenerated ?? 0} /{' '}
            {profile.tier === 'premium'
              ? platformConfig.premiumLimits.quizzesPerDay
              : platformConfig.freeLimits.quizzesPerDay}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold">Free Basic Plan</h2>
            <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> {platformConfig.freeLimits.syllabusUploadsPerMonth} syllabus uploads/month</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> Up to {platformConfig.freeLimits.maxPlanDays}-day study plans</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> {platformConfig.freeLimits.aiExplanationsPerDay} AI explanations/day</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> {platformConfig.freeLimits.quizzesPerDay} quizzes/day &amp; coding lab</li>
            </ul>
          </div>
          <button
            type="button"
            disabled={updating || profile.tier === 'free'}
            onClick={() => handleToggleDemoTier('free')}
            className="w-full py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-50 cursor-pointer"
          >
            {profile.tier === 'free' ? 'Current Active Plan' : 'Switch to Free Tier'}
          </button>
        </div>

        <div className="p-6 rounded-xl border border-blue-700 dark:border-blue-500 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold">Premium Plan (MVP Demo)</h2>
            <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> {platformConfig.premiumLimits.syllabusUploadsPerMonth} syllabus uploads/month</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> 10, 30, 60 &amp; up to {platformConfig.premiumLimits.maxPlanDays}-day plans</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> {platformConfig.premiumLimits.aiExplanationsPerDay} AI explanations &amp; {platformConfig.premiumLimits.quizzesPerDay} quizzes/day</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-700" /> PYQ Analyser, Timed Mock Exams &amp; AI Viva Simulator</li>
            </ul>
          </div>
          <button
            type="button"
            disabled={updating || profile.tier === 'premium'}
            onClick={() => handleToggleDemoTier('premium')}
            className="w-full py-2.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            {profile.tier === 'premium' ? 'Demo Premium Active' : 'Activate Demo Premium'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ProfileSettingsView: React.FC<{
  profile: UserProfile;
  platformConfig: PlatformConfig;
  onProfileUpdated: (updated: UserProfile) => void;
}> = ({ profile, platformConfig, onProfileUpdated }) => {
  const [name, setName] = useState(profile.name);
  const [university, setUniversity] = useState(profile.university || '');
  const [college, setCollege] = useState(profile.college || '');
  const [degree, setDegree] = useState(profile.degree || '');
  const [branch, setBranch] = useState(profile.branch || '');
  const [semester, setSemester] = useState(profile.semester || '');
  const [targetLanguage, setTargetLanguage] = useState(profile.targetLanguage);
  const [explanationLang, setExplanationLang] = useState<ExplanationLang>(profile.explanationLang);
  const [dailyHours, setDailyHours] = useState(profile.dailyHours);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    try {
      await updateUserProfile(profile.uid, {
        name,
        university,
        college,
        degree,
        branch,
        semester,
        targetLanguage,
        explanationLang,
        dailyHours,
      });
      onProfileUpdated({
        ...profile,
        name,
        university,
        college,
        degree,
        branch,
        semester,
        targetLanguage,
        explanationLang,
        dailyHours,
      });
      setSavedOk(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div>
        <h1 className="font-display text-xl font-bold">Student Profile &amp; Preferences</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Update your academic details, language track, or English/Hinglish preference anytime.
        </p>
      </div>

      {savedOk && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          Profile preferences saved to cloud.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Student Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">University</label>
          <input
            type="text"
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">College</label>
          <input
            type="text"
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Degree</label>
          <input
            type="text"
            value={degree}
            onChange={(e) => setDegree(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Branch</label>
          <input
            type="text"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Semester</label>
          <input
            type="text"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Primary Language</label>
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {platformConfig.languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Explanation Language</label>
          <select
            value={explanationLang}
            onChange={(e) => setExplanationLang(e.target.value as ExplanationLang)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="english">English</option>
            <option value="hinglish">Hinglish</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Daily Study Hours: <span className="font-mono tabular-nums">{dailyHours} hrs</span>
          </label>
          <input
            type="range"
            min={0.5}
            max={12}
            step={0.5}
            value={dailyHours}
            onChange={(e) => setDailyHours(Number(e.target.value))}
            className="w-full accent-blue-700"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  );
};
