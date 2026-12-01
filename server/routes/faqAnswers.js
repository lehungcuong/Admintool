import { normalizeSearchText } from '../../src/utils/text.js';
import { studentPaymentIntent } from '../../src/utils/paymentQuestions.js';
import { programs } from '../../src/utils/programs.js';
import { selectFaqWithModel } from './faqModel.js';

const fallback = { text: 'Mình chưa tìm thấy thông tin phù hợp. Phụ huynh có thể nhắn Zalo cho cô My để được giải đáp.', action: 'contact' };
const privatePayment = { text: 'Phụ huynh có thể xem số tiền còn phải đóng và lịch sử thanh toán trong mục Học phí sau khi đăng nhập tài khoản học sinh.', action: 'login' };

const defaults = [
  {
    question: 'Trung tâm có những chương trình nào?',
    aliases: ['Có những lớp nào?', 'Trung tâm dạy những lớp gì?', 'Chương trình tiếng Anh', 'Trung tâm đào tạo gì?', 'Trung tâm có khóa học nào?', 'Cambridge có những cấp độ nào?'],
    answer: 'Phúc Ngôn có các chương trình Pre-starter, Starters, Movers, Flyers, KET và PET. Pre-starter là bước làm quen của trung tâm. Starters, Movers và Flyers thuộc nhóm Cambridge English dành cho trẻ em. KET và PET hướng đến Cambridge A2 Key và B1 Preliminary.',
  },
  {
    question: 'Starters, Movers và Flyers có phải chương trình Cambridge không?',
    aliases: ['Starters Movers Flyers có phải Cambridge không?', 'Starter Mover Flyer có phải Cambridge không?', 'Starters Movers Flyers thuộc chương trình nào?', 'Cambridge dành cho trẻ em gồm những cấp độ nào?'],
    answer: 'Có. Pre A1 Starters, A1 Movers và A2 Flyers là ba kỳ thi Cambridge English dành cho trẻ em. Trang giới thiệu của từng chương trình có liên kết đến mẫu chứng chỉ do Cambridge English công bố.',
  },
  ...programs.map(({ slug, name, exam, introduction }) => ({
    question: `${name} là gì?`,
    aliases: [`Giới thiệu lớp ${name}`, `Lớp ${name} học gì?`, `Có lớp ${name} không?`, `Trung tâm có lớp ${name} không?`, ...(exam ? [`${name} có phải là chương trình Cambridge không?`, exam.name] : [])],
    answer: introduction,
    programSlug: slug,
  })),
  {
    question: 'Liên hệ trung tâm thế nào?',
    aliases: ['Số điện thoại trung tâm', 'Hotline', 'Zalo cô My', 'Liên hệ trung tâm', 'Tư vấn đăng ký học'],
    answer: 'Phụ huynh có thể gọi hoặc nhắn Zalo cho cô Đào Lê Diễm My qua số 0964 848 934.',
    action: 'contact',
  },
];

const normalize = value => normalizeSearchText(value).replace(/[^a-z0-9]+/g, ' ').trim();
const filler = new Set('a oi minh toi em ho phu huynh trung tam cho hoi xin co duoc nao gi the ve la nhung cac khong vay di va voi cua lop khoa hoc'.split(' '));
const coursePattern = /\b(?:pre ?starters?|starters?|movers?|flyers?|ket|pet)\b/g;
const topicPatterns = [
  ['discount', /\b(?:uu dai|khuyen mai|giam gia|giam hoc phi)\b/],
  ['schedule', /\b(?:lich|khai giang|khi nao|bao gio|ngay (?:mo|bat dau)|gio hoc|ca hoc)\b/],
  ['price', /\b(?:hoc phi|tien hoc|chi phi|gia bao nhieu|bao nhieu tien)\b/],
  ['address', /\b(?:dia chi|o dau|vi tri|duong di)\b/],
];

function describe(value) {
  const text = normalize(value);
  const key = text
    .replace(/\b(?:lich khai giang|mo lop khi nao|(?:khi nao|bao gio)(?: (?:mo|bat dau)(?: lop)?)?|ngay (?:mo|bat dau)(?: lop)?)\b/g, 'khai giang')
    .replace(/\b(?:khuyen mai|giam gia|giam hoc phi)\b/g, 'uu dai')
    .replace(/\b(?:tien hoc|chi phi)\b/g, 'hoc phi')
    .replace(/\bhoc phi(?: la)? bao nhieu\b/g, 'hoc phi')
    .replace(/\bpre ?starters?\b/g, 'prestarter');
  return {
    text, key,
    topic: topicPatterns.find(([, pattern]) => pattern.test(text))?.[0],
    courses: new Set([...key.matchAll(coursePattern)].map(([course]) => course.replace(/s$/, ''))),
    words: new Set(key.split(' ').filter(word => word.length > 1 && !filler.has(word))),
    numbers: key.match(/\b\d+\b/g) ?? [],
  };
}

function score(question, sample) {
  if (!question.text || !sample.text) return 0;
  if (question.text === sample.text) return 100;
  if (question.topic !== sample.topic || question.courses.size !== sample.courses.size
    || [...question.courses].some(course => !sample.courses.has(course))
    || question.numbers.some(number => !sample.numbers.includes(number))) return 0;
  if (question.key === sample.key) return 95;

  const overlap = [...question.words].filter(word => sample.words.has(word)).length;
  if (overlap < 2 || overlap / question.words.size < 0.75 || overlap / sample.words.size < 0.6) return 0;
  return 10 + overlap / question.words.size + overlap / sample.words.size;
}

export function isPersonalPaymentQuestion(question) {
  return Boolean(studentPaymentIntent(question));
}

function semanticRelevance(query, sample) {
  if ((query.topic && query.topic !== sample.topic)
    || (query.courses.size && query.courses.size !== sample.courses.size)
    || [...query.courses].some(course => !sample.courses.has(course))
    || query.numbers.some(number => !sample.numbers.includes(number))) return -1;

  return [...query.words].filter(word => sample.words.has(word)).length;
}

export async function answerFaq(question, published = [], oidcToken, report) {
  if (isPersonalPaymentQuestion(question)) return privatePayment;
  const query = describe(question);
  let best;
  let bestScore = 0;
  const candidates = [];
  for (const entry of [...published, ...defaults]) {
    const samples = [entry.question, ...entry.aliases].map(describe);
    const match = Math.max(...samples.map(sample => score(query, sample)));
    if (match > bestScore) {
      best = entry;
      bestScore = match;
    }
    const relevance = Math.max(...samples.map(sample => semanticRelevance(query, sample)));
    if (relevance >= 0) candidates.push({ entry, relevance });
  }

  if (!best && query.text) {
    const shortlist = candidates.sort((first, second) => second.relevance - first.relevance).slice(0, 8).map(({ entry }) => entry);
    best = await selectFaqWithModel(question, shortlist, oidcToken, report);
  }
  return best ? { text: best.answer, action: best.action ?? null, ...(best.programSlug ? { programSlug: best.programSlug } : {}) } : fallback;
}
