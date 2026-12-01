import { normalizeSearchText } from '../../src/utils/text.js';
import { selectFaqWithModel } from './faqModel.js';

const fallback = { text: 'Mình chưa tìm thấy thông tin phù hợp. Phụ huynh có thể nhắn Zalo cho cô My để được giải đáp.', action: 'contact' };
const privatePayment = { text: 'Phụ huynh có thể xem số tiền còn phải đóng và lịch sử thanh toán trong mục Học phí sau khi đăng nhập tài khoản học sinh.', action: 'login' };

const defaults = [
  {
    question: 'Trung tâm có những chương trình nào?',
    aliases: ['Có những lớp nào?', 'Trung tâm dạy những lớp gì?', 'Chương trình tiếng Anh', 'Trung tâm đào tạo gì?', 'Trung tâm có khóa học nào?'],
    answer: 'Phúc Ngôn có các chương trình Pre-starter, Starters, Movers, Flyers, KET và PET. Phụ huynh có thể nhắn Zalo cho cô My để được tư vấn chọn lớp.',
  },
  {
    question: 'PET là gì?',
    aliases: ['Giới thiệu lớp PET', 'Lớp PET học gì?', 'Có lớp PET không?', 'Trung tâm có lớp PET không?'],
    answer: 'Chương trình PET phát triển kỹ năng tiếng Anh ở trình độ B1 và giúp học sinh làm quen với bài thi Cambridge B1 Preliminary.',
  },
  {
    question: 'KET là gì?',
    aliases: ['Giới thiệu lớp KET', 'Lớp KET học gì?', 'Có lớp KET không?', 'Trung tâm có lớp KET không?'],
    answer: 'Chương trình KET củng cố nền tảng và giúp học sinh làm quen với các dạng bài Cambridge A2 Key.',
  },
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
  const text = normalize(question);
  const hasPersonalPaymentPhrase = /\b(?:con no|tien no|con phai dong|da dong (?:chua|bao nhieu)|dong du (?:chua|tien chua)|chua dong|lich su thanh toan|hoc phi cua (?:con|be|chau|toi|minh|em)|ma qr)\b/.test(text);
  const asksAboutFees = /\b(?:hoc phi|tien hoc|phi phat sinh|khoan phi|thanh toan)\b/.test(text);
  const asksAboutBalance = /\b(?:con thieu|thieu bao nhieu|con bao nhieu|con lai bao nhieu|bao nhieu tien nua)\b/.test(text);
  return hasPersonalPaymentPhrase || (asksAboutFees && asksAboutBalance);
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
  return best ? { text: best.answer, action: best.action ?? null } : fallback;
}
