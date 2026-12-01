import { Router } from 'express';
import Faq from '../models/Faq.js';
import { requireRole } from '../middleware/auth.js';
import { createCrudRoutes } from './crud.js';
import { answerFaq, isPersonalPaymentQuestion } from './faqAnswers.js';

function prepareFaq(input) {
  const question = typeof input?.question === 'string' ? input.question.trim() : '';
  const answer = typeof input?.answer === 'string' ? input.answer.trim() : '';
  if (!question || question.length > 180 || !answer || answer.length > 2000) {
    throw new Error('Nhập câu hỏi tối đa 180 ký tự và câu trả lời tối đa 2.000 ký tự.');
  }
  const aliases = input.aliases ?? [];
  if (!Array.isArray(aliases) || aliases.length > 12 || aliases.some(value => typeof value !== 'string' || value.length > 180)) {
    throw new Error('Mỗi câu hỏi có tối đa 12 cách diễn đạt khác, mỗi cách tối đa 180 ký tự.');
  }
  return { question, answer, aliases: [...new Set(aliases.map(value => value.trim()).filter(Boolean))], published: input.published === true };
}

export const manageFaqs = createCrudRoutes(Faq, { read: requireRole('admin'), write: requireRole('admin'), prepare: prepareFaq });

export const askFaq = Router();
askFaq.post('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 280) {
    return res.status(400).json({ error: 'Nhập câu hỏi từ 1 đến 280 ký tự.' });
  }

  try {
    const published = isPersonalPaymentQuestion(question) ? [] : await Faq.find({ published: true })
      .select('question aliases answer').sort({ updatedAt: -1 }).lean();
    const oidcToken = process.env.VERCEL === '1' ? req.get('x-vercel-oidc-token') : undefined;
    const answer = await answerFaq(question, published, oidcToken, status => {
      res.set('Server-Timing', `faq-ai;desc="${status}"`);
    });
    res.json(answer);
  } catch (err) {
    console.error('Read public FAQs:', err.message);
    res.status(503).json({ error: 'Chưa thể tra cứu câu hỏi.' });
  }
});
