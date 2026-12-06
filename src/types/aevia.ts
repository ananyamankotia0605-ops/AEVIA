export type ExplanationLang = 'english' | 'hinglish';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type LessonDepth = 'beginner' | 'university' | 'advanced';
export type PlanPreference = 'balanced' | 'theory' | 'practice';
export type UserTier = 'free' | 'premium';

export type AppRoute =
  | 'hub'
  | 'overview'
  | 'studio'
  | 'games'
  | 'dashboard'
  | 'syllabus'
  | 'pyq'
  | 'planner'
  | 'tutor'
  | 'languages'
  | 'playground'
  | 'practice'
  | 'quiz'
  | 'exams'
  | 'viva'
  | 'analytics'
  | 'subscription'
  | 'profile'
  | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  university?: string;
  college?: string;
  degree?: string;
  branch?: string;
  semester?: string;
  targetLanguage: string;
  explanationLang: ExplanationLang;
  dailyHours: number;
  tier: UserTier;
  streak: number;
  onboardingComplete: boolean;
  activeSyllabusId?: string;
  activePlanId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SyllabusTopic {
  id: string;
  title: string;
  subtopics: string[];
  difficulty: DifficultyLevel;
  dependencies: string[];
  keyConcepts: string[];
}

export interface SyllabusUnit {
  id: string;
  title: string;
  estimatedHours: number;
  weightageMarks: number;
  topics: SyllabusTopic[];
}

export interface ExamStructure {
  totalMarks: number;
  durationMinutes: number;
  isUploadedPattern: boolean;
  sections: { name: string; description: string; marks: number }[];
  assessmentNotes: string;
}

