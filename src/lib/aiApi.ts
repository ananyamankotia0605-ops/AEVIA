import type {
  DifficultyLevel,
  ExamStructure,
  ExplanationLang,
  LessonContent,
  LessonDepth,
  PlanPreference,
  QuizQuestion,
  SyllabusUnit,
} from '../types/aevia';

export interface UploadedFilePayload {
  name: string;
  mimeType: string;
  docCategory?: string;
  dataBase64?: string;
  textContent?: string;
}

export async function fileToUploadedPayload(file: File, docCategory: string): Promise<UploadedFilePayload> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    const textContent = await file.text();
    return { name: file.name, mimeType: file.type || 'text/plain', docCategory, textContent };
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    docCategory,
    dataBase64: btoa(binary),
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export interface AnalyzeSyllabusResponse {
  isProgrammingSubject: boolean;
  courseName: string;
  subjectName: string;
  subjectCode: string;
  programmingLanguages: string[];
  estimatedTotalHours: number;
  difficultyDistribution: { beginner: number; intermediate: number; advanced: number };
  examStructure: ExamStructure;
  units: SyllabusUnit[];
  repeatedQuestions: { question: string; appearances: number; unitHint: string }[];
  processedDocuments: string[];
  warnings: string[];
}

export async function apiAnalyzeSyllabus(payload: {
  files: UploadedFilePayload[];
  rawNotes?: string;
  university?: string;
  course?: string;
  subject?: string;
  targetLanguage?: string;
}) {
  return postJson<AnalyzeSyllabusResponse>('/api/ai/analyze-syllabus', payload);
}

export interface AnalyzePyqResponse {
  papersAnalyzed: { fileName: string; label: string; totalMarks: number; questionCount: number }[];
  repeatedQuestions: { question: string; appearances: number; marks: number; unitHint: string }[];
  topicFrequencies: { topic: string; appearances: number; avgMarks: number }[];
  questionFormats: { format: string; count: number; percentage: number }[];
  unitDistribution: { unit: string; count: number; totalMarks: number }[];
  codingProblemsCount: number;
  outputQuestionsCount: number;
  debuggingQuestionsCount: number;
  practicalPatterns: string[];
  processedDocuments: string[];
  warnings: string[];
  disclaimer: string;
}

export async function apiAnalyzePyq(payload: {
  files: UploadedFilePayload[];
  rawText?: string;
  subject?: string;
  language?: string;
}) {
  return postJson<AnalyzePyqResponse>('/api/ai/analyze-pyq', payload);
}

export async function apiGenerateStudyPlan(payload: {
  subjectName: string;
  language: string;
  units: SyllabusUnit[];
  durationDays: number;
  dailyHours: number;
  level: DifficultyLevel;
  examDate?: string;
  completedTopicIds?: string[];
  preference: PlanPreference;
  missedRescheduleNote?: string;
}) {
  return postJson<{
    planSummary: string;
    days: {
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
    }[];
  }>('/api/ai/generate-plan', payload);
}

export async function apiTeachTopic(payload: {
  topicTitle: string;
  unitTitle?: string;
  subjectName?: string;
  language: string;
  level: LessonDepth;
  explanationLang: ExplanationLang;
  subtopics?: string[];
}) {
  return postJson<LessonContent>('/api/ai/teach-topic', payload);
}

export async function apiTutorChat(payload: {
  topicTitle: string;
  language: string;
  explanationLang: ExplanationLang;
  level: LessonDepth;
  history: { role: string; text: string }[];
  message: string;
}) {
  return postJson<{ reply: string }>('/api/ai/tutor-chat', payload);
}

export interface CodeDiagnosticResponse {
  hasError: boolean;
  errorType: string;
  simulatedStdout: string;
  simulatedStderr: string;
  explanation: string;
  logicalHint: string;
  efficiencyTip: string;
  isCorrect: boolean;
  scoreOutOf10: number;
}

export async function apiRunOrFeedback(payload: {
  mode: 'simulate' | 'explain-error' | 'hint' | 'evaluate';
  language: string;
  code: string;
  stdin?: string;
  actualOutput?: string;
  errorMessage?: string;
  problemPrompt?: string;
}) {
  return postJson<CodeDiagnosticResponse>('/api/ai/run-or-feedback', payload);
}

