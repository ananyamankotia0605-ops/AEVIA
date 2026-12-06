import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import mammoth from 'mammoth';
import { ThinkingLevel, Type } from '@google/genai';
import { callGeminiJson, callGeminiText, getV1BetaGeminiClient } from './server/aiClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '25mb' }));

interface UploadedDocInput {
  name: string;
  mimeType: string;
  docCategory?: string;
  dataBase64?: string;
  textContent?: string;
}

const PROGRAMMING_ONLY_GUARD = `You are AEVIA, an AI programming learning and university examination preparation engine exclusively focused on programming, computer science, data structures, algorithms, databases/SQL, web technologies (HTML/CSS/JS), and coding examinations.
If input relates to non-programming subjects (such as history, biology, mechanical engineering, or literature), politely explain that AEVIA is strictly dedicated to programming and coding exam preparation and extract/teach only programming-related content.`;

async function buildMultimodalParts(
  files: UploadedDocInput[]
): Promise<{ parts: unknown[]; warnings: string[]; processedNames: string[] }> {
  const parts: unknown[] = [];
  const warnings: string[] = [];
  const processedNames: string[] = [];

  for (const file of files) {
    const label = `[Document: ${file.name}${file.docCategory ? ` (${file.docCategory})` : ''}]`;

    if (file.textContent && file.textContent.trim().length > 0) {
      parts.push({ text: `${label}\n${file.textContent.trim().slice(0, 60000)}` });
      processedNames.push(file.name);
      continue;
    }

    if (!file.dataBase64) {
      warnings.push(`"${file.name}" contained no readable data and could not be extracted.`);
      continue;
    }

    const mime = (file.mimeType || '').toLowerCase();
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

    if (
      mime.includes('wordprocessingml') ||
      ext === 'docx'
    ) {
      try {
        const buffer = Buffer.from(file.dataBase64, 'base64');
        const extracted = await mammoth.extractRawText({ buffer });
        const text = (extracted.value || '').trim();
        if (!text) {
          warnings.push(`"${file.name}" (DOCX) appeared empty or image-only; please verify or paste text.`);
        } else {
          parts.push({ text: `${label}\n${text.slice(0, 60000)}` });
          processedNames.push(file.name);
        }
      } catch (err) {
        warnings.push(
          `Failed to extract DOCX "${file.name}": ${err instanceof Error ? err.message : 'Unknown parse error'}`
        );
      }
    } else if (mime.startsWith('text/') || ext === 'txt' || ext === 'md') {
      try {
        const text = Buffer.from(file.dataBase64, 'base64').toString('utf8').trim();
        if (!text) {
          warnings.push(`"${file.name}" is empty.`);
        } else {
          parts.push({ text: `${label}\n${text.slice(0, 60000)}` });
          processedNames.push(file.name);
        }
      } catch {
        warnings.push(`Could not decode text file "${file.name}".`);
      }
    } else if (
      mime === 'application/pdf' ||
      ext === 'pdf' ||
      mime === 'image/png' ||
      mime === 'image/jpeg' ||
      mime === 'image/jpg' ||
      ext === 'png' ||
      ext === 'jpg' ||
      ext === 'jpeg'
    ) {
      const normalizedMime =
        ext === 'pdf'
          ? 'application/pdf'
          : ext === 'png'
          ? 'image/png'
          : mime === 'image/jpg' || ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : mime;
      parts.push({ text: label });
      parts.push({
        inlineData: {
          mimeType: normalizedMime,
          data: file.dataBase64,
        },
      });
      processedNames.push(file.name);
    } else {
      warnings.push(`Unsupported file type for "${file.name}" (${mime || ext || 'unknown'}). Supported: PDF, DOCX, TXT, PNG, JPG.`);
    }
  }

  return { parts, warnings, processedNames };
}

function sendAiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'AI service error';
  const status = message.includes('GEMINI_API_KEY')
    ? 503
    : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
    ? 429
    : 500;
  res.status(status).json({ error: message });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/ai/analyze-syllabus', async (req: Request, res: Response) => {
  try {
    const {
      files = [],
      rawNotes = '',
      university = '',
      course = '',
      subject = '',
      targetLanguage = '',
    } = req.body as {
      files?: UploadedDocInput[];
      rawNotes?: string;
      university?: string;
      course?: string;
      subject?: string;
      targetLanguage?: string;
    };

    const { parts, warnings, processedNames } = await buildMultimodalParts(files);
    if (rawNotes && rawNotes.trim()) {
      parts.push({ text: `[Student Additional Notes / Syllabus Text]\n${rawNotes.trim()}` });
    }

    if (parts.length === 0) {
      res.status(400).json({
        error: 'No readable syllabus content was found in the uploaded files or text.',
        warnings,
      });
      return;
    }

    const promptText = `Analyze all attached programming syllabus documents, previous-year papers, exam patterns, and notes.
Context provided by student:
- University: ${university || 'Not specified'}
- Course: ${course || 'Not specified'}
- Subject hint: ${subject || 'Infer from documents'}
- Preferred language hint: ${targetLanguage || 'Infer from documents'}

Tasks:
1. Extract course name, subject name, subject code (if found), and programming languages involved.
2. Break the syllabus into structured Units and Topics with Subtopics, difficulty (beginner | intermediate | advanced), topic dependencies, key programming concepts, and marks weightage where mentioned.
3. Extract examination structure if an exam pattern was provided (set isUploadedPattern=true only if explicitly found in uploaded files, else false).
4. Detect repeated questions if question papers were included.
5. Note any unreadable or ambiguous sections in extractionWarnings.
6. Ensure total units, total topics, and realistic estimatedTotalHours are computed accurately.`;

    const result = await callGeminiJson<{
      courseName: string;
      subjectName: string;
      subjectCode: string;
      programmingLanguages: string[];
      estimatedTotalHours: number;
      difficultyDistribution: { beginner: number; intermediate: number; advanced: number };
      examStructure: {
        totalMarks: number;
        durationMinutes: number;
        isUploadedPattern: boolean;
        sections: { name: string; description: string; marks: number }[];
        assessmentNotes: string;
      };
      units: {
        id: string;
        title: string;
        estimatedHours: number;
        weightageMarks: number;
        topics: {
          id: string;
          title: string;
          subtopics: string[];
          difficulty: 'beginner' | 'intermediate' | 'advanced';
          dependencies: string[];
          keyConcepts: string[];
        }[];
      }[];
      repeatedQuestions: { question: string; appearances: number; unitHint: string }[];
      extractionWarnings: string[];
      isProgrammingSubject: boolean;
    }>({
      contents: { parts: [...parts, { text: promptText }] },
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Always extract faithful, structured syllabus units from the uploaded materials without inventing official university rules that are absent.`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isProgrammingSubject: { type: Type.BOOLEAN },
          courseName: { type: Type.STRING },
          subjectName: { type: Type.STRING },
          subjectCode: { type: Type.STRING },
          programmingLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedTotalHours: { type: Type.NUMBER },
          difficultyDistribution: {
            type: Type.OBJECT,
            properties: {
              beginner: { type: Type.INTEGER },
              intermediate: { type: Type.INTEGER },
              advanced: { type: Type.INTEGER },
            },
            required: ['beginner', 'intermediate', 'advanced'],
          },
          examStructure: {
            type: Type.OBJECT,
            properties: {
              totalMarks: { type: Type.INTEGER },
              durationMinutes: { type: Type.INTEGER },
              isUploadedPattern: { type: Type.BOOLEAN },
              assessmentNotes: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                  },
                  required: ['name', 'description', 'marks'],
                },
              },
            },
            required: ['totalMarks', 'durationMinutes', 'isUploadedPattern', 'sections', 'assessmentNotes'],
          },
          units: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                estimatedHours: { type: Type.NUMBER },
                weightageMarks: { type: Type.INTEGER },
                topics: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                      difficulty: { type: Type.STRING },
                      dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                      keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['id', 'title', 'subtopics', 'difficulty', 'dependencies', 'keyConcepts'],
                  },
                },
              },
              required: ['id', 'title', 'estimatedHours', 'weightageMarks', 'topics'],
            },
          },
          repeatedQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                appearances: { type: Type.INTEGER },
                unitHint: { type: Type.STRING },
              },
              required: ['question', 'appearances', 'unitHint'],
            },
          },
          extractionWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'isProgrammingSubject',
          'courseName',
          'subjectName',
          'subjectCode',
          'programmingLanguages',
          'estimatedTotalHours',
          'difficultyDistribution',
          'examStructure',
          'units',
          'repeatedQuestions',
          'extractionWarnings',
        ],
      },
    });

    res.json({
      ...result,
      processedDocuments: processedNames,
      warnings: [...warnings, ...(result.extractionWarnings || [])],
    });
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/analyze-pyq', async (req: Request, res: Response) => {
  try {
    const { files = [], rawText = '', subject = '', language = '' } = req.body as {
      files?: UploadedDocInput[];
      rawText?: string;
      subject?: string;
      language?: string;
    };

    const { parts, warnings, processedNames } = await buildMultimodalParts(files);
    if (rawText.trim()) {
      parts.push({ text: `[Pasted Question Papers]\n${rawText.trim()}` });
    }
    if (parts.length === 0) {
      res.status(400).json({ error: 'Please upload or paste at least one readable question paper.', warnings });
      return;
    }

    const promptText = `Analyze these uploaded previous-year programming question papers for ${subject || 'the subject'} (${language || 'programming'}).
Identify:
1. Summary of each paper analyzed.
2. Repeated or closely recurring questions with exact count of appearances in the uploaded documents.
3. Frequently tested programming topics and their appearance counts + average marks.
4. Question format breakdown (Theory, Programming/Code Writing, Output Prediction, Debugging, Practical/Viva).
5. Unit-wise question distribution.
6. Practical examination patterns observed in the uploaded documents.
Be completely factual: report ONLY what appears in the uploaded papers.`;

    const result = await callGeminiJson<{
      papersAnalyzed: { fileName: string; label: string; totalMarks: number; questionCount: number }[];
      repeatedQuestions: { question: string; appearances: number; marks: number; unitHint: string }[];
      topicFrequencies: { topic: string; appearances: number; avgMarks: number }[];
      questionFormats: { format: string; count: number; percentage: number }[];
      unitDistribution: { unit: string; count: number; totalMarks: number }[];
      codingProblemsCount: number;
      outputQuestionsCount: number;
      debuggingQuestionsCount: number;
      practicalPatterns: string[];
    }>({
      contents: { parts: [...parts, { text: promptText }] },
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Strictly summarize findings observed inside the uploaded papers. Never claim predictions of future exams.`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          papersAnalyzed: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                fileName: { type: Type.STRING },
                label: { type: Type.STRING },
                totalMarks: { type: Type.INTEGER },
                questionCount: { type: Type.INTEGER },
              },
              required: ['fileName', 'label', 'totalMarks', 'questionCount'],
            },
          },
          repeatedQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                appearances: { type: Type.INTEGER },
                marks: { type: Type.INTEGER },
                unitHint: { type: Type.STRING },
              },
              required: ['question', 'appearances', 'marks', 'unitHint'],
            },
          },
          topicFrequencies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                appearances: { type: Type.INTEGER },
                avgMarks: { type: Type.NUMBER },
              },
              required: ['topic', 'appearances', 'avgMarks'],
            },
          },
          questionFormats: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                format: { type: Type.STRING },
                count: { type: Type.INTEGER },
                percentage: { type: Type.NUMBER },
              },
              required: ['format', 'count', 'percentage'],
            },
          },
          unitDistribution: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                unit: { type: Type.STRING },
                count: { type: Type.INTEGER },
                totalMarks: { type: Type.INTEGER },
              },
              required: ['unit', 'count', 'totalMarks'],
            },
          },
          codingProblemsCount: { type: Type.INTEGER },
          outputQuestionsCount: { type: Type.INTEGER },
          debuggingQuestionsCount: { type: Type.INTEGER },
          practicalPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'papersAnalyzed',
          'repeatedQuestions',
          'topicFrequencies',
          'questionFormats',
          'unitDistribution',
          'codingProblemsCount',
          'outputQuestionsCount',
          'debuggingQuestionsCount',
          'practicalPatterns',
        ],
      },
    });

    res.json({
      ...result,
      processedDocuments: processedNames,
      warnings,
      disclaimer:
        'These counts and patterns reflect findings strictly from your uploaded documents — not predictions of future examination papers.',
    });
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/generate-plan', async (req: Request, res: Response) => {
  try {
    const {
      subjectName,
      language,
      units,
      durationDays,
      dailyHours,
      level,
      examDate,
      completedTopicIds = [],
      preference = 'balanced',
      missedRescheduleNote = '',
    } = req.body;

    const prompt = `Create a realistic ${durationDays}-day programming study plan for "${subjectName}" (${language}).
Student parameters:
- Daily study hours: ${dailyHours}
- Current level: ${level}
- Exam date: ${examDate || 'Not specified'}
- Learning preference: ${preference} (more theory vs coding practice vs balanced)
- Already completed topic IDs (skip or mark quick revision only): ${JSON.stringify(completedTopicIds)}
${missedRescheduleNote ? `- Reschedule instruction: ${missedRescheduleNote}` : ''}

Syllabus units & topics:
${JSON.stringify(units)}

Requirements:
- Order topics respecting prerequisites/dependencies and university weightage.
- For plans >= 14 days, include periodic weekly assessment days.
- Generate all ${Math.min(Math.max(Number(durationDays) || 10, 1), 60)} days concisely so every day has actionable tasks, coding exercise prompt, quiz hint, revision note, and a 5-item checklist.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Build realistic, beginner-respecting daily schedules that balance concept clarity, coding practice, quizzes, and revision.`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          planSummary: { type: Type.STRING },
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dayNumber: { type: Type.INTEGER },
                topicId: { type: Type.STRING },
                topicTitle: { type: Type.STRING },
                unitTitle: { type: Type.STRING },
                isWeeklyAssessment: { type: Type.BOOLEAN },
                estimatedMinutes: { type: Type.INTEGER },
                introObjective: { type: Type.STRING },
                keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                codingExercisePrompt: { type: Type.STRING },
                quizTopicHint: { type: Type.STRING },
                revisionNote: { type: Type.STRING },
                checklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'dayNumber',
                'topicId',
                'topicTitle',
                'unitTitle',
                'isWeeklyAssessment',
                'estimatedMinutes',
                'introObjective',
                'keyConcepts',
                'codingExercisePrompt',
                'quizTopicHint',
                'revisionNote',
                'checklist',
              ],
            },
          },
        },
        required: ['planSummary', 'days'],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/teach-topic', async (req: Request, res: Response) => {
  try {
    const {
      topicTitle,
      unitTitle = '',
      subjectName = 'Programming',
      language = 'Python',
      level = 'beginner',
      explanationLang = 'english',
      subtopics = [],
    } = req.body;

    const langRule =
      explanationLang === 'hinglish'
        ? 'Write explanations in natural, warm conversational Hinglish (Roman Hindi mixed naturally with accurate English technical terms like loop, variable, pointer, array, compiler). Keep code comments clear.'
        : 'Write explanations in crystal-clear, simple, jargon-free English.';

    const depthRule =
      level === 'beginner'
        ? 'Assume zero prior programming knowledge. Define every technical term before using it.'
        : level === 'university'
        ? 'Provide thorough semester-examination depth with formal definitions, syntax rules, edge cases, and exam-relevant examples.'
        : 'Provide deep technical internals, memory/time complexity, edge cases, and practical engineering applications.';

    const prompt = `Teach the programming topic "${topicTitle}" (Unit: ${unitTitle}, Subject: ${subjectName}) strictly in ${language}.
Subtopics to cover: ${(subtopics as string[]).join(', ') || topicTitle}.
${langRule}
${depthRule}
Do NOT mix syntax from any other programming language—all code and syntax must strictly be valid ${language}.
Follow the complete 9-step methodology and supply definitions, flowchart steps, syntax reference, common mistakes, and revision bullets.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Be the clearest, friendliest computer science teacher a first-year student has ever met.`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          step1Meaning: { type: Type.STRING },
          step2WhyNeeded: { type: Type.STRING },
          step3RealWorldAnalogy: { type: Type.STRING },
          step4ProgrammingLogic: { type: Type.STRING },
          step5CodeExample: { type: Type.STRING },
          step6LineByLine: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                line: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['line', 'explanation'],
            },
          },
          step7ExpectedOutput: { type: Type.STRING },
          step8MiniPractice: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              hint: { type: Type.STRING },
              solution: { type: Type.STRING },
            },
            required: ['question', 'hint', 'solution'],
          },
          step9ComprehensionCheck: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
          importantDefinitions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ['term', 'definition'],
            },
          },
          flowchartSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          syntaxReference: { type: Type.STRING },
          commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
          quickRevisionSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'step1Meaning',
          'step2WhyNeeded',
          'step3RealWorldAnalogy',
          'step4ProgrammingLogic',
          'step5CodeExample',
          'step6LineByLine',
          'step7ExpectedOutput',
          'step8MiniPractice',
          'step9ComprehensionCheck',
          'importantDefinitions',
          'flowchartSteps',
          'syntaxReference',
          'commonMistakes',
          'quickRevisionSummary',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/tutor-chat', async (req: Request, res: Response) => {
  try {
    const {
      topicTitle = 'Programming',
      language = 'Python',
      explanationLang = 'english',
      level = 'beginner',
      history = [],
      message,
    } = req.body as {
      topicTitle?: string;
      language?: string;
      explanationLang?: string;
      level?: string;
      history?: { role: string; text: string }[];
      message: string;
    };

    const transcript = history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`)
      .join('\n');

    const prompt = `Current Topic: ${topicTitle} (${language}, ${level} level)
Preferred Explanation Language: ${explanationLang === 'hinglish' ? 'Hinglish (natural Roman Hindi + English technical terms)' : 'Clear English'}
Recent Conversation:
${transcript || '(None)'}

Student Follow-Up Question:
${message}`;

    const reply = await callGeminiText({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Answer the student's follow-up clearly without losing context of "${topicTitle}" in ${language}. Include short clean code snippets where helpful.`,
      thinkingLevel: ThinkingLevel.LOW,
    });

    res.json({ reply });
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/run-or-feedback', async (req: Request, res: Response) => {
  try {
    const {
      mode,
      language,
      code,
      stdin = '',
      actualOutput = '',
      errorMessage = '',
      problemPrompt = '',
    } = req.body as {
      mode: 'simulate' | 'explain-error' | 'hint' | 'evaluate';
      language: string;
      code: string;
      stdin?: string;
      actualOutput?: string;
      errorMessage?: string;
      problemPrompt?: string;
    };

    const prompt = `Mode: ${mode}
Language: ${language}
${problemPrompt ? `Problem Statement: ${problemPrompt}` : ''}
${stdin ? `Standard Input (stdin):\n${stdin}` : ''}
${actualOutput ? `Observed Output:\n${actualOutput}` : ''}
${errorMessage ? `Observed Error:\n${errorMessage}` : ''}
Code:
\`\`\`${language}
${code}
\`\`\`

Instructions based on mode:
- "simulate": Act as a strict compiler/interpreter trace simulator for ${language}. Report syntaxErrors (if any), runtimeErrors (if any), simulatedStdout, dryRunTrace (brief step summary), and efficiencyTip.
- "explain-error": Diagnose syntax, logical, and runtime errors clearly for a student, show why it failed, and suggest how to fix it without rewriting their entire work unnecessarily.
- "hint": Give a progressive logical hint BEFORE giving away the final solution.
- "evaluate": Evaluate whether the code solves the problem correctly, list edge cases, time/space efficiency, and give a score out of 10.`;

    const result = await callGeminiJson<{
      hasError: boolean;
      errorType: string;
      simulatedStdout: string;
      simulatedStderr: string;
      explanation: string;
      logicalHint: string;
      efficiencyTip: string;
      isCorrect: boolean;
      scoreOutOf10: number;
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Provide accurate, honest compiler-faithful diagnostics and beginner-friendly mentoring.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          hasError: { type: Type.BOOLEAN },
          errorType: { type: Type.STRING },
          simulatedStdout: { type: Type.STRING },
          simulatedStderr: { type: Type.STRING },
          explanation: { type: Type.STRING },
          logicalHint: { type: Type.STRING },
          efficiencyTip: { type: Type.STRING },
          isCorrect: { type: Type.BOOLEAN },
          scoreOutOf10: { type: Type.INTEGER },
        },
        required: [
          'hasError',
          'errorType',
          'simulatedStdout',
          'simulatedStderr',
          'explanation',
          'logicalHint',
          'efficiencyTip',
          'isCorrect',
          'scoreOutOf10',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/generate-practice', async (req: Request, res: Response) => {
  try {
    const { activityType, language, difficulty = 'beginner', topicTitle = '' } = req.body;

    const prompt = `Generate a programming practice exercise in ${language} (difficulty: ${difficulty}${
      topicTitle ? `, topic: ${topicTitle}` : ''
    }) for activity mode: "${activityType}".
Activity modes:
- "predict-output": Show clean code and ask student to predict exact output.
- "find-error": Show code with 1-2 intentional realistic bugs (syntax or logic) and ask student to identify/fix them.
- "complete-code": Provide code with marked missing lines (// TODO: complete this line) for the student to fill in.
- "write-program": Give a clear problem statement with input/output examples and empty/minimal starter template.
- "logic-builder": Provide a problem plus structured Problem -> Logic -> Algorithm -> Flowchart steps -> Code -> Output scaffold.
- "debugging": Give a non-trivial logical bug scenario with failing test case.
- "real-world": Give a practical industry/campus scenario problem.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Strictly use valid ${language} syntax.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          instructions: { type: Type.STRING },
          starterCode: { type: Type.STRING },
          expectedOutput: { type: Type.STRING },
          logicSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          flowchartSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          hint1: { type: Type.STRING },
          hint2: { type: Type.STRING },
          solutionCode: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: [
          'title',
          'instructions',
          'starterCode',
          'expectedOutput',
          'logicSteps',
          'flowchartSteps',
          'hint1',
          'hint2',
          'solutionCode',
          'explanation',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/generate-quiz', async (req: Request, res: Response) => {
  try {
    const {
      topicTitle,
      language = 'Python',
      subtopics = [],
      count = 6,
      difficulty = 'mixed',
      previousQuestions = [],
    } = req.body;

    const prompt = `Generate ${Math.min(Math.max(Number(count) || 6, 3), 12)} varied programming quiz questions for "${topicTitle}" in ${language}.
Subtopics: ${(subtopics as string[]).join(', ') || topicTitle}.
Difficulty: ${difficulty}.
Avoid repeating any of these prior questions: ${JSON.stringify((previousQuestions as string[]).slice(-10))}.
Include a balanced mix of formats: "mcq", "true-false", "fill-blank", "output-prediction", "find-error", "short-code", "logic".
For "mcq" and "true-false", supply options array. For other formats, options can be empty [] and correctAnswer holds the exact expected answer or key criteria.`;

    const result = await callGeminiJson<{
      questions: {
        id: string;
        format: string;
        prompt: string;
        codeSnippet: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
        marks: number;
      }[];
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Ensure every question is technically accurate in ${language}.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                format: { type: Type.STRING },
                prompt: { type: Type.STRING },
                codeSnippet: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                marks: { type: Type.INTEGER },
              },
              required: ['id', 'format', 'prompt', 'codeSnippet', 'options', 'correctAnswer', 'explanation', 'marks'],
            },
          },
        },
        required: ['questions'],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/generate-paper', async (req: Request, res: Response) => {
  try {
    const {
      subjectName,
      subjectCode = '',
      university = 'University Examination',
      language = 'C',
      units = [],
      totalMarks = 70,
      durationMinutes = 180,
      difficulty = 'university',
      formats = ['mcq', 'short-answer', 'long-answer', 'programming', 'output', 'debugging'],
      universityPattern = null,
    } = req.body;

    const isOfficial = Boolean(universityPattern?.isUploadedPattern);
    const prompt = `Generate a complete university-style programming question paper and separate answer key.
Details:
- University: ${university}
- Subject: ${subjectName} (${subjectCode || 'CS'})
- Programming Language: ${language}
- Units/Topics: ${JSON.stringify(units)}
- Total Marks: ${totalMarks}
- Duration: ${durationMinutes} minutes
- Difficulty: ${difficulty}
- Question formats requested: ${(formats as string[]).join(', ')}
- Pattern mode: ${isOfficial ? `Follow uploaded pattern: ${JSON.stringify(universityPattern)}` : 'Customizable Generic Format'}

Ensure section marks sum cleanly to ${totalMarks}, every question has a clear topic tag and marks, and the separate answer key includes complete code, expected outputs, and marking scheme.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Label AI-generated questions honestly as "AI-generated practice question" or "AI-estimated important question". Never falsely claim an AI question appeared in an actual university paper.`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          paperTitle: { type: Type.STRING },
          patternLabel: { type: Type.STRING },
          totalMarks: { type: Type.INTEGER },
          durationMinutes: { type: Type.INTEGER },
          instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sectionTitle: { type: Type.STRING },
                sectionNote: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      numberLabel: { type: Type.STRING },
                      type: { type: Type.STRING },
                      topic: { type: Type.STRING },
                      marks: { type: Type.INTEGER },
                      prompt: { type: Type.STRING },
                      codeSnippet: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      sourceTag: { type: Type.STRING },
                    },
                    required: [
                      'id',
                      'numberLabel',
                      'type',
                      'topic',
                      'marks',
                      'prompt',
                      'codeSnippet',
                      'options',
                      'sourceTag',
                    ],
                  },
                },
              },
              required: ['sectionTitle', 'sectionNote', 'questions'],
            },
          },
          answerKey: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionId: { type: Type.STRING },
                numberLabel: { type: Type.STRING },
                correctAnswer: { type: Type.STRING },
                detailedSolution: { type: Type.STRING },
                codeSolution: { type: Type.STRING },
                expectedOutput: { type: Type.STRING },
                markingScheme: { type: Type.STRING },
              },
              required: [
                'questionId',
                'numberLabel',
                'correctAnswer',
                'detailedSolution',
                'codeSolution',
                'expectedOutput',
                'markingScheme',
              ],
            },
          },
        },
        required: [
          'paperTitle',
          'patternLabel',
          'totalMarks',
          'durationMinutes',
          'instructions',
          'sections',
          'answerKey',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/evaluate-exam', async (req: Request, res: Response) => {
  try {
    const { examTitle, questions, answers, answerKey = [] } = req.body;

    const prompt = `Evaluate the student's mock examination submission for "${examTitle}".
Questions & Student Answers:
${JSON.stringify({ questions, answers, answerKey })}

Score each question fairly up to its max marks, identify strongTopics and weakTopics based strictly on performance, and provide constructive feedback and revision recommendations.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Grade programming answers accurately, awarding partial credit for valid logic even with minor syntax slips.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          totalObtained: { type: Type.NUMBER },
          totalMax: { type: Type.NUMBER },
          accuracyPercent: { type: Type.NUMBER },
          strongTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          weakTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedRevision: { type: Type.ARRAY, items: { type: Type.STRING } },
          evaluations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionId: { type: Type.STRING },
                marksObtained: { type: Type.NUMBER },
                maxMarks: { type: Type.NUMBER },
                isCorrect: { type: Type.BOOLEAN },
                feedback: { type: Type.STRING },
                idealAnswer: { type: Type.STRING },
              },
              required: ['questionId', 'marksObtained', 'maxMarks', 'isCorrect', 'feedback', 'idealAnswer'],
            },
          },
        },
        required: [
          'totalObtained',
          'totalMax',
          'accuracyPercent',
          'strongTopics',
          'weakTopics',
          'recommendedRevision',
          'evaluations',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/viva', async (req: Request, res: Response) => {
  try {
    const {
      action,
      level = 'university',
      language = 'C',
      subjectName = 'Programming',
      topics = [],
      history = [],
      currentQuestion = '',
      studentAnswer = '',
    } = req.body;

    const prompt =
      action === 'start'
        ? `Start a ${level} programming viva examination on "${subjectName}" (${language}). Topics: ${JSON.stringify(
            topics
          )}. Ask ONE focused, clear opening viva question.`
        : `Viva Level: ${level} | Subject: ${subjectName} (${language})
Previous turns: ${JSON.stringify(history)}
Question Asked: ${currentQuestion}
Student's Typed Answer: ${studentAnswer}

Evaluate the student's answer for technical correctness, understanding, explanation quality, and missing concepts. Give a score out of 10, constructive feedback, a concise model answer, and ask ONE logical follow-up or next topic question.`;

    const result = await callGeminiJson<{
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
    }>({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Act as an encouraging but rigorous university programming viva examiner. Ask one question at a time.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          evaluation: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              scoreOutOf10: { type: Type.INTEGER },
              technicalCorrectness: { type: Type.STRING },
              understanding: { type: Type.STRING },
              missingConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
              feedback: { type: Type.STRING },
              suggestedAnswer: { type: Type.STRING },
            },
            required: [
              'scoreOutOf10',
              'technicalCorrectness',
              'understanding',
              'missingConcepts',
              'feedback',
              'suggestedAnswer',
            ],
          },
          nextQuestion: { type: Type.STRING },
          topicFocus: { type: Type.STRING },
        },
        required: ['nextQuestion', 'topicFocus'],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/visual-lesson', async (req: Request, res: Response) => {
  try {
    const {
      topicTitle,
      language = 'Python',
      explanationLang = 'english',
      subtopics = [],
    } = req.body as {
      topicTitle: string;
      language?: string;
      explanationLang?: string;
      subtopics?: string[];
    };

    if (!topicTitle || !topicTitle.trim()) {
      res.status(400).json({ error: 'Please provide a topic title.' });
      return;
    }

    const langRule =
      explanationLang === 'hinglish'
        ? 'Use warm, easy-to-understand Hinglish (everyday Roman Hindi mixed naturally with clear English programming keywords).'
        : 'Use super simple, everyday English that even a complete beginner immediately understands without technical jargon.';

    const prompt = `Create a fun, crystal-clear visual & interactive learning pack for the programming topic "${topicTitle}" in ${language}.
Subtopics: ${subtopics.join(', ') || topicTitle}.
Language tone: ${langRule}

Produce:
1. tldr: One short, punchy takeaway sentence.
2. easyStory: A relatable 2-3 sentence real-life analogy / story explaining how this concept works.
3. keyConcepts: 4 essential mini concept cards (term, simpleMeaning, miniExample).
4. keyPoints: 5 crisp, memorable bullet points for quick revision and exams.
5. commonTrap: One common beginner bug (mistake + quickFix).
6. flowchart: A clean 5-to-7 node execution flowchart (start -> process -> decision -> loop/branch -> end) with node kind ('start' | 'process' | 'decision' | 'loop' | 'end'), concise label (<= 6 words), plain-English explanation, exact codeLine in ${language}, and yesLabel / noLabel hints for branches.
7. animatedScenes: 5 sequential animated storyboard frames walking through a real ${language} example step-by-step (sceneTitle, visualMode: 'variables' | 'loop' | 'branch' | 'output', narration: 1-2 spoken sentences, variables: array of {name, value, changed: boolean}, codeLine, takeaway).
8. audioSoloScript: A friendly 60-90 word spoken explanation script suitable for text-to-speech.
9. audioPodcastTurns: 4-6 short, lively conversational turns between Alex (curious student) and Sam (friendly mentor) explaining "${topicTitle}" in an entertaining way.
10. quickCheckQuestion: One open-ended "explain it back in 1-2 sentences" prompt to test conceptual understanding.
11. gameDeck: 4 fast interactive game challenges for "${topicTitle}" (prompt, 3 correctTokens, 3 bugTokens, tip).`;

    const result = await callGeminiJson({
      contents: prompt,
      systemInstruction: `${PROGRAMMING_ONLY_GUARD} Make learning coding theory and syntax genuinely fun, ultra-clear, visual, and memorable.`,
      thinkingLevel: ThinkingLevel.LOW,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topicTitle: { type: Type.STRING },
          language: { type: Type.STRING },
          tldr: { type: Type.STRING },
          easyStory: { type: Type.STRING },
          keyConcepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                simpleMeaning: { type: Type.STRING },
                miniExample: { type: Type.STRING },
              },
              required: ['term', 'simpleMeaning', 'miniExample'],
            },
          },
          keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          commonTrap: {
            type: Type.OBJECT,
            properties: {
              mistake: { type: Type.STRING },
              quickFix: { type: Type.STRING },
            },
            required: ['mistake', 'quickFix'],
          },
          flowchart: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    stepNum: { type: Type.INTEGER },
                    kind: { type: Type.STRING },
                    label: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    codeLine: { type: Type.STRING },
                    yesLabel: { type: Type.STRING },
                    noLabel: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'stepNum',
                    'kind',
                    'label',
                    'explanation',
                    'codeLine',
                    'yesLabel',
                    'noLabel',
                  ],
                },
              },
            },
            required: ['title', 'nodes'],
          },
          animatedScenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneTitle: { type: Type.STRING },
                visualMode: { type: Type.STRING },
                narration: { type: Type.STRING },
                variables: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      value: { type: Type.STRING },
                      changed: { type: Type.BOOLEAN },
                    },
                    required: ['name', 'value', 'changed'],
                  },
                },
                codeLine: { type: Type.STRING },
                takeaway: { type: Type.STRING },
              },
              required: ['sceneTitle', 'visualMode', 'narration', 'variables', 'codeLine', 'takeaway'],
            },
          },
          audioSoloScript: { type: Type.STRING },
          audioPodcastTurns: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING },
                line: { type: Type.STRING },
              },
              required: ['speaker', 'line'],
            },
          },
          quickCheckQuestion: { type: Type.STRING },
          gameDeck: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                prompt: { type: Type.STRING },
                correctTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
                bugTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
                tip: { type: Type.STRING },
              },
              required: ['prompt', 'correctTokens', 'bugTokens', 'tip'],
            },
          },
        },
        required: [
          'topicTitle',
          'language',
          'tldr',
          'easyStory',
          'keyConcepts',
          'keyPoints',
          'commonTrap',
          'flowchart',
          'animatedScenes',
          'audioSoloScript',
          'audioPodcastTurns',
          'quickCheckQuestion',
          'gameDeck',
        ],
      },
    });

    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/generate-audio', async (req: Request, res: Response) => {
  try {
    const {
      mode = 'solo',
      soloText = '',
      dialogue = [],
      voiceName = 'Kore',
      style = 'Warm, clear, encouraging computer science tutor explaining step by step',
    } = req.body as {
      mode?: 'solo' | 'podcast';
      soloText?: string;
      dialogue?: { speaker: string; line: string }[];
      voiceName?: string;
      style?: string;
    };

    const ttsAi = getV1BetaGeminiClient();

    if (mode === 'podcast' && Array.isArray(dialogue) && dialogue.length > 0) {
      const parts = dialogue.slice(0, 8).map((turn) => {
        const speakerName = turn.speaker === 'Alex' ? 'Alex' : 'Sam';
        return {
          text: `${speakerName}: ${turn.line}`,
          speechMetadata: {
            speaker: speakerName,
            style:
              speakerName === 'Alex'
                ? 'Curious, enthusiastic student host'
                : 'Clear, upbeat programming mentor',
          },
        };
      });

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{ role: 'user', parts }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: 'Alex',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                },
                {
                  speaker: 'Sam',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                },
              ],
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('TTS model did not return podcast audio data.');
      }
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
      return;
    }

    if (!soloText || !soloText.trim()) {
      res.status(400).json({ error: 'Please provide text for audio generation.' });
      return;
    }

    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const safeVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: soloText.trim().slice(0, 2000),
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS model did not return audio data.');
    }
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    sendAiError(res, err);
  }
});

