import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Code2,
  Compass,
  CreditCard,
  FileSearch,
  Gamepad2,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Mic,
  Moon,
  PlayCircle,
  RotateCcw,
  Shield,
  Sun,
  Terminal,
  User as UserIcon,
  X,
} from 'lucide-react';
import { logoutUser, updateUserProfile } from '../lib/firebase';
import type {
  AppRoute,
  BankQuestion,
  ExplanationLang,
  Flashcard,
  MockExam,
  PlatformConfig,
  PracticeSubmission,
  PyqReport,
  QuizAttempt,
  StudyPlan,
  Syllabus,
  TopicLesson,
  UsageRecord,
  UserProfile,
  VisualLessonBundle,
  VivaSession,
} from '../types/aevia';
import { CoreHubView } from './CoreHubView';
import { DashboardView } from './DashboardView';
import { VisualStudioView } from './VisualStudioView';
import { GameArenaView } from './GameArenaView';
import { PyqAnalyserView } from './PyqAnalyserView';
import { AiTutorView } from './AiTutorView';
import { LanguageHubView } from './LanguageHubView';
import { CodingPlaygroundView } from './CodingPlaygroundView';
import { PracticeCentreView } from './PracticeCentreView';
import { QuizAndBankView } from './QuizAndBankView';
import { VivaAndRevisionView } from './VivaAndRevisionView';
import {
  AnalyticsView,
  ProfileSettingsView,
  SubscriptionView,
} from './AnalyticsAndPlanView';
import { AdminDashboardView } from './AdminDashboardView';

export interface RouteContext {
  topicTitle?: string;
  code?: string;
  language?: string;
  prompt?: string;
  vivaTab?: 'viva' | 'revision';
}

interface AppShellProps {
  profile: UserProfile;
  isAdmin: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  platformConfig: PlatformConfig;
  onPlatformConfigUpdated: (next: PlatformConfig) => void;
  usage: UsageRecord | null;
  syllabi: Syllabus[];
  pyqReports: PyqReport[];
  studyPlans: StudyPlan[];
  lessons: TopicLesson[];
  quizAttempts: QuizAttempt[];
  practiceSubmissions: PracticeSubmission[];
  questionBank: BankQuestion[];
  mockExams: MockExam[];
  vivaSessions: VivaSession[];
  flashcards: Flashcard[];
  onProfileUpdated: (next: UserProfile) => void;
  onSyllabusSaved: (syllabus: Syllabus) => void;
  onPyqReportSaved: (report: PyqReport) => void;
  onStudyPlanSaved: (plan: StudyPlan) => void;
  onLessonSaved: (lesson: TopicLesson) => void;
  onQuizAttemptSaved: (attempt: QuizAttempt) => void;
  onPracticeSubmissionSaved: (sub: PracticeSubmission) => void;
  onBankQuestionSaved: (q: BankQuestion) => void;
  onBankQuestionUpdated: (q: BankQuestion) => void;
  onMockExamSaved: (exam: MockExam) => void;
  onVivaSaved: (session: VivaSession) => void;
  onFlashcardSaved: (card: Flashcard) => void;
  onFlashcardUpdated: (card: Flashcard) => void;
  onFlashcardDeleted: (id: string) => void;
}

interface DrawerToolItem {
  id: string;
  route: AppRoute;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  context?: RouteContext;
}