export interface PracticeExerciseResponse {
  title: string;
  instructions: string;
  starterCode: string;
  expectedOutput: string;
  logicSteps: string[];
  flowchartSteps: string[];
  hint1: string;
  hint2: string;
  solutionCode: string;
  explanation: string;
}

export async function apiGeneratePractice(payload: {
  activityType: string;
  language: string;
  difficulty: string;
  topicTitle?: string;
}) {
  return postJson<PracticeExerciseResponse>('/api/ai/generate-practice', payload);
}

export async function apiGenerateQuiz(payload: {
  topicTitle: string;
  language: string;
  subtopics?: string[];
  count?: number;
  difficulty?: string;
  previousQuestions?: string[];
}) {
  return postJson<{ questions: QuizQuestion[] }>('/api/ai/generate-quiz', payload);
}

export async function apiGeneratePaper(payload: {
  subjectName: string;
  subjectCode?: string;
  university?: string;
  language: string;
  units: SyllabusUnit[];
  totalMarks: number;
  durationMinutes: number;
  difficulty: string;
  formats: string[];
  universityPattern?: ExamStructure | null;
}) {
  return postJson<{
    paperTitle: string;
    patternLabel: string;
    totalMarks: number;
    durationMinutes: number;
    instructions: string[];
    sections: {
      sectionTitle: string;
      sectionNote: string;
      questions: {
        id: string;
        numberLabel: string;
        type: string;
        topic: string;
        marks: number;
        prompt: string;
        codeSnippet: string;
        options: string[];
        sourceTag: string;
      }[];
    }[];
    answerKey: {
      questionId: string;
      numberLabel: string;
      correctAnswer: string;
      detailedSolution: string;
      codeSolution: string;
      expectedOutput: string;
      markingScheme: string;
    }[];
  }>('/api/ai/generate-paper', payload);
}

export async function apiEvaluateExam(payload: {
  examTitle: string;
  questions: unknown[];
  answers: Record<string, string>;
  answerKey: unknown[];
}) {
  return postJson<{
    totalObtained: number;
    totalMax: number;
    accuracyPercent: number;
    strongTopics: string[];
    weakTopics: string[];
    recommendedRevision: string[];
    evaluations: {
      questionId: string;
      marksObtained: number;
      maxMarks: number;
      isCorrect: boolean;
      feedback: string;
      idealAnswer: string;
    }[];
  }>('/api/ai/evaluate-exam', payload);
}

export async function apiVivaStep(payload: {
  action: 'start' | 'answer';
  level: 'beginner' | 'university' | 'practical' | 'advanced';
  language: string;
  subjectName: string;
  topics: string[];
  history: { question: string; answer: string }[];
  currentQuestion?: string;
  studentAnswer?: string;
}) {
  return postJson<{
    evaluation: {
      scoreOutOf10: number;
      technicalCorrectness: string;
      understanding: string;
      missingConcepts: string[];
      feedback: string;
      suggestedAnswer: string;
    } | null;
    nextQuestion: string;
    topicFocus: string;
  }>('/api/ai/viva', payload);
}

export async function apiGenerateVisualLesson(payload: {
  topicTitle: string;
  language: string;
  explanationLang: ExplanationLang;
  subtopics?: string[];
}) {
  return postJson<import('../types/aevia').VisualLessonBundle>('/api/ai/visual-lesson', payload);
}

export async function apiGenerateAiAudio(payload: {
  mode: 'solo' | 'podcast';
  soloText?: string;
  dialogue?: { speaker: string; line: string }[];
  voiceName?: string;
  style?: string;
}) {
  return postJson<{ audioBase64: string; mimeType: string }>('/api/ai/generate-audio', payload);
}

export async function apiEvaluateWithDecision(payload: {
  topicTitle: string;
  language: string;
  conceptQuestion: string;
  studentExplanation: string;
}) {
  return postJson<import('../types/aevia').DecisionEvaluationResult>(
    '/api/ai/decision-check',
    payload
  );
}
