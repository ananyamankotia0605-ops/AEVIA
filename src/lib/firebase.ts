import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  limit,
  orderBy,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  UserProfile,
  Syllabus,
  PyqReport,
  StudyPlan,
  TopicLesson,
  QuizAttempt,
  PracticeSubmission,
  BankQuestion,
  MockExam,
  VivaSession,
  Flashcard,
  UsageRecord,
  PlatformConfig,
} from '../types/aevia';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ananyamankotia06.05@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  languages: ['C', 'C++', 'Python', 'Java', 'JavaScript', 'SQL', 'HTML & CSS'],
  universities: [
    'AKTU (Dr. A.P.J. Abdul Kalam Technical University)',
    'Mumbai University',
    'VTU (Visvesvaraya Technological University)',
    'Anna University',
    'SPPU (Savitribai Phule Pune University)',
    'RGPV Bhopal',
    'GGSIPU Delhi',
    'MAKAUT West Bengal',
    'GTU (Gujarat Technological University)',
  ],
  freeLimits: {
    syllabusUploadsPerMonth: 25,
    aiExplanationsPerDay: 50,
    quizzesPerDay: 30,
    maxPlanDays: 60,
    pyqAnalyserEnabled: true,
    mockExamsEnabled: true,
    vivaEnabled: true,
  },
  premiumLimits: {
    syllabusUploadsPerMonth: 100,
    aiExplanationsPerDay: 250,
    quizzesPerDay: 150,
    maxPlanDays: 90,
    pyqAnalyserEnabled: true,
    mockExamsEnabled: true,
    vivaEnabled: true,
  },
  announcements: [
    {
      id: 'welcome-2026',
      title: 'Semester Exam Prep Ready',
      message: 'Upload your semester syllabus and past papers to generate a personalized study plan and mock tests.',
      active: true,
    },
  ],
  updatedBy: 'system',
};

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function getTodayPeriodKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// Auth wrappers
export async function loginWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function loginWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (cred.user && !cred.user.emailVerified) {
    await sendEmailVerification(cred.user);
  }
  return cred;
}

export async function resetUserPassword(email: string) {
  return sendPasswordResetEmail(auth, email);
}

export async function resendVerificationEmail(user: User) {
  return sendEmailVerification(user);
}

export async function logoutUser() {
  return signOut(auth);
}