const DRAWER_GROUPS: { num: string; title: string; items: DrawerToolItem[] }[] = [
  {
    num: '01',
    title: 'Workspace',
    items: [
      {
        id: 'hub',
        route: 'hub',
        label: 'Core Hub',
        desc: 'Syllabus launcher, roadmap & mock tests',
        icon: Compass,
      },
      {
        id: 'overview',
        route: 'overview',
        label: 'Overview',
        desc: 'Daily targets & performance snapshot',
        icon: LayoutDashboard,
      },
      {
        id: 'studio',
        route: 'studio',
        label: 'Visuals, Audio & Video',
        desc: 'Easy language, flowcharts, AI audio & animations',
        icon: PlayCircle,
      },
      {
        id: 'games',
        route: 'games',
        label: 'Coding Games Arena',
        desc: 'Byte Runner arcade & Flowchart Sprint',
        icon: Gamepad2,
      },
    ],
  },
  {
    num: '02',
    title: 'Learn & Code',
    items: [
      {
        id: 'tutor',
        route: 'tutor',
        label: '9-Step AI Tutor',
        desc: 'Structured concept walkthrough & Q&A',
        icon: MessageSquare,
      },
      {
        id: 'languages',
        route: 'languages',
        label: '7-Language Tracks',
        desc: 'C, C++, Java, Python, JS, SQL, HTML/CSS',
        icon: BookOpen,
      },
      {
        id: 'playground',
        route: 'playground',
        label: 'Browser Coding Lab',
        desc: 'Run JS/SQL locally or trace compiled code',
        icon: Terminal,
      },
      {
        id: 'practice',
        route: 'practice',
        label: '7-Mode Practice Centre',
        desc: 'Output tracing, debugging & logic drills',
        icon: Code2,
      },
    ],
  },
  {
    num: '03',
    title: 'Assessments & Revision',
    items: [
      {
        id: 'quiz',
        route: 'quiz',
        label: 'Quizzes & Question Bank',
        desc: 'Topic quizzes & bookmarked questions',
        icon: HelpCircle,
      },
      {
        id: 'pyq',
        route: 'pyq',
        label: 'PYQ Paper Analyser',
        desc: 'Extract repeated topics from past papers',
        icon: FileSearch,
      },
      {
        id: 'viva',
        route: 'viva',
        label: 'AI Viva Simulator',
        desc: 'Interactive oral practical exam drills',
        icon: Mic,
        context: { vivaTab: 'viva' },
      },
      {
        id: 'flashcards',
        route: 'viva',
        label: 'Spaced-Repetition Flashcards',
        desc: 'Active recall deck for exam revision',
        icon: RotateCcw,
        context: { vivaTab: 'revision' },
      },
    ],
  },
  {
    num: '04',
    title: 'Account',
    items: [
      {
        id: 'analytics',
        route: 'analytics',
        label: 'Analytics',
        desc: 'Quiz, coding & exam accuracy trends',
        icon: BarChart3,
      },
      {
        id: 'subscription',
        route: 'subscription',
        label: 'Plan & Limits',
        desc: 'Usage counters & tier configuration',
        icon: CreditCard,
      },
      {
        id: 'profile',
        route: 'profile',
        label: 'Profile & Preferences',
        desc: 'Name, language, daily hours & settings',
        icon: UserIcon,
      },
    ],
  },
];