app.post('/api/ai/decision-check', async (req: Request, res: Response) => {
  try {
    const {
      topicTitle,
      language = 'Programming',
      conceptQuestion,
      studentExplanation,
    } = req.body as {
      topicTitle: string;
      language?: string;
      conceptQuestion: string;
      studentExplanation: string;
    };

    if (!studentExplanation || !studentExplanation.trim()) {
      res.status(400).json({ error: 'Please write a short explanation before checking.' });
      return;
    }

    const decisionsAi = getV1BetaGeminiClient();
    const rubricCriteria = [
      'Off-topic or incorrect understanding of the programming concept.',
      'Mentions a valid keyword or idea, but misses core logic or contains confusion.',
      'Mostly clear and accurate explanation, missing only minor detail or example.',
      'Crystal-clear, technically accurate explanation in simple own words.',
    ];

    const payload = {
      topic: topicTitle,
      language,
      prompt: conceptQuestion,
      studentExplanation: studentExplanation.trim(),
    };

    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: JSON.stringify(payload),
      questions: {
        is_accurate: {
          type: 'noul',
          instructions:
            'Does the student explanation demonstrate an accurate core understanding of the programming topic asked in `prompt`?',
          criteria: {
            true_description: 'Core concept and logic are explained accurately.',
            false_description: 'Contains major technical misconceptions, is vague gibberish, or off-topic.',
          },
        },
        understanding_level: {
          type: 'choice',
          instructions: 'Classify the student explanation into the best matching understanding category.',
          criteria: {
            clear_mastery: 'Accurate, simple, and covers the key idea cleanly.',
            partial_grasp: 'Understands part of the idea but misses how or why it works.',
            misconception: 'Confuses syntax, runtime behavior, or core definition.',
            off_topic: 'Unrelated or empty attempt.',
          },
        },
        clarity_rubric: {
          type: 'score',
          instructions: 'Rate how clearly and accurately the student explained the concept.',
          criteria: rubricCriteria,
        },
      },
    });

    if (!result.answers) {
      throw new Error('Decision evaluation returned no answers.');
    }

    const acc = result.answers.is_accurate;
    const cat = result.answers.understanding_level;
    const rub = result.answers.clarity_rubric;

    res.json({
      isAccurate: acc?.type === 'noul' ? acc.noul >= 0.55 : false,
      accuracyProbability: acc?.type === 'noul' ? Math.round(acc.noul * 100) : 0,
      category: cat?.type === 'choice' ? cat.choice : 'partial_grasp',
      categoryConfidence: cat?.type === 'choice' ? Math.round(cat.confidence * 100) : 0,
      rubricScore: rub?.type === 'score' ? Number(rub.score.toFixed(2)) : 0,
      rubricMax: rubricCriteria.length - 1,
      rubricLabel:
        rub?.type === 'score'
          ? rubricCriteria[Math.min(rubricCriteria.length - 1, Math.round(rub.score))]
          : rubricCriteria[0],
    });
  } catch (err) {
    sendAiError(res, err);
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AEVIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
