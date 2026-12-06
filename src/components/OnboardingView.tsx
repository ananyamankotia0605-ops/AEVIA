import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { saveInitialProfile } from '../lib/firebase';
import type { ExplanationLang, PlatformConfig, UserProfile } from '../types/aevia';

interface OnboardingViewProps {
  user: User;
  platformConfig: PlatformConfig;
  onComplete: (profile: UserProfile) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  user,
  platformConfig,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(user.displayName || '');
  const [university, setUniversity] = useState(platformConfig.universities[0] || '');
  const [college, setCollege] = useState('');
  const [degree, setDegree] = useState('B.Tech');
  const [branch, setBranch] = useState('Computer Science & Engineering');
  const [semester, setSemester] = useState('Semester 3');
  const [targetLanguage, setTargetLanguage] = useState(platformConfig.languages[0] || 'C');
  const [explanationLang, setExplanationLang] = useState<ExplanationLang>('english');
  const [dailyHours, setDailyHours] = useState(2);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = await saveInitialProfile(user, {
        name: name.trim() || 'Student',
        university,
        college,
        degree,
        branch,
        semester,
        targetLanguage,
        explanationLang,
        dailyHours,
        onboardingComplete: true,
      });
      onComplete(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save onboarding profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-xl w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="font-display font-bold text-lg text-slate-900 dark:text-white">AEVIA</span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Step {step} of 2 · Academic &amp; Learning Setup
            </p>
          </div>
          <div className="flex gap-1.5">
            <span className={`h-1.5 w-10 rounded-full ${step >= 1 ? 'bg-blue-700' : 'bg-slate-200 dark:bg-slate-800'}`} />
            <span className={`h-1.5 w-10 rounded-full ${step >= 2 ? 'bg-blue-700' : 'bg-slate-200 dark:bg-slate-800'}`} />
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleFinish} className="space-y-4">
          {step === 1 ? (
            <>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Tell us about your university course
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Student Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    University
                  </label>
                  <input
                    list="aevia-universities"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="Select or type your university"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <datalist id="aevia-universities">
                    {platformConfig.universities.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    College / Institute
                  </label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g., Institute of Engineering & Technology"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Degree / Course
                  </label>
                  <select
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc CS', 'M.Tech', 'Diploma CS', 'Self-Paced'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Branch / Department
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="e.g., CSE / IT / AI & ML"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Semester / Year
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {[
                      'Semester 1', 'Semester 2', 'Semester 3', 'Semester 4',
                      'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8', 'First Year', 'Final Year',
                    ].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (!name.trim()) {
                      setError('Please enter your name.');
                      return;
                    }
                    setError(null);
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Set your coding &amp; explanation preferences
              </h1>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Primary Programming Language of Interest
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {platformConfig.languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setTargetLanguage(lang)}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        targetLanguage === lang
                          ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:border-blue-500 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Preferred Explanation Language (switchable anytime)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExplanationLang('english')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      explanationLang === 'english'
                        ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-sm">English</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Clear, beginner-friendly English explanations
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExplanationLang('hinglish')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      explanationLang === 'hinglish'
                        ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-sm">Hinglish</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Conversational Hindi + English technical terms
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Available Daily Study Hours: <span className="font-mono font-semibold tabular-nums">{dailyHours} hrs/day</span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
                <div className="flex justify-between text-xs text-slate-400 tabular-nums mt-1">
                  <span>0.5 hr</span>
                  <span>4 hrs</span>
                  <span>8 hrs</span>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Saving Profile...' : 'Enter Workspace'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
