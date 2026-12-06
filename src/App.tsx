import { useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  checkIsAdmin,
  DEFAULT_PLATFORM_CONFIG,
  listUserCollection,
  loadOrInitUsageRecord,
  loadPlatformConfig,
  loadUserProfile,
  saveInitialProfile,
  testFirestoreConnection,
  updateUserProfile,
} from './lib/firebase';
import type {
  BankQuestion,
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
  VivaSession,
} from './types/aevia';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { AppShell } from './components/AppShell';

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((existing) => existing.id === item.id);
  if (idx === -1) return [item, ...list];
  const copy = [...list];
  copy[idx] = item;
  return copy;
}

function WorkspaceErrorThrower({ message }: { message: string }): ReactNode {
  if (message) {
    throw new Error(message);
  }
  return null;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aevia_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [usage, setUsage] = useState<UsageRecord | null>(null);

  const [syllabi, setSyllabi] = useState<Syllabus[]>([]);
  const [pyqReports, setPyqReports] = useState<PyqReport[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [lessons, setLessons] = useState<TopicLesson[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [practiceSubmissions, setPracticeSubmissions] = useState<PracticeSubmission[]>([]);
  const [questionBank, setQuestionBank] = useState<BankQuestion[]>([]);
  const [mockExams, setMockExams] = useState<MockExam[]>([]);
  const [vivaSessions, setVivaSessions] = useState<VivaSession[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('aevia_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setProfile(null);
        setIsAdmin(false);
        setUsage(null);
        setSyllabi([]);
        setPyqReports([]);
        setStudyPlans([]);
        setLessons([]);
        setQuizAttempts([]);
        setPracticeSubmissions([]);
        setQuestionBank([]);
        setMockExams([]);
        setVivaSessions([]);
        setFlashcards([]);
        setWorkspaceError(null);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        return;
      }

      setLoadingWorkspace(true);
      setWorkspaceError(null);
      try {
        const [existingProfile, adminFlag, config] = await Promise.all([
          loadUserProfile(user.uid),
          checkIsAdmin(user),
          loadPlatformConfig(),
        ]);

        let activeProfile = existingProfile;
        if (!activeProfile) {
          activeProfile = await saveInitialProfile(user, {
            name: user.displayName || user.email?.split('@')[0] || 'Student',
            targetLanguage: config.languages[0] || 'C',
            explanationLang: 'english',
            dailyHours: 2,
            onboardingComplete: true,
          });
        } else if (!activeProfile.onboardingComplete) {
          await updateUserProfile(user.uid, { onboardingComplete: true });
          activeProfile = { ...activeProfile, onboardingComplete: true };
        }

        // Ensure freeLimits are never stuck with restrictive locked flags from older config docs
        const mergedConfig: PlatformConfig = {
          ...config,
          freeLimits: {
            ...config.freeLimits,
            maxPlanDays: Math.max(config.freeLimits?.maxPlanDays || 60, 60),
            pyqAnalyserEnabled: true,
            mockExamsEnabled: true,
            vivaEnabled: true,
          },
        };

        setIsAdmin(adminFlag);
        setPlatformConfig(mergedConfig);
        setProfile(activeProfile);

        const [
          loadedUsage,
          loadedSyllabi,
          loadedPyq,
          loadedPlans,
          loadedLessons,
          loadedQuizzes,
          loadedPractice,
          loadedBank,
          loadedExams,
          loadedViva,
          loadedCards,
        ] = await Promise.all([
          loadOrInitUsageRecord(user.uid),
          listUserCollection<Syllabus>(user.uid, 'syllabi', 25),
          listUserCollection<PyqReport>(user.uid, 'pyqReports', 20),
          listUserCollection<StudyPlan>(user.uid, 'studyPlans', 20),
          listUserCollection<TopicLesson>(user.uid, 'lessons', 40),
          listUserCollection<QuizAttempt>(user.uid, 'quizAttempts', 50),
          listUserCollection<PracticeSubmission>(user.uid, 'practiceSubmissions', 50),
          listUserCollection<BankQuestion>(user.uid, 'questionBank', 100),
          listUserCollection<MockExam>(user.uid, 'mockExams', 25),
          listUserCollection<VivaSession>(user.uid, 'vivaSessions', 25),
          listUserCollection<Flashcard>(user.uid, 'flashcards', 100),
        ]);

        setUsage(loadedUsage);
        setSyllabi(loadedSyllabi);
        setPyqReports(loadedPyq);
        setStudyPlans(loadedPlans);
        setLessons(loadedLessons);
        setQuizAttempts(loadedQuizzes);
        setPracticeSubmissions(loadedPractice);
        setQuestionBank(loadedBank);
        setMockExams(loadedExams);
        setVivaSessions(loadedViva);
        setFlashcards(loadedCards);
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'Failed to load workspace data.');
      } finally {
        setLoadingWorkspace(false);
      }
    });

    return () => unsub();
  }, []);

  let content = null;

  if (!authReady || loadingWorkspace) {
    content = (
      <div className="min-h-screen bg-white dark:bg-[#090D16] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-md bg-[#0F294A] text-white font-display font-bold text-lg flex items-center justify-center mx-auto">
            A
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Preparing your AEVIA workspace...
          </p>
        </div>
      </div>
    );
  } else if (workspaceError) {
    content = <WorkspaceErrorThrower message={workspaceError} />;
  } else if (!firebaseUser) {
    if (authMode) {
      content = (
        <AuthView
          initialMode={authMode}
          currentUser={null}
          onBack={() => setAuthMode(null)}
        />
      );
    } else {
      content = (
        <LandingPage
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenAuth={(mode) => setAuthMode(mode)}
        />
      );
    }
  } else if (!firebaseUser.emailVerified) {
    content = (
      <AuthView
        initialMode="login"
        currentUser={firebaseUser}
        onBack={() => setAuthMode(null)}
      />
    );
  } else if (!profile) {
    content = <WorkspaceErrorThrower message="Could not initialize student profile." />;
  } else {
    content = (
      <AppShell
        profile={profile}
        isAdmin={isAdmin}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        platformConfig={platformConfig}
        onPlatformConfigUpdated={setPlatformConfig}
        usage={usage}
        syllabi={syllabi}
        pyqReports={pyqReports}
        studyPlans={studyPlans}
        lessons={lessons}
        quizAttempts={quizAttempts}
        practiceSubmissions={practiceSubmissions}
        questionBank={questionBank}
        mockExams={mockExams}
        vivaSessions={vivaSessions}
        flashcards={flashcards}
        onProfileUpdated={setProfile}
        onSyllabusSaved={(syl) => {
          setSyllabi((prev) => upsertById(prev, syl));
          setProfile((prev) => (prev ? { ...prev, activeSyllabusId: syl.id } : prev));
        }}
        onPyqReportSaved={(rep) => setPyqReports((prev) => upsertById(prev, rep))}
        onStudyPlanSaved={(plan) => {
          setStudyPlans((prev) => upsertById(prev, plan));
          setProfile((prev) => (prev ? { ...prev, activePlanId: plan.id } : prev));
        }}
        onLessonSaved={(lesson) => setLessons((prev) => upsertById(prev, lesson))}
        onQuizAttemptSaved={(attempt) => setQuizAttempts((prev) => upsertById(prev, attempt))}
        onPracticeSubmissionSaved={(sub) => setPracticeSubmissions((prev) => upsertById(prev, sub))}
        onBankQuestionSaved={(q) => setQuestionBank((prev) => upsertById(prev, q))}
        onBankQuestionUpdated={(q) => setQuestionBank((prev) => upsertById(prev, q))}
        onMockExamSaved={(exam) => setMockExams((prev) => upsertById(prev, exam))}
        onVivaSaved={(session) => setVivaSessions((prev) => upsertById(prev, session))}
        onFlashcardSaved={(card) => setFlashcards((prev) => upsertById(prev, card))}
        onFlashcardUpdated={(card) => setFlashcards((prev) => upsertById(prev, card))}
        onFlashcardDeleted={(id) =>
          setFlashcards((prev) => prev.filter((item) => item.id !== id))
        }
      />
    );
  }

  return <ErrorBoundary>{content}</ErrorBoundary>;
}
