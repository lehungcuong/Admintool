import ExtraFee from '../models/ExtraFee.js';
import ExtraFeePayment from '../models/ExtraFeePayment.js';
import { expectedTuition, recordTuitionTransfer } from '../models/Payment.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { applicableFees } from './studentScope.js';
import { settleTuitionBatch } from './tuitionBatches.js';

function parsePaymentCode({ content, description, code }) {
  const matches = new Map();
  for (const value of [content, description, code]) {
    if (typeof value !== 'string') continue;
    const text = value.toUpperCase();
    for (const [, batchId] of text.matchAll(/\bEH\s*GD\s*([A-F0-9]{24})\b/g)) {
      matches.set(`batch:${batchId}`, { batchId: batchId.toLowerCase() });
    }
    for (const [, username, feeCode, month, year] of text.matchAll(
      /\bEH\s+([A-Z0-9_-]+)\s+(?:PHI([A-Z0-9]{6})\b|(\d{1,2})(?:\s+|\s*[/-]\s*)(\d{4})\b)/g,
    )) {
      const payment = { username: username.toLowerCase(), feeCode, month: Number(month), year: Number(year) };
      const key = feeCode ? `${username}:fee:${feeCode}` : `${username}:${payment.month}:${payment.year}`;
      matches.set(key, payment);
    }
  }
  return [...matches.values()];
}

const ignored = (res, reason) => res.json({ success: true, outcome: 'ignored', reason });

export async function handleSePay(req, res) {
  const key = process.env.SEPAY_API_KEY;
  if (!key || req.get('authorization') !== `Apikey ${key}`) {
    return res.status(401).json({ success: false, message: 'Invalid API Key' });
  }

  if (!req.is(['application/json', 'application/x-www-form-urlencoded'])) {
    return res.status(415).json({ success: false, message: 'Send the webhook as JSON or URL-encoded form' });
  }
  const { id, transferType, transferAmount, transactionDate, referenceCode, gateway } = req.body ?? {};
  const direction = typeof transferType === 'string' ? transferType.trim().toLowerCase() : '';
  if (direction === 'out') return ignored(res, 'outgoing_transfer');
  if (direction !== 'in') {
    return res.status(400).json({ success: false, message: 'Missing or invalid transferType' });
  }
  const amount = Number(transferAmount);
  const reference = String(referenceCode || id || '').trim();
  if (!Number.isSafeInteger(amount) || amount <= 0 || !reference) {
    return res.status(400).json({ success: false, message: 'Invalid transaction' });
  }
  const matches = parsePaymentCode(req.body);
  if (matches.length === 0) return ignored(res, 'payment_code_not_found');
  if (matches.length > 1) return ignored(res, 'ambiguous_payment_code');
  const [{ username, feeCode, month, year, batchId }] = matches;
  const paidAt = typeof transactionDate === 'string' && transactionDate
    ? transactionDate : new Date().toISOString().slice(0, 10);
  const bank = typeof gateway === 'string' ? gateway : '';

  try {
    if (batchId) {
      const sepayId = String(id ?? '').trim();
      const transactionKey = sepayId ? `sepay:${sepayId}` : `reference:${reference}`;
      const reason = await settleTuitionBatch(batchId, transactionKey, { amount, reference, paidAt, gateway: bank });
      if (reason === 'tuition_batch_fees_need_review') {
        return res.json({ success: true, outcome: 'review', type: 'tuition_batch', reason });
      }
      return reason ? ignored(res, reason) : res.json({ success: true, outcome: 'recorded', type: 'tuition_batch' });
    }

    const account = await User.findOne({ username, role: 'student' }).select('studentId');
    if (!account?.studentId) return ignored(res, 'student_account_not_found');
    const studentId = account.studentId.toString();

    if (feeCode) {
      const fees = await ExtraFee.find(await applicableFees(studentId)).select('amount');
      const matchingFees = fees.filter(fee => fee.id.slice(-6).toUpperCase() === feeCode);
      if (matchingFees.length !== 1) return ignored(res, 'applicable_fee_not_found');
      const [fee] = matchingFees;
      const filter = { feeId: fee.id, studentId };
      const record = await ExtraFeePayment.findOne(filter);
      if (amount < (record?.amount ?? fee.amount)) return ignored(res, 'extra_fee_amount_too_low');
      await ExtraFeePayment.updateOne(filter, {
        $set: { paid: true },
        $setOnInsert: { amount: fee.amount },
      }, { upsert: true });
      return res.json({ success: true, outcome: 'recorded', type: 'extra_fee' });
    }

    if (month < 1 || month > 12 || year < 1) {
      return res.status(400).json({ success: false, message: 'Invalid tuition period' });
    }
    const student = await Student.findById(studentId).select('tuitionAmount tuitionOverrides');
    if (!student) return ignored(res, 'student_profile_not_found');
    await recordTuitionTransfer({
      studentId, month, year, amount, expectedAmount: expectedTuition(student, month, year),
      receipt: reference, reference, paidAt, gateway: bank,
    });
    return res.json({ success: true, outcome: 'recorded', type: 'tuition', month, year });
  } catch (error) {
    console.error('SePay webhook:', error.message);
    return res.status(500).json({ success: false, message: 'Payment processing failed' });
  }
}
