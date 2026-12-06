import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Gamepad2,
  GitBranch,
  Headphones,
  Lightbulb,
  PlayCircle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  apiEvaluateWithDecision,
  apiGenerateAiAudio,
  apiGenerateVisualLesson,
} from '../lib/aiApi';
import type {
  DecisionEvaluationResult,
  Syllabus,
  UserProfile,
  VisualLessonBundle,
} from '../types/aevia';
import { InteractiveFlowchart } from './InteractiveFlowchart';
import { AnimatedConceptPlayer } from './AnimatedConceptPlayer';

interface VisualStudioViewProps {
  profile: UserProfile;
  activeSyllabus: Syllabus | null;
  initialTopic?: string;
  initialLanguage?: string;
  onBundleGenerated?: (bundle: VisualLessonBundle) => void;
  onPlayGameWithTopic?: (bundle: VisualLessonBundle) => void;
}

export const VisualStudioView: React.FC<VisualStudioViewProps> = ({
  profile,
  activeSyllabus,
  initialTopic,
  initialLanguage,
  onBundleGenerated,
  onPlayGameWithTopic,
}) => {
  const syllabusTopics = activeSyllabus
    ? activeSyllabus.units.flatMap((u) => u.topics.map((t) => ({ unit: u.title, topic: t })))
    : [];

  const [topicTitle, setTopicTitle] = useState(
    initialTopic || syllabusTopics[0]?.topic.title || 'For Loops & Iteration'
  );
  const [language, setLanguage] = useState(
    initialLanguage || activeSyllabus?.programmingLanguages[0] || profile.targetLanguage || 'Python'
  );
  const [bundle, setBundle] = useState<VisualLessonBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'easy' | 'flowchart' | 'audio' | 'video'>('easy');

  // AI Audio states
  const [voiceName, setVoiceName] = useState('Kore');
  const [soloAudioUrl, setSoloAudioUrl] = useState<string | null>(null);
  const [podcastAudioUrl, setPodcastAudioUrl] = useState<string | null>(null);
  const [loadingAudioMode, setLoadingAudioMode] = useState<null | 'solo' | 'podcast'>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Decisions API Quick Understanding Check state
  const [studentExplain, setStudentExplain] = useState('');
  const [checkingDecision, setCheckingDecision] = useState(false);
  const [decisionResult, setDecisionResult] = useState<DecisionEvaluationResult | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopic) {
      setTopicTitle(initialTopic);
    }
  }, [initialTopic]);

  useEffect(() => {
    return () => {
      if (soloAudioUrl) URL.revokeObjectURL(soloAudioUrl);
      if (podcastAudioUrl) URL.revokeObjectURL(podcastAudioUrl);
    };
  }, [soloAudioUrl, podcastAudioUrl]);

  const handleGenerateBundle = async (overrideTopic?: string) => {
    const target = (overrideTopic || topicTitle).trim();
    if (!target) {
      setBundleError('Please enter or select a programming topic first.');
      return;
    }

    setBundleError(null);
    setAudioError(null);
    setDecisionResult(null);
    setStudentExplain('');
    setLoadingBundle(true);
    if (soloAudioUrl) {
      URL.revokeObjectURL(soloAudioUrl);
      setSoloAudioUrl(null);
    }
    if (podcastAudioUrl) {
      URL.revokeObjectURL(podcastAudioUrl);
      setPodcastAudioUrl(null);
    }

    try {
      const matched = syllabusTopics.find(
        (s) => s.topic.title.toLowerCase() === target.toLowerCase()
      );
      const data = await apiGenerateVisualLesson({
        topicTitle: target,
        language,
        explanationLang: profile.explanationLang || 'english',
        subtopics: matched?.topic.subtopics || [],
      });
      setBundle(data);
      onBundleGenerated?.(data);
    } catch (err) {
      setBundleError(
        err instanceof Error ? err.message : 'Could not build visual learning pack.'
      );
    } finally {
      setLoadingBundle(false);
    }
  };

  const base64WavToObjectUrl = (base64: string, mimeType: string) => {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
    return URL.createObjectURL(blob);
  };

  const handleGenerateAudio = async (mode: 'solo' | 'podcast') => {
    if (!bundle) return;
    setAudioError(null);
    setLoadingAudioMode(mode);
    try {
      const resp = await apiGenerateAiAudio(
        mode === 'solo'
          ? {
              mode: 'solo',
              soloText: bundle.audioSoloScript,
              voiceName,
            }
          : {
              mode: 'podcast',
              dialogue: bundle.audioPodcastTurns,
            }
      );
      const url = base64WavToObjectUrl(resp.audioBase64, resp.mimeType);
      if (mode === 'solo') {
        if (soloAudioUrl) URL.revokeObjectURL(soloAudioUrl);
        setSoloAudioUrl(url);
      } else {
        if (podcastAudioUrl) URL.revokeObjectURL(podcastAudioUrl);
        setPodcastAudioUrl(url);
      }
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Could not generate AI audio.');
    } finally {
      setLoadingAudioMode(null);
    }
  };

  const handleCheckUnderstanding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle || !studentExplain.trim()) return;
    setDecisionError(null);
    setCheckingDecision(true);
    try {
      const res = await apiEvaluateWithDecision({
        topicTitle: bundle.topicTitle,
        language: bundle.language,
        conceptQuestion: bundle.quickCheckQuestion,
        studentExplanation: studentExplain.trim(),
      });
      setDecisionResult(res);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Could not evaluate answer.');
    } finally {
      setCheckingDecision(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Launcher Header */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Visuals, Flowcharts, AI Audio &amp; Animated Lessons
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0F1C] dark:text-white mt-1">
              Interactive Visual Learning Studio
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Learn any coding concept in easy language with key points, flowcharts, AI voice explainers, and animated whiteboard scenes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="md:col-span-6">
            <label className="block font-mono text-[11px] uppercase text-slate-500 mb-1">
              Programming Topic
            </label>
            <input
              type="text"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="e.g., Pointers, Loops, Recursion, Binary Search, SQL Joins..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-sm"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-mono text-[11px] uppercase text-slate-500 mb-1">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-sm"
            >
              {['C', 'C++', 'Java', 'Python', 'JavaScript', 'SQL', 'HTML & CSS'].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="button"
              disabled={loadingBundle}
              onClick={() => handleGenerateBundle()}
              className="w-full py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {loadingBundle ? 'Building Visual Pack...' : 'Create Fun Lesson'}
            </button>
          </div>
        </div>

        {/* Quick Topic Chips from Active Syllabus or Popular Picks */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-mono text-[11px] text-slate-400 mr-1">
            {syllabusTopics.length > 0 ? 'Syllabus Topics:' : 'Try Popular Topics:'}
          </span>
          {(syllabusTopics.length > 0
            ? syllabusTopics.slice(0, 6).map((s) => s.topic.title)
            : ['For Loops', 'Pointers & Memory', 'Recursion', 'Arrays & Indexing', 'SQL GROUP BY']
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTopicTitle(t);
                handleGenerateBundle(t);
              }}
              className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-[#0F294A] dark:hover:border-blue-500 rounded-sm cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>

        {bundleError && (
          <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{bundleError}</span>
          </div>
        )}
      </div>

      {/* Generated Interactive Studio Content */}
      {bundle ? (
        <div className="space-y-6">
          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
              {[
                { id: 'easy', label: '01. Easy Guide & Key Points', icon: Lightbulb },
                { id: 'flowchart', label: '02. Flowchart', icon: GitBranch },
                { id: 'audio', label: '03. AI Audio & Podcast', icon: Headphones },
                { id: 'video', label: '04. Animated Video', icon: PlayCircle },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as typeof activeTab)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap ${
                      activeTab === t.id
                        ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {onPlayGameWithTopic && (
              <button
                type="button"
                onClick={() => onPlayGameWithTopic(bundle)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                Play Game on {bundle.topicTitle}
              </button>
            )}
          </div>

          {/* 01. EASY LANGUAGE, KEY CONCEPTS & KEY POINTS */}
          {activeTab === 'easy' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
                  <div className="inline-block font-mono text-[11px] uppercase tracking-wider text-[#0F294A] dark:text-blue-400 font-semibold">
                    In Plain Simple Words · {bundle.language}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0A0F1C] dark:text-white">
                    {bundle.tldr}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {bundle.easyStory}
                  </p>

                  <div className="p-4 border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/20 space-y-1 text-xs">
                    <div className="font-semibold text-amber-900 dark:text-amber-300">
                      Common Beginner Trap &amp; Quick Fix
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Mistake:</strong> {bundle.commonTrap.mistake}
                    </p>
                    <p className="text-emerald-800 dark:text-emerald-300">
                      <strong>Fix:</strong> {bundle.commonTrap.quickFix}
                    </p>
                  </div>
                </div>

                {/* Key Points Card */}
                <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-3">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    5 Must-Know Key Points
                  </div>
                  <ul className="space-y-2.5">
                    {bundle.keyPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        <span className="font-mono font-bold text-[#0F294A] dark:text-blue-400 shrink-0 tabular-nums">
                          0{i + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Key Concepts Hairline Grid */}
              <div>
                <div className="font-mono text-xs uppercase tracking-wider font-semibold text-slate-500 mb-2.5">
                  Core Key Concepts
                </div>
                <div className="border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800">
                  {bundle.keyConcepts.map((kc, idx) => (
                    <div key={idx} className="p-5 bg-white dark:bg-[#0F172A] space-y-2">
                      <h3 className="font-display text-sm font-bold text-[#0A0F1C] dark:text-white">
                        {kc.term}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {kc.simpleMeaning}
                      </p>
                      <pre className="p-2 bg-[#0A0F1C] text-slate-100 text-[11px] font-mono overflow-x-auto">
                        {kc.miniExample}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>

              {/* Instant Calibrated Check (Gemini Decision 1) */}
              <form
                onSubmit={handleCheckUnderstanding}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#0F294A] dark:text-blue-400 font-semibold">
                      Quick Concept Check (Instant Scoring)
                    </div>
                    <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white mt-0.5">
                      {bundle.quickCheckQuestion}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={studentExplain}
                    onChange={(e) => setStudentExplain(e.target.value)}
                    placeholder="Explain it back in 1–2 simple sentences..."
                    className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-sm"
                  />
                  <button
                    type="submit"
                    disabled={checkingDecision || !studentExplain.trim()}
                    className="px-5 py-2.5 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {checkingDecision ? 'Scoring...' : 'Check My Understanding'}
                  </button>
                </div>

                {decisionError && (
                  <div className="text-xs text-red-600 dark:text-red-400">{decisionError}</div>
                )}

                {decisionResult && (
                  <div className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          decisionResult.isAccurate ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      />
                      <div>
                        <div className="font-semibold text-[#0A0F1C] dark:text-white">
                          {decisionResult.rubricLabel}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          Category: {decisionResult.category.replace(/_/g, ' ')} ({decisionResult.categoryConfidence}% confidence)
                        </div>
                      </div>
                    </div>

                    <div className="font-mono font-bold text-sm text-[#0F294A] dark:text-blue-400 shrink-0 tabular-nums">
                      Score {decisionResult.rubricScore} / {decisionResult.rubricMax} · {decisionResult.accuracyProbability}% match
                    </div>
                  </div>
                )}
              </form>
            </div>
          )}

          {/* 02. INTERACTIVE FLOWCHART */}
          {activeTab === 'flowchart' && (
            <InteractiveFlowchart
              title={bundle.flowchart.title}
              nodes={bundle.flowchart.nodes}
            />
          )}

          {/* 03. AI AUDIO & PODCAST */}
          {activeTab === 'audio' && (
            <div className="space-y-6">
              {audioError && (
                <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {audioError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Solo AI Tutor Voice */}
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[11px] uppercase text-[#0F294A] dark:text-blue-400 font-semibold">
                        AI Voice Lesson
                      </div>
                      <h3 className="font-display text-lg font-bold">Solo Concept Audio</h3>
                    </div>
                    <select
                      value={voiceName}
                      onChange={(e) => setVoiceName(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-sm"
                    >
                      {['Kore', 'Puck', 'Zephyr', 'Fenrir', 'Charon'].map((v) => (
                        <option key={v} value={v}>
                          Voice: {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed p-3.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    {bundle.audioSoloScript}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={loadingAudioMode !== null}
                      onClick={() => handleGenerateAudio('solo')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-50"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {loadingAudioMode === 'solo' ? 'Synthesizing Voice...' : 'Generate AI Voice Audio'}
                    </button>

                    {soloAudioUrl && (
                      <a
                        href={soloAudioUrl}
                        download={`${bundle.topicTitle.toLowerCase().replace(/\s+/g, '-')}-audio.wav`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download WAV
                      </a>
                    )}
                  </div>

                  {soloAudioUrl && <audio controls src={soloAudioUrl} className="w-full pt-2" />}
                </div>

                {/* 2-Speaker Podcast Explainer */}
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
                  <div>
                    <div className="font-mono text-[11px] uppercase text-[#0F294A] dark:text-blue-400 font-semibold">
                      Dual-Host Dialogue
                    </div>
                    <h3 className="font-display text-lg font-bold">
                      2-Speaker Study Podcast (Alex &amp; Sam)
                    </h3>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto p-3.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs">
                    {bundle.audioPodcastTurns.map((t, i) => (
                      <div key={i}>
                        <strong className="text-[#0F294A] dark:text-blue-400">{t.speaker}:</strong>{' '}
                        <span className="text-slate-700 dark:text-slate-300">{t.line}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={loadingAudioMode !== null}
                      onClick={() => handleGenerateAudio('podcast')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-50"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      {loadingAudioMode === 'podcast'
                        ? 'Recording 2-Host Podcast...'
                        : 'Generate 2-Host Podcast'}
                    </button>

                    {podcastAudioUrl && (
                      <a
                        href={podcastAudioUrl}
                        download={`${bundle.topicTitle.toLowerCase().replace(/\s+/g, '-')}-podcast.wav`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download WAV
                      </a>
                    )}
                  </div>

                  {podcastAudioUrl && <audio controls src={podcastAudioUrl} className="w-full pt-2" />}
                </div>
              </div>
            </div>
          )}

          {/* 04. ANIMATED EXPLAINER VIDEO */}
          {activeTab === 'video' && (
            <div className="space-y-4">
              {audioError && (
                <div className="p-3 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {audioError}
                </div>
              )}
              <AnimatedConceptPlayer
                topicTitle={bundle.topicTitle}
                language={bundle.language}
                scenes={bundle.animatedScenes}
                audioUrl={soloAudioUrl || podcastAudioUrl}
                generatingAudio={loadingAudioMode !== null}
                onGenerateAudio={() => handleGenerateAudio('solo')}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#0F294A] dark:text-blue-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white">
            Pick a Topic Above to Start Learning Visually
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            Every visual pack gives you plain-language key concepts, bullet key points, an interactive step-by-step flowchart, AI voice &amp; podcast audio, an animated concept video, and a matching mini-game.
          </p>
        </div>
      )}
    </div>
  );
};