// Profile & PII helpers
export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveInitialProfile(
  user: User,
  profileData: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt' | 'tier' | 'streak'>
): Promise<UserProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const payload = {
    uid,
    name: profileData.name.trim().slice(0, 120) || 'Student',
    university: (profileData.university || '').trim().slice(0, 180),
    college: (profileData.college || '').trim().slice(0, 180),
    degree: (profileData.degree || '').trim().slice(0, 120),
    branch: (profileData.branch || '').trim().slice(0, 120),
    semester: (profileData.semester || '').trim().slice(0, 60),
    targetLanguage: profileData.targetLanguage.slice(0, 40),
    explanationLang: profileData.explanationLang,
    dailyHours: Math.min(Math.max(Number(profileData.dailyHours) || 2, 0.5), 16),
    tier: 'free' as const,
    streak: 1,
    onboardingComplete: profileData.onboardingComplete,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid), payload);
    if (user.email) {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: user.email.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'name'
      | 'university'
      | 'college'
      | 'degree'
      | 'branch'
      | 'semester'
      | 'targetLanguage'
      | 'explanationLang'
      | 'dailyHours'
      | 'onboardingComplete'
      | 'activeSyllabusId'
      | 'activePlanId'
      | 'streak'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDemoTier(uid: string, tier: 'free' | 'premium'): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      tier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// Collection loaders (bounded with limit)
export async function listUserCollection<T>(
  uid: string,
  subcollection: string,
  maxItems = 40
): Promise<T[]> {
  const path = `users/${uid}/${subcollection}`;
  try {
    const q = query(collection(db, 'users', uid, subcollection), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSyllabusDoc(uid: string, syllabus: Omit<Syllabus, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<Syllabus> {
  const id = makeSafeId('syl');
  const path = `users/${uid}/syllabi/${id}`;
  const docPayload = {
    ownerId: uid,
    courseName: (syllabus.courseName || '').slice(0, 180),
    subjectName: syllabus.subjectName.slice(0, 180),
    subjectCode: (syllabus.subjectCode || '').slice(0, 60),
    programmingLanguages: syllabus.programmingLanguages.slice(0, 15),
    estimatedTotalHours: Number(syllabus.estimatedTotalHours) || 10,
    units: syllabus.units.slice(0, 40),
    ...(syllabus.examStructure ? { examStructure: syllabus.examStructure } : {}),
    ...(syllabus.processedDocuments ? { processedDocuments: syllabus.processedDocuments.slice(0, 20) } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'syllabi', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSyllabusUnits(uid: string, syllabusId: string, updates: Partial<Syllabus>): Promise<void> {
  const path = `users/${uid}/syllabi/${syllabusId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'syllabi', syllabusId), {
      ...(updates.courseName !== undefined ? { courseName: updates.courseName.slice(0, 180) } : {}),
      ...(updates.subjectName !== undefined ? { subjectName: updates.subjectName.slice(0, 180) } : {}),
      ...(updates.subjectCode !== undefined ? { subjectCode: updates.subjectCode.slice(0, 60) } : {}),
      ...(updates.programmingLanguages !== undefined ? { programmingLanguages: updates.programmingLanguages.slice(0, 15) } : {}),
      ...(updates.estimatedTotalHours !== undefined ? { estimatedTotalHours: updates.estimatedTotalHours } : {}),
      ...(updates.units !== undefined ? { units: updates.units.slice(0, 40) } : {}),
      ...(updates.examStructure !== undefined ? { examStructure: updates.examStructure } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePyqReportDoc(uid: string, report: Omit<PyqReport, 'id' | 'ownerId' | 'createdAt'>): Promise<PyqReport> {
  const id = makeSafeId('pyq');
  const path = `users/${uid}/pyqReports/${id}`;
  const docPayload = {
    ownerId: uid,
    subjectName: report.subjectName.slice(0, 180),
    language: report.language.slice(0, 40),
    papersAnalyzed: report.papersAnalyzed.slice(0, 25),
    repeatedQuestions: report.repeatedQuestions.slice(0, 100),
    topicFrequencies: report.topicFrequencies.slice(0, 100),
    questionFormats: report.questionFormats.slice(0, 20),
    unitDistribution: report.unitDistribution.slice(0, 30),
    codingProblemsCount: report.codingProblemsCount,
    outputQuestionsCount: report.outputQuestionsCount,
    debuggingQuestionsCount: report.debuggingQuestionsCount,
    practicalPatterns: report.practicalPatterns.slice(0, 30),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'pyqReports', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveStudyPlanDoc(uid: string, plan: Omit<StudyPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<StudyPlan> {
  const id = makeSafeId('plan');
  const path = `users/${uid}/studyPlans/${id}`;
  const docPayload = {
    ownerId: uid,
    syllabusId: plan.syllabusId.slice(0, 128),
    subjectName: plan.subjectName.slice(0, 180),
    language: plan.language.slice(0, 40),
    durationDays: plan.durationDays,
    dailyHours: plan.dailyHours,
    level: plan.level,
    examDate: (plan.examDate || '').slice(0, 40),
    preference: plan.preference,
    planSummary: (plan.planSummary || '').slice(0, 2000),
    days: plan.days.slice(0, 90),
    completedDayNumbers: plan.completedDayNumbers.slice(0, 90),
    completedChecklistKeys: (plan.completedChecklistKeys || []).slice(0, 450),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'studyPlans', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudyPlanProgress(
  uid: string,
  planId: string,
  completedDayNumbers: number[],
  completedChecklistKeys: string[]
): Promise<void> {
  const path = `users/${uid}/studyPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studyPlans', planId), {
      completedDayNumbers: completedDayNumbers.slice(0, 90),
      completedChecklistKeys: completedChecklistKeys.slice(0, 450),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleStudyPlanDoc(
  uid: string,
  planId: string,
  updates: Pick<StudyPlan, 'durationDays' | 'dailyHours' | 'level' | 'examDate' | 'preference' | 'planSummary' | 'days' | 'completedDayNumbers' | 'completedChecklistKeys'>
): Promise<void> {
  const path = `users/${uid}/studyPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studyPlans', planId), {
      durationDays: updates.durationDays,
      dailyHours: updates.dailyHours,
      level: updates.level,
      examDate: (updates.examDate || '').slice(0, 40),
      preference: updates.preference,
      planSummary: (updates.planSummary || '').slice(0, 2000),
      days: updates.days.slice(0, 90),
      completedDayNumbers: updates.completedDayNumbers.slice(0, 90),
      completedChecklistKeys: updates.completedChecklistKeys.slice(0, 450),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTopicLessonDoc(uid: string, lesson: Omit<TopicLesson, 'id' | 'ownerId' | 'createdAt'>): Promise<TopicLesson> {
  const id = makeSafeId('les');
  const path = `users/${uid}/lessons/${id}`;
  const docPayload = {
    ownerId: uid,
    topicTitle: lesson.topicTitle.slice(0, 200),
    language: lesson.language.slice(0, 40),
    level: lesson.level,
    explanationLang: lesson.explanationLang,
    content: lesson.content,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'lessons', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveQuizAttemptDoc(uid: string, attempt: Omit<QuizAttempt, 'id' | 'ownerId' | 'createdAt'>): Promise<QuizAttempt> {
  const id = makeSafeId('quiz');
  const path = `users/${uid}/quizAttempts/${id}`;
  const docPayload = {
    ownerId: uid,
    topicTitle: attempt.topicTitle.slice(0, 200),
    language: attempt.language.slice(0, 40),
    score: attempt.score,
    maxScore: attempt.maxScore,
    accuracyPercent: attempt.accuracyPercent,
    questionsCount: attempt.questionsCount,
    weakSubtopics: (attempt.weakSubtopics || []).slice(0, 30),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'quizAttempts', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePracticeSubmissionDoc(
  uid: string,
  sub: Omit<PracticeSubmission, 'id' | 'ownerId' | 'createdAt'>
): Promise<PracticeSubmission> {
  const id = makeSafeId('prac');
  const path = `users/${uid}/practiceSubmissions/${id}`;
  const docPayload = {
    ownerId: uid,
    activityType: sub.activityType.slice(0, 60),
    language: sub.language.slice(0, 40),
    title: sub.title.slice(0, 200),
    difficulty: sub.difficulty.slice(0, 40),
    isCorrect: sub.isCorrect,
    scoreOutOf10: sub.scoreOutOf10,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'practiceSubmissions', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveBankQuestionDoc(uid: string, q: Omit<BankQuestion, 'id' | 'ownerId' | 'createdAt'>): Promise<BankQuestion> {
  const id = makeSafeId('qb');
  const path = `users/${uid}/questionBank/${id}`;
  const docPayload = {
    ownerId: uid,
    university: (q.university || '').slice(0, 180),
    course: (q.course || '').slice(0, 120),
    semester: (q.semester || '').slice(0, 60),
    subject: q.subject.slice(0, 180),
    unit: (q.unit || '').slice(0, 180),
    topic: q.topic.slice(0, 180),
    difficulty: (q.difficulty || 'medium').slice(0, 40),
    marks: q.marks,
    category: q.category.slice(0, 60),
    sourceType: q.sourceType,
    prompt: q.prompt.slice(0, 4000),
    codeSnippet: (q.codeSnippet || '').slice(0, 4000),
    answer: (q.answer || '').slice(0, 6000),
    bookmarked: q.bookmarked,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'questionBank', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleQuestionBookmark(uid: string, questionId: string, bookmarked: boolean): Promise<void> {
  const path = `users/${uid}/questionBank/${questionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'questionBank', questionId), { bookmarked });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMockExamDoc(uid: string, exam: Omit<MockExam, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<MockExam> {
  const id = makeSafeId('exam');
  const path = `users/${uid}/mockExams/${id}`;
  const docPayload = {
    ownerId: uid,
    title: exam.title.slice(0, 200),
    subjectName: exam.subjectName.slice(0, 180),
    language: exam.language.slice(0, 40),
    totalMarks: exam.totalMarks,
    durationMinutes: exam.durationMinutes,
    patternLabel: (exam.patternLabel || 'Customizable Generic Format').slice(0, 120),
    sections: exam.sections.slice(0, 15),
    answerKey: exam.answerKey.slice(0, 100),
    status: 'ready' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'mockExams', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitMockExamResult(
  uid: string,
  examId: string,
  result: {
    scoreObtained: number;
    accuracyPercent: number;
    strongTopics: string[];
    weakTopics: string[];
    timeTakenSeconds: number;
  }
): Promise<void> {
  const path = `users/${uid}/mockExams/${examId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'mockExams', examId), {
      status: 'submitted',
      scoreObtained: result.scoreObtained,
      accuracyPercent: result.accuracyPercent,
      strongTopics: result.strongTopics.slice(0, 30),
      weakTopics: result.weakTopics.slice(0, 30),
      timeTakenSeconds: result.timeTakenSeconds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveVivaSessionDoc(uid: string, session: Omit<VivaSession, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<VivaSession> {
  const id = makeSafeId('viva');
  const path = `users/${uid}/vivaSessions/${id}`;
  const docPayload = {
    ownerId: uid,
    level: session.level,
    language: session.language.slice(0, 40),
    subjectName: session.subjectName.slice(0, 180),
    avgScore: session.avgScore,
    turnsCount: session.turnsCount,
    turns: session.turns.slice(0, 50),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'vivaSessions', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVivaSessionDoc(
  uid: string,
  sessionId: string,
  updates: Pick<VivaSession, 'avgScore' | 'turnsCount' | 'turns'>
): Promise<void> {
  const path = `users/${uid}/vivaSessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'vivaSessions', sessionId), {
      avgScore: updates.avgScore,
      turnsCount: updates.turnsCount,
      turns: updates.turns.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFlashcardDoc(uid: string, card: Omit<Flashcard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<Flashcard> {
  const id = makeSafeId('fc');
  const path = `users/${uid}/flashcards/${id}`;
  const docPayload = {
    ownerId: uid,
    topic: card.topic.slice(0, 180),
    language: card.language.slice(0, 40),
    front: card.front.slice(0, 1000),
    back: card.back.slice(0, 3000),
    syntaxNote: (card.syntaxNote || '').slice(0, 1500),
    mistakesCount: card.mistakesCount,
    intervalDays: card.intervalDays,
    nextReviewAt: card.nextReviewAt.slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'flashcards', id), docPayload);
    return { id, ...docPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFlashcardReview(
  uid: string,
  cardId: string,
  mistakesCount: number,
  intervalDays: number,
  nextReviewAt: string
): Promise<void> {
  const path = `users/${uid}/flashcards/${cardId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'flashcards', cardId), {
      mistakesCount,
      intervalDays,
      nextReviewAt: nextReviewAt.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFlashcardDoc(uid: string, cardId: string): Promise<void> {
  const path = `users/${uid}/flashcards/${cardId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'flashcards', cardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadOrInitUsageRecord(uid: string): Promise<UsageRecord> {
  const periodKey = getTodayPeriodKey();
  const path = `users/${uid}/usage/${periodKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'usage', periodKey));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UsageRecord, 'id'>) };
    }
    const init = {
      ownerId: uid,
      periodKey,
      syllabusUploads: 0,
      aiExplanations: 0,
      quizzesGenerated: 0,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'usage', periodKey), init);
    return { id: periodKey, ...init };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bumpUsageField(
  uid: string,
  field: 'syllabusUploads' | 'aiExplanations' | 'quizzesGenerated'
): Promise<void> {
  const periodKey = getTodayPeriodKey();
  const path = `users/${uid}/usage/${periodKey}`;
  try {
    const ref = doc(db, 'users', uid, 'usage', periodKey);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        periodKey,
        syllabusUploads: field === 'syllabusUploads' ? 1 : 0,
        aiExplanations: field === 'aiExplanations' ? 1 : 0,
        quizzesGenerated: field === 'quizzesGenerated' ? 1 : 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        [field]: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadPlatformConfig(): Promise<PlatformConfig> {
  const path = 'platformConfig/settings';
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'settings'));
    if (!snap.exists()) return DEFAULT_PLATFORM_CONFIG;
    return snap.data() as PlatformConfig;
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

export async function savePlatformConfig(config: Omit<PlatformConfig, 'updatedAt'>, adminUid: string): Promise<void> {
  const path = 'platformConfig/settings';
  try {
    await setDoc(doc(db, 'platformConfig', 'settings'), {
      ...config,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllUsersForAdmin(maxItems = 50): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetUserTier(targetUid: string, tier: 'free' | 'premium'): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      tier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