export interface Syllabus {
  id: string;
  ownerId: string;
  courseName?: string;
  subjectName: string;
  subjectCode?: string;
  programmingLanguages: string[];
  estimatedTotalHours: number;
  units: SyllabusUnit[];
  examStructure?: ExamStructure;
  processedDocuments?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PyqReport {
  id: string;
  ownerId: string;
  subjectName: string;
  language: string;
  papersAnalyzed: { fileName: string; label: string; totalMarks: number; questionCount: number }[];
  repeatedQuestions: { question: string; appearances: number; marks: number; unitHint: string }[];
  topicFrequencies: { topic: string; appearances: number; avgMarks: number }[];
  questionFormats: { format: string; count: number; percentage: number }[];
  unitDistribution: { unit: string; count: number; totalMarks: number }[];
  codingProblemsCount: number;
  outputQuestionsCount: number;
  debuggingQuestionsCount: number;
  practicalPatterns: string[];
  createdAt?: unknown;
}

export interface StudyPlanDay {
  dayNumber: number;
  topicId: string;
  topicTitle: string;
  unitTitle: string;
  isWeeklyAssessment: boolean;
  estimatedMinutes: number;
  introObjective: string;
  keyConcepts: string[];
  codingExercisePrompt: string;
  quizTopicHint: string;
  revisionNote: string;
  checklist: string[];
}

export interface StudyPlan {
  id: string;
  ownerId: string;
  syllabusId: string;
  subjectName: string;
  language: string;
  durationDays: number;
  dailyHours: number;
  level: DifficultyLevel;
  examDate?: string;
  preference: PlanPreference;
  planSummary: string;
  days: StudyPlanDay[];
  completedDayNumbers: number[];
  completedChecklistKeys: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LessonContent {
  step1Meaning: string;
  step2WhyNeeded: string;
  step3RealWorldAnalogy: string;
  step4ProgrammingLogic: string;
  step5CodeExample: string;
  step6LineByLine: { line: string; explanation: string }[];
  step7ExpectedOutput: string;
  step8MiniPractice: { question: string; hint: string; solution: string };
  step9ComprehensionCheck: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  importantDefinitions: { term: string; definition: string }[];
  flowchartSteps: string[];
  syntaxReference: string;
  commonMistakes: string[];
  quickRevisionSummary: string[];
}

export interface TopicLesson {
  id: string;
  ownerId: string;
  topicTitle: string;
  language: string;
  level: LessonDepth;
  explanationLang: ExplanationLang;
  content: LessonContent;
  createdAt?: unknown;
}

export interface QuizQuestion {
  id: string;
  format: string;
  prompt: string;
  codeSnippet: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  marks: number;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  topicTitle: string;
  language: string;
  score: number;
  maxScore: number;
  accuracyPercent: number;
  questionsCount: number;
  weakSubtopics: string[];
  createdAt?: unknown;
}

export interface PracticeSubmission {
  id: string;
  ownerId: string;
  activityType: string;
  language: string;
  title: string;
  difficulty: string;
  isCorrect: boolean;
  scoreOutOf10: number;
  createdAt?: unknown;
}

export type QuestionSourceType =
  | 'Uploaded previous-year paper'
  | 'Uploaded study material'
  | 'AI-generated practice question'
  | 'AI-estimated important question';

export interface BankQuestion {
  id: string;
  ownerId: string;
  university?: string;
  course?: string;
  semester?: string;
  subject: string;
  unit?: string;
  topic: string;
  difficulty?: string;
  marks: number;
  category: string;
  sourceType: QuestionSourceType;
  prompt: string;
  codeSnippet?: string;
  answer?: string;
  bookmarked: boolean;
  createdAt?: unknown;
}

export interface ExamQuestionItem {
  id: string;
  numberLabel: string;
  type: string;
  topic: string;
  marks: number;
  prompt: string;
  codeSnippet: string;
  options: string[];
  sourceTag: string;
}

export interface ExamSectionItem {
  sectionTitle: string;
  sectionNote: string;
  questions: ExamQuestionItem[];
}

export interface ExamAnswerKeyItem {
  questionId: string;
  numberLabel: string;
  correctAnswer: string;
  detailedSolution: string;
  codeSolution: string;
  expectedOutput: string;
  markingScheme: string;
}

export interface MockExam {
  id: string;
  ownerId: string;
  title: string;
  subjectName: string;
  language: string;
  totalMarks: number;
  durationMinutes: number;
  patternLabel: string;
  sections: ExamSectionItem[];
  answerKey: ExamAnswerKeyItem[];
  status: 'ready' | 'submitted';
  scoreObtained?: number;
  accuracyPercent?: number;
  strongTopics?: string[];
  weakTopics?: string[];
  timeTakenSeconds?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VivaTurn {
  question: string;
  answer: string;
  scoreOutOf10: number;
  feedback: string;
  suggestedAnswer: string;
  missingConcepts: string[];
}

export interface VivaSession {
  id: string;
  ownerId: string;
  level: 'beginner' | 'university' | 'practical' | 'advanced';
  language: string;
  subjectName: string;
  avgScore: number;
  turnsCount: number;
  turns: VivaTurn[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Flashcard {
  id: string;
  ownerId: string;
  topic: string;
  language: string;
  front: string;
  back: string;
  syntaxNote?: string;
  mistakesCount: number;
  intervalDays: number;
  nextReviewAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsageRecord {
  id: string;
  ownerId: string;
  periodKey: string;
  syllabusUploads: number;
  aiExplanations: number;
  quizzesGenerated: number;
  updatedAt?: unknown;
}

export interface TierLimits {
  syllabusUploadsPerMonth: number;
  aiExplanationsPerDay: number;
  quizzesPerDay: number;
  maxPlanDays: number;
  pyqAnalyserEnabled: boolean;
  mockExamsEnabled: boolean;
  vivaEnabled: boolean;
}

export interface PlatformConfig {
  languages: string[];
  universities: string[];
  freeLimits: TierLimits;
  premiumLimits: TierLimits;
  announcements: { id: string; title: string; message: string; active: boolean }[];
  updatedAt?: unknown;
  updatedBy: string;
}

export interface FlowchartNodeItem {
  id: string;
  stepNum: number;
  kind: 'start' | 'process' | 'decision' | 'loop' | 'end' | string;
  label: string;
  explanation: string;
  codeLine: string;
  yesLabel: string;
  noLabel: string;
}

export interface AnimatedSceneFrame {
  sceneTitle: string;
  visualMode: 'variables' | 'loop' | 'branch' | 'output' | string;
  narration: string;
  variables: { name: string; value: string; changed: boolean }[];
  codeLine: string;
  takeaway: string;
}

export interface VisualLessonBundle {
  topicTitle: string;
  language: string;
  tldr: string;
  easyStory: string;
  keyConcepts: { term: string; simpleMeaning: string; miniExample: string }[];
  keyPoints: string[];
  commonTrap: { mistake: string; quickFix: string };
  flowchart: {
    title: string;
    nodes: FlowchartNodeItem[];
  };
  animatedScenes: AnimatedSceneFrame[];
  audioSoloScript: string;
  audioPodcastTurns: { speaker: 'Alex' | 'Sam' | string; line: string }[];
  quickCheckQuestion: string;
  gameDeck: {
    prompt: string;
    correctTokens: string[];
    bugTokens: string[];
    tip: string;
  }[];
}

export interface DecisionEvaluationResult {
  isAccurate: boolean;
  accuracyProbability: number;
  category: string;
  categoryConfidence: number;
  rubricScore: number;
  rubricMax: number;
  rubricLabel: string;
}