const ROUTE_LABELS: Record<AppRoute, string> = {
  hub: 'Core Hub',
  overview: 'Overview',
  studio: 'Visuals, Audio & Video',
  games: 'Coding Games Arena',
  dashboard: 'Overview',
  syllabus: 'Core Hub',
  planner: 'Core Hub',
  exams: 'Core Hub',
  pyq: 'PYQ Paper Analyser',
  tutor: '9-Step AI Tutor',
  languages: '7-Language Tracks',
  playground: 'Browser Coding Lab',
  practice: '7-Mode Practice Centre',
  quiz: 'Quizzes & Question Bank',
  viva: 'Viva & Flashcards',
  analytics: 'Analytics',
  subscription: 'Plan & Limits',
  profile: 'Profile & Preferences',
  admin: 'Admin Console',
};

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  isAdmin,
  isDark,
  onToggleTheme,
  platformConfig,
  onPlatformConfigUpdated,
  usage,
  syllabi,
  pyqReports,
  studyPlans,
  lessons,
  quizAttempts,
  practiceSubmissions,
  questionBank,
  mockExams,
  vivaSessions,
  flashcards,
  onProfileUpdated,
  onSyllabusSaved,
  onPyqReportSaved,
  onStudyPlanSaved,
  onLessonSaved,
  onQuizAttemptSaved,
  onPracticeSubmissionSaved,
  onBankQuestionSaved,
  onBankQuestionUpdated,
  onMockExamSaved,
  onVivaSaved,
  onFlashcardSaved,
  onFlashcardUpdated,
  onFlashcardDeleted,
}) => {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('hub');
  const [routeContext, setRouteContext] = useState<RouteContext>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>([]);
  const [togglingLang, setTogglingLang] = useState(false);
  const [latestVisualBundle, setLatestVisualBundle] = useState<VisualLessonBundle | null>(null);

  const activeSyllabus =
    syllabi.find((s) => s.id === profile.activeSyllabusId) || syllabi[0] || null;
  const activePlan =
    studyPlans.find((p) => p.id === profile.activePlanId) || studyPlans[0] || null;

  const activeAnnouncement = platformConfig.announcements.find(
    (a) => a.active && !dismissedAnnouncementIds.includes(a.id)
  );

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const navigate = (route: AppRoute, context?: RouteContext) => {
    setActiveRoute(route);
    setRouteContext(context || {});
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectActiveSyllabus = async (syllabusId: string) => {
    await updateUserProfile(profile.uid, { activeSyllabusId: syllabusId });
    onProfileUpdated({ ...profile, activeSyllabusId: syllabusId });
  };

  const handleToggleExplanationLang = async (nextLang: ExplanationLang) => {
    if (nextLang === profile.explanationLang || togglingLang) return;
    setTogglingLang(true);
    try {
      await updateUserProfile(profile.uid, { explanationLang: nextLang });
      onProfileUpdated({ ...profile, explanationLang: nextLang });
    } finally {
      setTogglingLang(false);
    }
  };

  const isHubRoute =
    activeRoute === 'hub' ||
    activeRoute === 'syllabus' ||
    activeRoute === 'planner' ||
    activeRoute === 'exams';

  const isOverviewRoute = activeRoute === 'overview' || activeRoute === 'dashboard';

  const coreHubInitialTab: 'roadmap' | 'mock' | 'outline' =
    activeRoute === 'exams'
      ? 'mock'
      : activeRoute === 'syllabus'
      ? 'outline'
      : 'roadmap';

  const activeToolLabel =
    activeRoute === 'viva' && routeContext.vivaTab === 'revision'
      ? 'Spaced-Repetition Flashcards'
      : ROUTE_LABELS[activeRoute] || 'Core Hub';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] text-[#0A0F1C] dark:text-slate-100 flex flex-col">
      {/* Swiss Architectural Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 print:hidden">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left Zone: Wordmark + Primary Tabs + Organized Tool Drawer Trigger */}
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => navigate('hub')}
              className="flex items-center gap-2.5 cursor-pointer shrink-0 group"
            >
              <span className="w-7 h-7 rounded-sm bg-[#0F294A] dark:bg-blue-600 text-white flex items-center justify-center font-display font-bold text-xs tracking-tight shrink-0">
                A
              </span>
              <span className="font-display font-bold text-base tracking-tight text-[#0A0F1C] dark:text-white">
                AEVIA
              </span>
            </button>

            <span className="hidden md:inline-block h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

            <nav className="hidden md:flex items-center gap-1" aria-label="Primary workspace navigation">
              <button
                type="button"
                onClick={() => navigate('hub')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isHubRoute
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                Core Hub
              </button>
              <button
                type="button"
                onClick={() => navigate('studio')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeRoute === 'studio'
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                Visuals &amp; Audio
              </button>
              <button
                type="button"
                onClick={() => navigate('games')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeRoute === 'games'
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                Coding Games
              </button>
              <button
                type="button"
                onClick={() => navigate('overview')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isOverviewRoute
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                Overview
              </button>
            </nav>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !isHubRoute && !isOverviewRoute
                  ? 'border-[#0F294A] text-[#0F294A] bg-slate-100 dark:border-blue-500 dark:text-blue-300 dark:bg-slate-900'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Study Tools</span>
            </button>

            {!isHubRoute && !isOverviewRoute && (
              <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#0A0F1C] dark:text-slate-200 truncate">
                  {activeToolLabel}
                </span>
              </span>
            )}
          </div>

          {/* Right Zone: Language Toggle + Theme + Profile + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="hidden sm:flex items-center p-0.5 rounded-sm bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Explanation language"
            >
              <button
                type="button"
                disabled={togglingLang}
                onClick={() => handleToggleExplanationLang('english')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  profile.explanationLang === 'english'
                    ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                English
              </button>
              <button
                type="button"
                disabled={togglingLang}
                onClick={() => handleToggleExplanationLang('hinglish')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  profile.explanationLang === 'hinglish'
                    ? 'bg-white dark:bg-slate-800 text-[#0F294A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Hinglish
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-sm border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('profile')}
              title={`${profile.name} — Profile & Preferences`}
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-sm border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
            >
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_student_default_1796548973733.jpg"
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-6 h-6 rounded-sm object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <span className="w-6 h-6 rounded-sm bg-[#0F294A] text-white flex items-center justify-center font-display font-bold text-[11px] shrink-0">
                  {profile.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden xl:inline text-xs font-medium text-[#0A0F1C] dark:text-slate-200 max-w-[110px] truncate">
                {profile.name}
              </span>
            </button>

            <button
              type="button"
              onClick={() => logoutUser()}
              aria-label="Log out"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-sm border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Organized Slide-Over Study Tools Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden" role="dialog" aria-modal="true" aria-label="Study Tools navigation">
          <div
            className="fixed inset-0 bg-[#0A0F1C]/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[88vw] bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 h-full flex flex-col">
            <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#0F294A] dark:text-blue-400" />
                <div>
                  <div className="font-display font-bold text-sm text-[#0A0F1C] dark:text-white leading-none">
                    Study Tools
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[180px]">
                    {activeSyllabus ? activeSyllabus.subjectName : 'AEVIA Workspace'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close Study Tools drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {DRAWER_GROUPS.map((group) => (
                <div key={group.num} className="space-y-1.5">
                  <div className="px-2 flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    <span>{group.num}.</span>
                    <span>{group.title}</span>
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.id === 'hub'
                          ? isHubRoute
                          : item.id === 'overview'
                          ? isOverviewRoute
                          : item.id === 'viva'
                          ? activeRoute === 'viva' && routeContext.vivaTab !== 'revision'
                          : item.id === 'flashcards'
                          ? activeRoute === 'viva' && routeContext.vivaTab === 'revision'
                          : activeRoute === item.route;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.route, item.context)}
                          className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-sm border text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                              : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60 text-[#0A0F1C] dark:text-slate-200'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isActive
                                ? 'text-white'
                                : 'text-[#0F294A] dark:text-blue-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold leading-tight">
                              {item.label}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 leading-snug ${
                                isActive
                                  ? 'text-slate-200 dark:text-blue-100'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {item.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {isAdmin && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="px-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    05. Administration
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-sm border text-left transition-colors cursor-pointer ${
                      activeRoute === 'admin'
                        ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60 text-[#0A0F1C] dark:text-slate-200'
                    }`}
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold">Admin Console</span>
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
              <span>
                {profile.tier === 'premium' ? 'Premium Demo' : 'Free Plan'} · {profile.targetLanguage}
              </span>
              <button
                type="button"
                onClick={() => handleToggleExplanationLang(profile.explanationLang === 'english' ? 'hinglish' : 'english')}
                className="font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer sm:hidden"
              >
                {profile.explanationLang === 'english' ? 'Switch to Hinglish' : 'Switch to English'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Subtle Platform Announcement Banner */}
      {activeAnnouncement && (
        <div className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5 print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs text-[#0A0F1C] dark:text-slate-200">
            <div className="min-w-0">
              <strong className="font-semibold">{activeAnnouncement.title}:</strong>{' '}
              <span>{activeAnnouncement.message}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setDismissedAnnouncementIds((prev) => [...prev, activeAnnouncement.id])
              }
              className="p-1 text-slate-500 hover:text-[#0A0F1C] dark:hover:text-white rounded-sm cursor-pointer shrink-0"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {isHubRoute && (
          <CoreHubView
            profile={profile}
            syllabi={syllabi}
            activeSyllabus={activeSyllabus}
            studyPlans={studyPlans}
            activePlan={activePlan}
            mockExams={mockExams}
            platformConfig={platformConfig}
            initialTab={coreHubInitialTab}
            onSelectActiveSyllabus={handleSelectActiveSyllabus}
            onSyllabusSaved={onSyllabusSaved}
            onPlanSaved={onStudyPlanSaved}
            onExamSaved={onMockExamSaved}
            onNavigate={navigate}
          />
        )}

        {isOverviewRoute && (
          <DashboardView
            profile={profile}
            syllabi={syllabi}
            activeSyllabus={activeSyllabus}
            activePlan={activePlan}
            quizAttempts={quizAttempts}
            practiceSubmissions={practiceSubmissions}
            mockExams={mockExams}
            flashcards={flashcards}
            onNavigate={navigate}
          />
        )}

        {activeRoute === 'studio' && (
          <VisualStudioView
            profile={profile}
            activeSyllabus={activeSyllabus}
            initialTopic={routeContext.topicTitle}
            initialLanguage={routeContext.language}
            onBundleGenerated={setLatestVisualBundle}
            onPlayGameWithTopic={(b) => {
              setLatestVisualBundle(b);
              navigate('games');
            }}
          />
        )}

        {activeRoute === 'games' && (
          <GameArenaView
            activeSyllabus={activeSyllabus}
            visualLesson={latestVisualBundle}
            onExitArena={() => navigate('hub')}
          />
        )}

        {activeRoute === 'pyq' && (
          <PyqAnalyserView
            profile={profile}
            activeSyllabus={activeSyllabus}
            pyqReports={pyqReports}
            platformConfig={platformConfig}
            onReportCreated={onPyqReportSaved}
            onQuestionSavedToBank={onBankQuestionSaved}
            onGoUpgrade={() => navigate('subscription')}
          />
        )}

        {activeRoute === 'tutor' && (
          <AiTutorView
            profile={profile}
            activeSyllabus={activeSyllabus}
            lessons={lessons}
            usage={usage}
            platformConfig={platformConfig}
            initialTopic={routeContext.topicTitle}
            onLessonSaved={onLessonSaved}
            onFlashcardSaved={onFlashcardSaved}
            onNavigate={navigate}
          />
        )}

        {activeRoute === 'languages' && (
          <LanguageHubView
            initialLanguage={routeContext.language || profile.targetLanguage}
            onNavigate={navigate}
          />
        )}

        {activeRoute === 'playground' && (
          <CodingPlaygroundView
            initialLanguage={routeContext.language || profile.targetLanguage}
            initialCode={routeContext.code}
            initialPrompt={routeContext.prompt}
          />
        )}

        {activeRoute === 'practice' && (
          <PracticeCentreView
            profile={profile}
            platformConfig={platformConfig}
            submissions={practiceSubmissions}
            onSubmissionSaved={onPracticeSubmissionSaved}
          />
        )}

        {activeRoute === 'quiz' && (
          <QuizAndBankView
            profile={profile}
            activeSyllabus={activeSyllabus}
            quizAttempts={quizAttempts}
            questionBank={questionBank}
            usage={usage}
            platformConfig={platformConfig}
            initialTopic={routeContext.topicTitle}
            onQuizAttemptSaved={onQuizAttemptSaved}
            onQuestionSaved={onBankQuestionSaved}
            onQuestionUpdated={onBankQuestionUpdated}
            onFlashcardSaved={onFlashcardSaved}
          />
        )}

        {activeRoute === 'viva' && (
          <VivaAndRevisionView
            profile={profile}
            activeSyllabus={activeSyllabus}
            vivaSessions={vivaSessions}
            flashcards={flashcards}
            platformConfig={platformConfig}
            initialLanguage={routeContext.language || profile.targetLanguage}
            initialTab={routeContext.vivaTab}
            onVivaSaved={onVivaSaved}
            onFlashcardSaved={onFlashcardSaved}
            onFlashcardUpdated={onFlashcardUpdated}
            onFlashcardDeleted={onFlashcardDeleted}
            onGoUpgrade={() => navigate('subscription')}
          />
        )}

        {activeRoute === 'analytics' && (
          <AnalyticsView
            profile={profile}
            activePlan={activePlan}
            quizAttempts={quizAttempts}
            practiceSubmissions={practiceSubmissions}
            mockExams={mockExams}
            flashcards={flashcards}
          />
        )}

        {activeRoute === 'subscription' && (
          <SubscriptionView
            profile={profile}
            platformConfig={platformConfig}
            usage={usage}
            onTierUpdated={(tier) => onProfileUpdated({ ...profile, tier })}
          />
        )}

        {activeRoute === 'profile' && (
          <ProfileSettingsView
            profile={profile}
            platformConfig={platformConfig}
            onProfileUpdated={onProfileUpdated}
          />
        )}

        {activeRoute === 'admin' && isAdmin && (
          <AdminDashboardView
            adminUid={profile.uid}
            platformConfig={platformConfig}
            onConfigUpdated={onPlatformConfigUpdated}
          />
        )}
      </main>
    </div>
  );
};
