import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Save, Shield, Trash2 } from 'lucide-react';
import {
  adminSetUserTier,
  listAllUsersForAdmin,
  makeSafeId,
  savePlatformConfig,
} from '../lib/firebase';
import type { PlatformConfig, UserProfile } from '../types/aevia';

interface AdminDashboardViewProps {
  adminUid: string;
  platformConfig: PlatformConfig;
  onConfigUpdated: (next: PlatformConfig) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  adminUid,
  platformConfig,
  onConfigUpdated,
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [config, setConfig] = useState<PlatformConfig>(platformConfig);
  const [newLang, setNewLang] = useState('');
  const [newUni, setNewUni] = useState('');
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnMsg, setNewAnnMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    listAllUsersForAdmin(50)
      .then((list) => {
        if (active) setUsers(list);
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConfig = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      await savePlatformConfig(
        {
          languages: config.languages,
          universities: config.universities,
          freeLimits: config.freeLimits,
          premiumLimits: config.premiumLimits,
          announcements: config.announcements,
          updatedBy: adminUid,
        },
        adminUid
      );
      onConfigUpdated(config);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const premiumCount = users.filter((u) => u.tier === 'premium').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">
            <Shield className="w-4 h-4" />
            Role-Protected Administrative Console
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AEVIA Platform Administration
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveConfig}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Config...' : 'Save Global Settings'}
        </button>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          Global platform configuration saved to Firestore.
        </div>
      )}

      {/* Usage Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Registered Students</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{users.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Premium Accounts</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">{premiumCount}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Supported Languages</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">
            {config.languages.length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Supported Universities</div>
          <div className="font-display text-2xl font-bold tabular-nums mt-1">
            {config.universities.length}
          </div>
        </div>
      </div>

      {/* Users Management Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="font-display text-base font-bold mb-4">Manage Users &amp; Tiers</h2>
        {loadingUsers ? (
          <div className="text-xs text-slate-500">Loading students...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">University &amp; Course</th>
                  <th className="py-2 pr-4">Language</th>
                  <th className="py-2 pr-4">Tier</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-2.5 pr-4 font-semibold">{u.name}</td>
                    <td className="py-2.5 pr-4 text-slate-500">
                      {u.university || '—'} · {u.degree || ''}
                    </td>
                    <td className="py-2.5 pr-4">{u.targetLanguage}</td>
                    <td className="py-2.5 pr-4 uppercase font-mono">{u.tier}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextTier = u.tier === 'free' ? 'premium' : 'free';
                          await adminSetUserTier(u.uid, nextTier);
                          setUsers((prev) =>
                            prev.map((x) => (x.uid === u.uid ? { ...x, tier: nextTier } : x))
                          );
                        }}
                        className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        Toggle {u.tier === 'free' ? 'Premium' : 'Free'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tier Limits & Feature Toggles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-display text-base font-bold">Free Plan Limits &amp; Feature Gates</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Syllabus Uploads/Mo
              <input
                type="number"
                value={config.freeLimits.syllabusUploadsPerMonth}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    freeLimits: { ...config.freeLimits, syllabusUploadsPerMonth: Number(e.target.value) || 1 },
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label>
              AI Explanations/Day
              <input
                type="number"
                value={config.freeLimits.aiExplanationsPerDay}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    freeLimits: { ...config.freeLimits, aiExplanationsPerDay: Number(e.target.value) || 5 },
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label>
              Quizzes/Day
              <input
                type="number"
                value={config.freeLimits.quizzesPerDay}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    freeLimits: { ...config.freeLimits, quizzesPerDay: Number(e.target.value) || 3 },
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label>
              Max Plan Days
              <input
                type="number"
                value={config.freeLimits.maxPlanDays}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    freeLimits: { ...config.freeLimits, maxPlanDays: Number(e.target.value) || 10 },
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-display text-base font-bold">Languages &amp; Universities</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newLang}
              onChange={(e) => setNewLang(e.target.value)}
              placeholder="Add programming language (e.g. Rust)"
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => {
                if (!newLang.trim()) return;
                setConfig({ ...config, languages: [...config.languages, newLang.trim()] });
                setNewLang('');
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {config.languages.map((l) => (
              <span
                key={l}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800"
              >
                {l}
                <button
                  type="button"
                  onClick={() =>
                    setConfig({ ...config, languages: config.languages.filter((x) => x !== l) })
                  }
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={newUni}
              onChange={(e) => setNewUni(e.target.value)}
              placeholder="Add supported university..."
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => {
                if (!newUni.trim()) return;
                setConfig({ ...config, universities: [...config.universities, newUni.trim()] });
                setNewUni('');
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Announcements */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Platform Announcements</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={newAnnTitle}
            onChange={(e) => setNewAnnTitle(e.target.value)}
            placeholder="Announcement title"
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="text"
            value={newAnnMsg}
            onChange={(e) => setNewAnnMsg(e.target.value)}
            placeholder="Announcement message"
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="button"
            onClick={() => {
              if (!newAnnTitle.trim() || !newAnnMsg.trim()) return;
              setConfig({
                ...config,
                announcements: [
                  ...config.announcements,
                  {
                    id: makeSafeId('ann'),
                    title: newAnnTitle.trim(),
                    message: newAnnMsg.trim(),
                    active: true,
                  },
                ],
              });
              setNewAnnTitle('');
              setNewAnnMsg('');
            }}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white cursor-pointer"
          >
            Publish Announcement
          </button>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {config.announcements.map((a) => (
            <div key={a.id} className="py-2 flex items-center justify-between gap-2">
              <div>
                <strong>{a.title}</strong> — {a.message}
              </div>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    announcements: config.announcements.filter((x) => x.id !== a.id),
                  })
                }
                className="text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
