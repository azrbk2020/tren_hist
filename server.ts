import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ExplainRequestSchema = z.object({
  mode: z.enum(['explain_topic', 'analyze_mistake', 'comparative_table', 'mnemonic', 'check_ege_part2']),
  topicTitle: z.string().min(1).max(300),
  period: z.string().max(120).optional(),
  question: z.string().max(2000).optional(),
  userAnswer: z.string().max(2000).optional(),
  correctAnswer: z.string().max(2000).optional(),
  customPrompt: z.string().max(2000).optional(),
});

const GeneratePracticeSchema = z.object({
  topicId: z.string().min(1).max(100),
  moduleId: z.string().min(1).max(50),
  topicTitle: z.string().min(1).max(300),
  period: z.string().max(120),
  weakAreas: z.array(z.string().max(120)).max(10).optional(),
  count: z.number().int().min(1).max(5).default(3),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      aiAvailable: hasKey,
    });
  });

  app.post('/api/ai/explain', async (req, res) => {
    const parsed = ExplainRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Некорректные параметры запроса к ИИ-преподавателю.',
        details: parsed.error.flatten(),
      });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch {
      res.status(503).json({
        error: 'Ключ Gemini API не настроен на сервере. Основные функции курса и метод Лейтнера работают полностью автономно.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const { mode, topicTitle, period, question, userAnswer, correctAnswer, customPrompt } = parsed.data;

    let prompt = '';
    if (mode === 'explain_topic') {
      prompt = `Ты — опытный эксперт ЕГЭ 2027 по истории России. Объясни тему «${topicTitle}» (${period ?? ''}) понятно и системно: 1) главные исторические процессы и причинно-следственные связи, 2) что обязательно запомнить для ЕГЭ (даты, личности, термины), 3) частые ловушки экзамена. ${customPrompt ? `Дополнительный вопрос ученика: ${customPrompt}` : ''}`;
    } else if (mode === 'analyze_mistake') {
      prompt = `Ученик готовится к ЕГЭ по истории России 2027. Тема: «${topicTitle}». Вопрос: «${question ?? ''}». Ответ ученика: «${userAnswer ?? 'не ответил'}». Правильный ответ: «${correctAnswer ?? ''}». Разбери ошибку: 1) почему возникла путаница, 2) исторический контекст и логическая связка, 3) простой мнемонический способ запомнить правильный факт.`;
    } else if (mode === 'comparative_table') {
      prompt = `Составь чёткую сравнительную таблицу в текстовом/Markdown-виде по теме «${topicTitle}» (${period ?? ''}) для подготовки к заданию 20 ЕГЭ. Выдели ключевые критерии сравнения, сходства и различия. ${customPrompt ?? ''}`;
    } else if (mode === 'mnemonic') {
      prompt = `Предложи 3 надёжных приёма запоминания (мнемоники, ассоциации, хронологические якоря) для сложных дат и персоналий по теме «${topicTitle}» (${period ?? ''}). ${customPrompt ?? ''}`;
    } else {
      prompt = `Ты — старший эксперт предметной комиссии ЕГЭ по истории 2027. Проверь развёрнутый ответ ученика (Часть 2 ЕГЭ) по теме «${topicTitle}». Вопрос: «${question ?? ''}». Эталонный ориентир: «${correctAnswer ?? ''}». Ответ ученика: «${userAnswer ?? ''}». Дай конструктивную оценку по критериям ФИПИ (фактическая точность, логика, полнота) и подскажи, как добрать максимум баллов.`;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Ты — строгий, но доброжелательный академический преподаватель истории России и эксперт ЕГЭ 2027. Отвечай строго на русском языке, опираясь исключительно на достоверные исторические факты Историко-культурного стандарта и кодификатора ФИПИ. Никогда не выдумывай даты, имена или номера параграфов. Пиши структурированно и кратко (до 350 слов).',
        },
      });

      res.json({
        text: response.text ?? 'Не удалось получить развёрнутый ответ.',
        verified: false,
        note: 'Ответ сгенерирован ИИ-помощником — сверяйте детали с проверенным конспектом урока.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка обращения к Gemini API';
      res.status(502).json({
        error: `Не удалось получить ответ от ИИ-помощника: ${message}`,
      });
    }
  });

  app.post('/api/ai/generate-practice', async (req, res) => {
    const parsed = GeneratePracticeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Некорректные параметры генерации заданий.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch {
      res.status(503).json({
        error: 'Ключ Gemini API не настроен. Используйте встроенную проверенную базу карточек Лейтнера.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const { topicId, moduleId, topicTitle, period, weakAreas, count } = parsed.data;
    const weakText = weakAreas && weakAreas.length > 0 ? `Особый упор на слабые места: ${weakAreas.join(', ')}.` : '';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Создай ${count} тренировочных заданий для подготовки к ЕГЭ 2027 по теме «${topicTitle}» (${period}). ${weakText} Для каждого задания сформулируй вопрос, 4 варианта ответа, индекс правильного варианта (0–3), точный ответ, подробное объяснение и мнемоническую подсказку.`,
        config: {
          systemInstruction:
            'Создавай только исторически достоверные задания в соответствии с Историко-культурным стандартом РФ и кодификатором ФИПИ. Не придумывай спорных или вымышленных фактов.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctOptionIndex: { type: Type.INTEGER },
                answer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                mnemonic: { type: Type.STRING },
                cardType: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctOptionIndex', 'answer', 'explanation'],
            },
          },
        },
      });

      const raw = JSON.parse((response.text ?? '[]').trim()) as Array<{
        question: string;
        options: string[];
        correctOptionIndex: number;
        answer: string;
        explanation: string;
        mnemonic?: string;
      }>;

      const nowIso = new Date().toISOString();
      const generatedCards = raw.slice(0, count).map((item, idx) => ({
        id: `ai-${topicId}-${Date.now()}-${idx}`,
        topicId,
        moduleId,
        cardType: 'qa' as const,
        question: item.question,
        options: item.options?.slice(0, 4),
        correctOptionIndex: Math.max(0, Math.min(3, item.correctOptionIndex ?? 0)),
        answer: item.answer,
        explanation: item.explanation,
        mnemonic: item.mnemonic,
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 2 as const,
        history: [],
        verified: false,
        verificationStatus: 'unverified' as const,
        source: 'Сгенерировано ИИ (требует проверки)',
      }));

      res.json({ cards: generatedCards });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка генерации';
      res.status(502).json({ error: `Ошибка генерации ИИ-карточек: ${message}` });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
