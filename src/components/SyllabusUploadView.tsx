import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  apiAnalyzeSyllabus,
  fileToUploadedPayload,
  type AnalyzeSyllabusResponse,
} from '../lib/aiApi';
import {
  bumpUsageField,
  makeSafeId,
  saveSyllabusDoc,
  updateSyllabusUnits,
  updateUserProfile,
} from '../lib/firebase';
import type {
  DifficultyLevel,
  PlatformConfig,
  Syllabus,
  SyllabusUnit,
  UsageRecord,
  UserProfile,
} from '../types/aevia';

interface SyllabusUploadViewProps {
  profile: UserProfile;
  syllabi: Syllabus[];
  activeSyllabus: Syllabus | null;
  usage: UsageRecord | null;
  platformConfig: PlatformConfig;
  onSyllabusSaved: (syllabus: Syllabus) => void;
  onSelectActiveSyllabus: (syllabusId: string) => void;
  onProceedToPlan: () => void;
}

interface PendingFileItem {
  id: string;
  file: File;
  category: string;
}

const DOC_CATEGORIES = [
  'Current semester syllabus',
  'Previous-year question papers',
  'University examination pattern',
  'Teacher-provided important questions',
  'Additional programming notes',
];

export const SyllabusUploadView: React.FC<SyllabusUploadViewProps> = ({
  profile,
  syllabi,
  activeSyllabus,
  usage,
  platformConfig,
  onSyllabusSaved,
  onSelectActiveSyllabus,
  onProceedToPlan,
}) => {
  const [pendingFiles, setPendingFiles] = useState<PendingFileItem[]>([]);
  const [rawNotes, setRawNotes] = useState('');
  const [subjectHint, setSubjectHint] = useState('');
  const [targetLangHint, setTargetLangHint] = useState(profile.targetLanguage || 'C');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [draftResult, setDraftResult] = useState<AnalyzeSyllabusResponse | null>(null);

  // Editable state when reviewing extracted syllabus or editing active syllabus
  const [editingId, setEditingId] = useState<string | null>(null);
  const [courseName, setCourseName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [estimatedTotalHours, setEstimatedTotalHours] = useState(20);
  const [units, setUnits] = useState<SyllabusUnit[]>([]);

  const limits =
    profile.tier === 'premium' ? platformConfig.premiumLimits : platformConfig.freeLimits;
  const uploadCount = usage?.syllabusUploads ?? 0;

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList) return;
    const accepted = Array.from(fileList).map((file) => ({
      id: makeSafeId('file'),
      file,
      category: DOC_CATEGORIES[0],
    }));
    setPendingFiles((prev) => [...prev, ...accepted]);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadCount >= limits.syllabusUploadsPerMonth) {
      setError(
        `Monthly syllabus upload limit reached (${uploadCount}/${limits.syllabusUploadsPerMonth} on ${profile.tier} plan). Upgrade in Plan & Limits to upload more.`
      );
      return;
    }
    if (pendingFiles.length === 0 && !rawNotes.trim()) {
      setError('Please upload at least one syllabus document (PDF, DOCX, TXT, PNG, JPG) or paste syllabus text.');
      return;
    }

    setError(null);
    setWarnings([]);
    setAnalyzing(true);
    try {
      const encodedFiles = await Promise.all(
        pendingFiles.map((item) => fileToUploadedPayload(item.file, item.category))
      );

      const res = await apiAnalyzeSyllabus({
        files: encodedFiles,
        rawNotes,
        university: profile.university,
        course: `${profile.degree || ''} ${profile.branch || ''}`.trim(),
        subject: subjectHint,
        targetLanguage: targetLangHint,
      });

      setWarnings(res.warnings || []);
      if (!res.isProgrammingSubject) {
        setWarnings((prev) => [
          ...prev,
          'Notice: AEVIA is exclusively for programming and coding subjects. Non-programming topics were filtered or flagged.',
        ]);
      }

      setDraftResult(res);
      setEditingId(null);
      setCourseName(res.courseName || `${profile.degree || 'B.Tech'} ${profile.branch || ''}`.trim());
      setSubjectName(res.subjectName || subjectHint || 'Programming Course');
      setSubjectCode(res.subjectCode || '');
      setLanguages(res.programmingLanguages.length > 0 ? res.programmingLanguages : [targetLangHint]);
      setEstimatedTotalHours(res.estimatedTotalHours || 24);
      setUnits(res.units || []);

      await bumpUsageField(profile.uid, 'syllabusUploads');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Syllabus analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const loadSyllabusIntoEditor = (syl: Syllabus) => {
    setDraftResult(null);
    setEditingId(syl.id);
    setCourseName(syl.courseName || '');
    setSubjectName(syl.subjectName);
    setSubjectCode(syl.subjectCode || '');
    setLanguages(syl.programmingLanguages || []);
    setEstimatedTotalHours(syl.estimatedTotalHours);
    setUnits(JSON.parse(JSON.stringify(syl.units)));
    setWarnings([]);
  };

  const handleSaveSyllabus = async (proceedToPlanAfter = false) => {
    if (!subjectName.trim()) {
      setError('Subject name is required.');
      return;
    }
    if (units.length === 0) {
      setError('Please include at least one unit.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let saved: Syllabus;
      if (editingId) {
        await updateSyllabusUnits(profile.uid, editingId, {
          courseName,
          subjectName,
          subjectCode,
          programmingLanguages: languages,
          estimatedTotalHours,
          units,
        });
        const existing = syllabi.find((s) => s.id === editingId)!;
        saved = {
          ...existing,
          courseName,
          subjectName,
          subjectCode,
          programmingLanguages: languages,
          estimatedTotalHours,
          units,
        };
      } else {
        saved = await saveSyllabusDoc(profile.uid, {
          courseName,
          subjectName,
          subjectCode,
          programmingLanguages: languages,
          estimatedTotalHours,
          units,
          examStructure: draftResult?.examStructure,
          processedDocuments: draftResult?.processedDocuments || pendingFiles.map((f) => f.file.name),
        });
      }

      await updateUserProfile(profile.uid, { activeSyllabusId: saved.id });
      onSyllabusSaved(saved);
      setDraftResult(null);
      setEditingId(saved.id);
      if (proceedToPlanAfter) {
        onProceedToPlan();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save syllabus.');
    } finally {
      setSaving(false);
    }
  };

  const totalTopicsCount = units.reduce((acc, u) => acc + u.topics.length, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Syllabus Upload &amp; AI Analysis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Upload your programming syllabus, past papers, or exam pattern. Edit extracted topics before generating your plan.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Monthly uploads: {uploadCount} / {limits.syllabusUploadsPerMonth} ({profile.tier} tier)
        </div>
      </div>

      {/* Saved Syllabi Switcher */}
      {syllabi.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-3">
            Your Saved Syllabi ({syllabi.length})
          </div>
          <div className="flex flex-wrap gap-2.5">
            {syllabi.map((syl) => {
              const isActive = activeSyllabus?.id === syl.id;
              return (
                <div
                  key={syl.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${
                    isActive
                      ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:border-blue-500 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectActiveSyllabus(syl.id)}
                    className="font-semibold cursor-pointer"
                  >
                    {syl.subjectName} ({syl.units.length} units)
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSyllabusIntoEditor(syl)}
                    className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleAnalyze}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subject Name Hint (optional)
            </label>
            <input
              type="text"
              value={subjectHint}
              onChange={(e) => setSubjectHint(e.target.value)}
              placeholder="e.g., Programming for Problem Solving / Data Structures"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Primary Language
            </label>
            <select
              value={targetLangHint}
              onChange={(e) => setTargetLangHint(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {platformConfig.languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-7 text-center hover:border-blue-600 dark:hover:border-blue-500 transition-colors cursor-pointer bg-slate-50/60 dark:bg-slate-950/40">
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
            onChange={(e) => handleFilesAdded(e.target.files)}
            className="hidden"
          />
          <Upload className="w-7 h-7 text-blue-700 dark:text-blue-400 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Click to upload syllabus, PYQs, or exam pattern documents
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports multiple PDF, DOCX, TXT, PNG, JPG/JPEG files (OCR enabled for scanned images)
          </div>
        </label>

        {pendingFiles.length > 0 && (
          <div className="space-y-2">
            {pendingFiles.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
              >
                <div className="flex items-center gap-2 text-xs font-medium truncate">
                  <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{item.file.name}</span>
                  <span className="text-slate-400 tabular-nums">
                    ({Math.max(1, Math.round(item.file.size / 1024))} KB)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={item.category}
                    onChange={(e) =>
                      setPendingFiles((prev) =>
                        prev.map((p) => (p.id === item.id ? { ...p, category: e.target.value } : p))
                      )
                    }
                    className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setPendingFiles((prev) => prev.filter((p) => p.id !== item.id))}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Remove file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Or Paste Syllabus Text / Teacher Notes Directly
          </label>
          <textarea
            rows={4}
            value={rawNotes}
            onChange={(e) => setRawNotes(e.target.value)}
            placeholder="Unit 1: Introduction to C, Variables, Loops... Unit 2: Arrays, Strings, Functions..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Extraction Warnings
            </div>
            {warnings.map((w, idx) => (
              <div key={idx}>· {w}</div>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={analyzing}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          {analyzing ? 'Extracting & Analyzing Documents...' : 'Analyze Syllabus with AI'}
        </button>
      </form>

      {/* Editable Syllabus Review & Summary */}
      {units.length > 0 && (
        <div className="space-y-6">
          {/* Analysis Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Extracted Syllabus Summary &amp; Editor
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify, edit, add, or remove units and topics before saving.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSyllabus(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Syllabus'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSyllabus(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  <span>Save &amp; Generate Study Plan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Units</div>
                <div className="font-display text-xl font-bold tabular-nums">{units.length}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Topics</div>
                <div className="font-display text-xl font-bold tabular-nums">{totalTopicsCount}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Est. Prep Time</div>
                <div className="font-display text-xl font-bold tabular-nums">{estimatedTotalHours} hrs</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Languages</div>
                <div className="font-display text-sm font-bold truncate mt-1">
                  {languages.join(', ') || targetLangHint}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Course Name
                </label>
                <input
                  type="text"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Subject Code
                </label>
                <input
                  type="text"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="e.g., BCS301"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {draftResult?.repeatedQuestions && draftResult.repeatedQuestions.length > 0 && (
              <div className="mb-6 p-4 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                <div className="text-xs font-semibold text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Repeated Questions Detected in Uploaded Papers
                </div>
                <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {draftResult.repeatedQuestions.map((rq, i) => (
                    <li key={i}>
                      · {rq.question} ({rq.appearances} appearances · {rq.unitHint})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Editable Units List */}
            <div className="space-y-4">
              {units.map((unit, uIdx) => (
                <div
                  key={unit.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                    <input
                      type="text"
                      value={unit.title}
                      onChange={(e) => {
                        const copy = [...units];
                        copy[uIdx] = { ...unit, title: e.target.value };
                        setUnits(copy);
                      }}
                      className="flex-1 px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <div className="flex items-center gap-2 text-xs">
                      <label className="flex items-center gap-1 text-slate-500">
                        Hrs:
                        <input
                          type="number"
                          min={1}
                          value={unit.estimatedHours}
                          onChange={(e) => {
                            const copy = [...units];
                            copy[uIdx] = { ...unit, estimatedHours: Number(e.target.value) || 1 };
                            setUnits(copy);
                          }}
                          className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setUnits(units.filter((_, i) => i !== uIdx))}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Remove Unit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 pl-2">
                    {unit.topics.map((topic, tIdx) => (
                      <div
                        key={topic.id}
                        className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      >
                        <input
                          type="text"
                          value={topic.title}
                          onChange={(e) => {
                            const copy = [...units];
                            const topicsCopy = [...unit.topics];
                            topicsCopy[tIdx] = { ...topic, title: e.target.value };
                            copy[uIdx] = { ...unit, topics: topicsCopy };
                            setUnits(copy);
                          }}
                          className="flex-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        <input
                          type="text"
                          value={topic.subtopics.join(', ')}
                          onChange={(e) => {
                            const copy = [...units];
                            const topicsCopy = [...unit.topics];
                            topicsCopy[tIdx] = {
                              ...topic,
                              subtopics: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            };
                            copy[uIdx] = { ...unit, topics: topicsCopy };
                            setUnits(copy);
                          }}
                          placeholder="Subtopics (comma separated)"
                          className="flex-1 px-2.5 py-1 text-xs text-slate-500 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        <select
                          value={topic.difficulty}
                          onChange={(e) => {
                            const copy = [...units];
                            const topicsCopy = [...unit.topics];
                            topicsCopy[tIdx] = {
                              ...topic,
                              difficulty: e.target.value as DifficultyLevel,
                            };
                            copy[uIdx] = { ...unit, topics: topicsCopy };
                            setUnits(copy);
                          }}
                          className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="beginner">Beginner</option>
                          <option value="intermediate">Intermediate</option>
                          <option value="advanced">Advanced</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...units];
                            copy[uIdx] = {
                              ...unit,
                              topics: unit.topics.filter((_, i) => i !== tIdx),
                            };
                            setUnits(copy);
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
                        const copy = [...units];
                        copy[uIdx] = {
                          ...unit,
                          topics: [
                            ...unit.topics,
                            {
                              id: makeSafeId('top'),
                              title: 'New Programming Topic',
                              subtopics: ['Core Syntax', 'Examples'],
                              difficulty: 'beginner',
                              dependencies: [],
                              keyConcepts: [],
                            },
                          ],
                        };
                        setUnits(copy);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Topic to Unit
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setUnits([
                    ...units,
                    {
                      id: makeSafeId('unit'),
                      title: `Unit ${units.length + 1}: New Unit`,
                      estimatedHours: 5,
                      weightageMarks: 14,
                      topics: [],
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Unit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
