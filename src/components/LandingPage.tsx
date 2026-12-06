import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react';
import { LANGUAGE_TRACKS } from '../data/languageCurricula';

interface LandingPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const FAQS = [
  {
    q: 'Do I have to fill out forms before getting my study plan and mock tests?',
    a: 'No. Sign in and drop a PDF/document or type your syllabus directly. AEVIA immediately generates your study plan, visual roadmap, and syllabus-aligned mock test without extra questionnaires.',
  },
  {
    q: 'Can I upload a PDF or just type my syllabus topics?',
    a: 'Both are completely optional—use PDF, DOCX, TXT, PNG/JPG uploads, type or paste raw syllabus text directly, or combine them.',
  },
  {
    q: 'Are the mock tests and roadmap strictly based on my syllabus?',
    a: 'Yes. Units, topic dependencies, daily targets, and mock examination questions are derived strictly from the syllabus you provide.',
  },
  {
    q: 'What programming languages and extra tools are included?',
    a: 'AEVIA supports C, C++, Python, Java, JavaScript, SQL, and HTML & CSS. Alongside the core syllabus hub, an organized tool drawer houses the 9-step English/Hinglish AI tutor, browser coding lab, PYQ analyser, AI viva simulator, and flashcards.',
  },
  {
    q: 'How does the browser coding playground execute code?',
    a: 'JavaScript runs in a browser Web Worker, SQL queries execute locally via an in-memory relational engine, HTML/CSS previews in a sandboxed frame, and C, C++, Python, and Java provide AI compiler simulation and line-by-line feedback.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isDark,
  onToggleTheme,
  onOpenAuth,
}) => {
  const [activePreviewTab, setActivePreviewTab] = useState<'input' | 'roadmap' | 'mock'>('input');
  const [selectedLangId, setSelectedLangId] = useState<string>('C');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'contact' | 'privacy' | 'terms' | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [diagramImgFailed, setDiagramImgFailed] = useState(false);

  const selectedTrack =
    LANGUAGE_TRACKS.find((l) => l.id === selectedLangId) || LANGUAGE_TRACKS[0];

  return (
    <div className="min-h-screen bg-white text-[#0A0F1C] dark:bg-[#090D16] dark:text-slate-100">
      {/* Strict 3-Zone Swiss Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-sm">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-lg font-bold tracking-tight text-[#0A0F1C] dark:text-white whitespace-nowrap shrink-0"
          >
            AEVIA
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#method"
              className="hover:text-[#0F294A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Method
            </a>
            <a
              href="#languages"
              className="hover:text-[#0F294A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Languages
            </a>
            <a
              href="#workspace"
              className="hover:text-[#0F294A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Study Tools
            </a>
            <a
              href="#faq"
              className="hover:text-[#0F294A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#0F294A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Architectural Hairline Grid Hero */}
      <section id="home" className="border-b border-slate-200 dark:border-slate-800 swiss-hairline-grid">
        <div className="max-w-[1360px] mx-auto border-x border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#090D16]/90">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-10">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-5">
                  Syllabus-driven study studio
                </p>
                <h1
                  className="font-display font-bold tracking-[-0.03em] text-[#0A0F1C] dark:text-white text-balance mb-6"
                  style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)', lineHeight: 1.08 }}
                >
                  From raw syllabus to roadmap and mock tests.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                  Upload an optional PDF or type your syllabus directly. AEVIA extracts your units, generates a realistic day-by-day study roadmap, and prepares syllabus-aligned mock tests without extra setup forms.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Start with Your Syllabus</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#method"
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-md border border-slate-300 dark:border-slate-700 text-[#0A0F1C] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    See How It Works
                  </a>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>PDF or typed syllabus</span>
                <span aria-hidden="true">·</span>
                <span>Day-by-day roadmap</span>
                <span aria-hidden="true">·</span>
                <span>Timed mock tests &amp; keys</span>
                <span aria-hidden="true">·</span>
                <span>7 programming languages</span>
              </div>
            </div>

            {/* Right Interactive Studio Preview */}
            <div className="lg:col-span-6 p-6 sm:p-10 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-6 border-t lg:border-t-0 border-slate-200 dark:border-slate-800">
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex-1 flex flex-col">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Core Hub Preview
                  </span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
                    {([
                      { id: 'input', label: '01. Syllabus' },
                      { id: 'roadmap', label: '02. Roadmap' },
                      { id: 'mock', label: '03. Mock Test' },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePreviewTab(tab.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activePreviewTab === tab.id
                            ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-[#0A0F1C] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  {activePreviewTab === 'input' && (
                    <div className="space-y-4">
                      {!heroImgFailed ? (
                        <div className="h-44 border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-slate-900">
                          <img
                            src="/src/assets/images/hero_aevia_workspace_1796548971466.jpg"
                            alt="Minimalist programming study workspace"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-44 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-xs text-slate-500">
                          AEVIA Editorial Study Desk
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                        <div className="p-3.5">
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            Option A · Upload File
                          </div>
                          <div className="text-sm font-semibold mt-1 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#0F294A] dark:text-blue-400 shrink-0" />
                            <span>CS301_Data_Structures.pdf</span>
                          </div>
                        </div>
                        <div className="p-3.5">
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            Option B · Typed Text
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                            Unit 1: Arrays, Linked Lists, Stacks. Unit 2: Trees, BST, Graph Traversals...
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'roadmap' && (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800">
                      {[
                        { day: 'Day 01', unit: 'Unit 01', topic: 'Asymptotic Notation & Array Memory', mins: '90m', status: 'Done' },
                        { day: 'Day 02', unit: 'Unit 01', topic: 'Singly & Doubly Linked Lists in C', mins: '110m', status: 'Next' },
                        { day: 'Day 03', unit: 'Unit 02', topic: 'Stacks, Postfix Evaluation & Queues', mins: '100m', status: 'Queued' },
                        { day: 'Day 04', unit: 'Unit 03', topic: 'Binary Search Trees & Traversals', mins: '120m', status: 'Queued' },
                      ].map((row) => (
                        <div
                          key={row.day}
                          className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono font-semibold text-[#0F294A] dark:text-blue-400 tabular-nums shrink-0">
                              {row.day}
                            </span>
                            <span className="text-slate-400 shrink-0">{row.unit}</span>
                            <span className="font-medium text-[#0A0F1C] dark:text-white truncate">
                              {row.topic}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 font-mono text-slate-500 tabular-nums">
                            <span>{row.mins}</span>
                            <span>{row.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreviewTab === 'mock' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                        <span>Data Structures · Generated from Syllabus</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0F294A] dark:text-blue-400">
                          70 Marks · 180 min
                        </span>
                      </div>
                      <div className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 space-y-2">
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Section B · Question 04 · 10 Marks
                        </div>
                        <p className="text-sm font-medium text-[#0A0F1C] dark:text-white leading-relaxed">
                          Write a C function to detect and remove a cycle in a singly linked list. Trace pointer movement step-by-step.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 border border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800 text-xs">
                        <div className="p-3 text-slate-600 dark:text-slate-300">
                          Timed interactive runner + AI grading
                        </div>
                        <div className="p-3 text-slate-600 dark:text-slate-300">
                          Printable paper &amp; separate answer key
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Zero forced forms before starting</span>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Try with your syllabus →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline-Grid Method Section */}
      <section id="method" className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto border-x border-slate-200 dark:border-slate-800">
          <div className="p-8 sm:p-12 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mb-2">
                01. Direct Workflow
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white">
                Give your syllabus. Receive a complete preparation system.
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
              Built around clarity and speed—no cluttered multi-screen onboarding before you can study.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
            {[
              {
                num: '01',
                title: 'Optional PDF or Typed Input',
                desc: 'Upload PDF, DOCX, TXT, or scanned syllabus images—or simply type/paste topic lines directly into the launcher.',
              },
              {
                num: '02',
                title: 'Structured Study Plan & Roadmap',
                desc: 'Every unit and dependency from your syllabus is sequenced into daily targets with completion checklists and 1-click rescheduling.',
              },
              {
                num: '03',
                title: 'Syllabus-Grounded Mock Tests',
                desc: 'Attempt timed exams, receive AI grading with partial credit and weak-topic diagnostics, or print clean PDF papers with answer keys.',
              },
            ].map((item) => (
              <div key={item.num} className="p-8 sm:p-10 flex flex-col justify-between gap-6">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#0F294A] dark:text-blue-400 mb-4 tabular-nums">
                    {item.num}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Language Tracks */}
      <section id="languages" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
        <div className="max-w-[1360px] mx-auto border-x border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090D16]">
          <div className="p-8 sm:p-12 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mb-2">
                02. Dedicated Language Tracks
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white">
                Isolated syntax, practice, and coding labs for 7 languages.
              </h2>
            </div>

            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-fit">
              {LANGUAGE_TRACKS.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setSelectedLangId(lang.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedLangId === lang.id
                      ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0A0F1C] dark:hover:text-white'
                  }`}
                >
                  {lang.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 p-8 sm:p-10 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6">
              <div>
                <div className="font-mono text-xs text-slate-500 dark:text-slate-400 mb-2">
                  {selectedTrack.executionLabel}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0A0F1C] dark:text-white mb-2">
                  {selectedTrack.name} Track
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
                  {selectedTrack.tagline}
                </p>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                  {selectedTrack.learningPath.map((unit, idx) => (
                    <div
                      key={unit}
                      className="py-2.5 flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200"
                    >
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>{unit}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Practise {selectedTrack.name} in Workspace</span>
              </button>
            </div>

            <div className="lg:col-span-7 p-8 sm:p-10 bg-[#0A0F1C] text-slate-100 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-3">
                <span className="inline-flex items-center gap-2 font-mono">
                  <Terminal className="w-4 h-4 text-blue-400" />
                  {selectedTrack.name} Reference Snippet
                </span>
                <span>{selectedTrack.syntaxSummary.split(',')[0]}</span>
              </div>
              <pre className="font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto text-slate-100">
                {selectedTrack.sampleCode}
              </pre>
              <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-3 text-xs text-slate-400">
                <span>Browser sandbox &amp; AI compiler trace</span>
                <span>·</span>
                <span>Error explanations</span>
                <span>·</span>
                <span>Exam viva questions</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Organized Study Tools Showcase */}
      <section id="workspace" className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto border-x border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-12 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-8">
              <div>
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mb-2">
                  03. Organized Tool Drawer
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white mb-3">
                  Focused core workspace. Full suite one drawer away.
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Keep your desk uncluttered on your roadmap and mock tests, and open the Study Tools drawer whenever you need deep concept explanations, debugging labs, or viva practice.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  <div className="p-5">
                    <h3 className="font-display text-sm font-bold mb-1">9-Step AI Teacher</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      English &amp; Hinglish explanations with analogies, line-by-line code walkthroughs, and follow-up Q&amp;A.
                    </p>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-sm font-bold mb-1">Browser Coding Lab</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      JS Web Worker, in-memory SQL engine, HTML/CSS live frame, and AI trace simulation.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  <div className="p-5">
                    <h3 className="font-display text-sm font-bold mb-1">7-Mode Practice Centre</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Predict output, spot bugs, complete snippets, and build logic step-by-step.
                    </p>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-sm font-bold mb-1">PYQ, Viva &amp; Flashcards</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Analyze past papers, practice conversational oral vivas, and drill spaced-repetition cards.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-8 sm:p-12 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col justify-between gap-6 border-t lg:border-t-0 border-slate-200 dark:border-slate-800">
              {!diagramImgFailed ? (
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <img
                    src="/src/assets/images/diagram_coding_logic_1796548972097.jpg"
                    alt="Structured programming logic diagram"
                    referrerPolicy="no-referrer"
                    onError={() => setDiagramImgFailed(true)}
                    className="w-full h-64 sm:h-72 object-cover"
                  />
                </div>
              ) : (
                <div className="h-64 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-xs text-slate-500">
                  Logic → Algorithm → Flowchart → Code
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-[#0A0F1C] dark:text-white">
                    Ready out of the box:
                  </strong>{' '}
                  All study tools, roadmaps, and mock exams work immediately upon sign-in.
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Launch AEVIA
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto border-x border-slate-200 dark:border-slate-800 p-8 sm:p-12">
          <div className="max-w-3xl mx-auto">
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mb-2">
              04. Questions &amp; Clarity
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0F1C] dark:text-white mb-8">
              Frequently Asked Questions
            </h2>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={faq.q} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between text-left gap-4 cursor-pointer"
                    >
                      <span className="font-display text-sm sm:text-base font-semibold text-[#0A0F1C] dark:text-white">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Swiss Footer */}
      <footer className="py-8">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#0A0F1C] dark:text-white">AEVIA</span>
            <span>·</span>
            <span>© {new Date().getFullYear()} AEVIA Programming Studio</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setLegalModal('contact')}
              className="hover:text-[#0A0F1C] dark:hover:text-white cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[#0A0F1C] dark:hover:text-white cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[#0A0F1C] dark:hover:text-white cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark mode"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Legal / Contact Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-bold capitalize">
                {legalModal === 'contact' ? 'Contact AEVIA' : legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
              </h3>
              <ShieldCheck className="w-5 h-5 text-[#0F294A] dark:text-blue-400" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
              {legalModal === 'contact' &&
                'For academic feedback, university pattern support, or inquiries, reach the AEVIA team at support@aevia-edu.example.'}
              {legalModal === 'privacy' &&
                'Your uploaded syllabi, typed outlines, study plans, and mock exam attempts are stored privately under your authenticated account and never shared with other students.'}
              {legalModal === 'terms' &&
                'AEVIA provides AI-assisted programming instruction and exam preparation based strictly on your provided syllabus documents. Official university regulations always take precedence.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full py-2 text-sm font-semibold rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
