import { normalizeSearchText } from './text.js';

export function studentPaymentIntent(question) {
  const text = normalizeSearchText(question).replace(/[^a-z0-9]+/g, ' ').trim();
  if (/\b(?:ma qr|lich su thanh toan|da dong bao nhieu)\b/.test(text)) return 'details';

  const hasPersonalPaymentPhrase = /\b(?:con no|tien no|con phai dong|da dong chua|dong du (?:chua|tien chua)|chua dong|hoc phi cua (?:con|be|chau|toi|minh|em))\b/.test(text);
  const asksAboutFees = /\b(?:hoc phi|tien hoc|phi phat sinh|khoan phi|thanh toan)\b/.test(text);
  const asksAboutBalance = /\b(?:con thieu|thieu bao nhieu|con bao nhieu|con lai bao nhieu|bao nhieu tien nua)\b/.test(text);
  return hasPersonalPaymentPhrase || (asksAboutFees && asksAboutBalance) ? 'balance' : null;
}
