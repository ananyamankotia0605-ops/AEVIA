import React, { useState } from 'react';
import { AlertTriangle, BookmarkPlus, FileText, Info, Trash2, Upload } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiAnalyzePyq, fileToUploadedPayload } from '../lib/aiApi';
import { makeSafeId, saveBankQuestionDoc, savePyqReportDoc } from '../lib/firebase';
import type {
  BankQuestion,
  PlatformConfig,
  PyqReport,
  Syllabus,
  UserProfile,
} from '../types/aevia';

interface PyqAnalyserViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  pyqReports: PyqReport[];
  platformConfig: PlatformConfig;
  onReportCreated: (report: PyqReport) => void;
  onQuestionSavedToBank: (q: BankQuestion) => void;
  onGoUpgrade: () => void;
}

export const PyqAnalyserView: React.FC<PyqAnalyserViewProps> = ({
  profile,
  activeSyllabus,
  pyqReports,
  platformConfig,
  onReportCreated,
  onQuestionSavedToBank,
  onGoUpgrade,
}) => {
  const [files, setFiles] = useState<{ id: string; file: File }[]>([]);
  const [rawText, setRawText] = useState('');
  const [subject, setSubject] = useState(activeSyllabus?.subjectName || 'Programming');
  const [language, setLanguage] = useState(profile.targetLanguage || 'C');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [selectedReport, setSelectedReport] = useState<PyqReport | null>(pyqReports[0] || null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;
  const isLocked = !limits.pyqAnalyserEnabled;

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0 && !rawText.trim()) {
      setError('Upload at least one previous-year question paper or paste paper questions.');
      return;
    }
    setError(null);
    setWarnings([]);
    setLoading(true);
    try {
      const payloads = await Promise.all(
        files.map((f) => fileToUploadedPayload(f.file, 'Previous-year question paper'))
      );
      const res = await apiAnalyzePyq({ files: payloads, rawText, subject, language });
      setWarnings(res.warnings || []);

      const saved = await savePyqReportDoc(profile.uid, {
        subjectName: subject,
        language,
        papersAnalyzed: res.papersAnalyzed,
        repeatedQuestions: res.repeatedQuestions,
        topicFrequencies: res.topicFrequencies,
        questionFormats: res.questionFormats,
        unitDistribution: res.unitDistribution,
        codingProblemsCount: res.codingProblemsCount,
        outputQuestionsCount: res.outputQuestionsCount,
        debuggingQuestionsCount: res.debuggingQuestionsCount,
        practicalPatterns: res.practicalPatterns,
      });

      onReportCreated(saved);
      setSelectedReport(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze question papers.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRepeatedToBank = async (q: {
    question: string;
    appearances: number;
    marks: number;
    unitHint: string;
  }) => {
    try {
      const saved = await saveBankQuestionDoc(profile.uid, {
        university: profile.university || '',
        course: profile.degree || '',
        semester: profile.semester || '',
        subject,
        unit: q.unitHint,
        topic: q.unitHint || subject,
        difficulty: 'university',
        marks: Math.max(1, q.marks || 5),
        category: 'Long/Short Answer',
        sourceType: 'Uploaded previous-year paper',
        prompt: q.question,
        bookmarked: true,
      });
      onQuestionSavedToBank(saved);
      setSavedNotice('Added repeated question to your Question Bank.');
      setTimeout(() => setSavedNotice(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save question.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Previous-Year Question Paper Analyser
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Compare multiple university question papers to uncover repeated questions, topic frequency, and marks patterns.
        </p>
      </div>

      {/* Explicit Factual Disclaimer */}
      <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-700 dark:text-blue-400" />
        <span>
          <strong>Document Findings Only:</strong> Frequencies and patterns reported here summarize the documents you upload—they are not predictions of future university examination papers.
        </span>
      </div>

      {isLocked && (
        <div className="p-6 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="font-display font-semibold text-slate-900 dark:text-white">
              Premium Feature: Multi-Paper PYQ Analyser
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Enable the Premium demo tier in Plan &amp; Limits to unlock full previous-year paper comparison and reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoUpgrade}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 shrink-0 cursor-pointer"
          >
            View Plans &amp; Demo Upgrade
          </button>
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleAnalyze}
        className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 ${
          isLocked ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Programming Language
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
        </div>

        <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-blue-600 cursor-pointer">
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
            onChange={(e) => {
              if (!e.target.files) return;
              const added = Array.from(e.target.files).map((file) => ({
                id: makeSafeId('pyqf'),
                file,
              }));
              setFiles((prev) => [...prev, ...added]);
            }}
            className="hidden"
          />
          <Upload className="w-6 h-6 text-blue-700 dark:text-blue-400 mx-auto mb-2" />
          <div className="text-sm font-semibold">Upload 1 or more past question papers</div>
          <div className="text-xs text-slate-500 mt-1">PDF, DOCX, TXT, PNG, JPG</div>
        </label>

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              >
                <span className="flex items-center gap-2 truncate">
                  <FileText className="w-3.5 h-3.5 text-blue-700" />
                  {item.file.name}
                </span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((x) => x.id !== item.id))}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Or Paste Past Paper Questions (label years to compare)
          </label>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="2023 Paper: Q1. Explain pointers in C (7m) Q2. Write bubble sort...&#10;2024 Paper: Q1. Differentiate call by value and pointer reference (7m)..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            {warnings.join(' · ')}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Analysing Papers...' : 'Analyse Question Papers'}
        </button>
      </form>

      {/* Saved Reports Selector */}
      {pyqReports.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {pyqReports.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReport(rep)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                selectedReport?.id === rep.id
                  ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:border-blue-500 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              {rep.subjectName} · {rep.papersAnalyzed.length} paper(s)
            </button>
          ))}
        </div>
      )}

      {savedNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
          {savedNotice}
        </div>
      )}

      {/* Visual PYQ Report */}
      {selectedReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">Papers Analysed</div>
              <div className="font-display text-2xl font-bold tabular-nums">
                {selectedReport.papersAnalyzed.length}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">Coding Problems</div>
              <div className="font-display text-2xl font-bold tabular-nums">
                {selectedReport.codingProblemsCount}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">Output Questions</div>
              <div className="font-display text-2xl font-bold tabular-nums">
                {selectedReport.outputQuestionsCount}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">Debugging Qs</div>
              <div className="font-display text-2xl font-bold tabular-nums">
                {selectedReport.debuggingQuestionsCount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold mb-4">
                Topic Frequency in Uploaded Papers
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={selectedReport.topicFrequencies.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="appearances" name="Appearances" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold mb-4">
                Question Formats &amp; Practical Patterns
              </h2>
              <div className="space-y-3 mb-5">
                {selectedReport.questionFormats.map((fmt) => (
                  <div key={fmt.format} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{fmt.format}</span>
                      <span className="tabular-nums text-slate-500">
                        {fmt.count} ({fmt.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-700"
                        style={{ width: `${Math.min(100, fmt.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {selectedReport.practicalPatterns.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Practical Exam Observations
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {selectedReport.practicalPatterns.map((p, i) => (
                      <li key={i}>· {p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="font-display text-base font-semibold mb-4">
              Repeated &amp; Frequently Tested Questions
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedReport.repeatedQuestions.map((rq, idx) => (
                <div key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      Frequency in uploaded papers: <strong className="tabular-nums">{rq.appearances} appearances</strong> · {rq.marks} marks · {rq.unitHint}
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {rq.question}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveRepeatedToBank(rq)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save to Bank
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
