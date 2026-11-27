import ExtraFee from '../models/ExtraFee.js';
import ExtraFeePayment from '../models/ExtraFeePayment.js';
import Payment, { expectedTuition } from '../models/Payment.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { applicableFees } from './studentScope.js';

export async function handleSePay(req, res) {
  const key = process.env.SEPAY_API_KEY;
  if (!key || req.get('authorization') !== `Apikey ${key}`) {
    return res.status(401).json({ success: false, message: 'Invalid API Key' });
  }

  const { id, content, transferType, transferAmount, transactionDate, referenceCode, gateway } = req.body ?? {};
  if (transferType !== 'in') return res.json({ success: true });
  const amount = Number(transferAmount);
  const reference = String(referenceCode || id || '').trim();
  if (!Number.isSafeInteger(amount) || amount <= 0 || !reference) {
    return res.status(400).json({ success: false, message: 'Invalid transaction' });
  }
  const description = String(content ?? '').toUpperCase();
  const feeMatch = description.match(/EH\s+(\S+)\s+PHI([A-Z0-9]{6})/);
  const tuitionMatch = description.match(/EH\s+(\S+)\s+(\d{1,2})\s+(\d{4})\b/);
  const match = feeMatch || tuitionMatch;
  if (!match) return res.json({ success: true });

  try {
    const account = await User.findOne({ username: match[1].toLowerCase(), role: 'student' }).select('studentId');
    if (!account?.studentId) return res.json({ success: true });
    const studentId = account.studentId.toString();

    if (feeMatch) {
      const fees = await ExtraFee.find(await applicableFees(studentId)).select('amount');
      const matchingFees = fees.filter(fee => fee.id.slice(-6).toUpperCase() === feeMatch[2]);
      if (matchingFees.length === 1) {
        const [fee] = matchingFees;
        const filter = { feeId: fee.id, studentId };
        const record = await ExtraFeePayment.findOne(filter);
        if (amount >= (record?.amount ?? fee.amount)) {
          await ExtraFeePayment.updateOne(filter, {
            $set: { paid: true },
            $setOnInsert: { amount: fee.amount },
          }, { upsert: true });
        }
      }
      return res.json({ success: true });
    }

    const month = Number(tuitionMatch[2]);
    const year = Number(tuitionMatch[3]);
    if (month < 1 || month > 12 || year < 1) {
      return res.status(400).json({ success: false, message: 'Invalid tuition period' });
    }
    const student = await Student.findById(studentId).select('tuitionAmount tuitionOverrides');
    if (!student) return res.json({ success: true });
    const expectedAmount = expectedTuition(student, month, year);
    const receipts = { $ifNull: ['$bankReceipts', []] };
    const seen = { $or: [
      { $in: [{ $literal: reference }, receipts] },
      { $eq: ['$referenceCode', { $literal: reference }] },
    ] };
    const filter = { studentId, month, year };
    const update = [{ $set: {
      amount: { $cond: [seen, '$amount', { $add: [{ $ifNull: ['$amount', 0] }, amount] }] },
      expectedAmount: { $ifNull: ['$expectedAmount', expectedAmount] },
      bankReceipts: { $cond: [seen, receipts, { $concatArrays: [receipts, [{ $literal: reference }]] }] },
      referenceCode: { $ifNull: ['$referenceCode', { $literal: reference }] },
      paidAt: { $cond: [seen, '$paidAt', { $literal: transactionDate || new Date().toISOString().slice(0, 10) }] },
      gateway: { $ifNull: ['$gateway', { $literal: gateway || '' }] },
      paymentMethod: 'bank_transfer',
      createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
    } }];
    const options = { upsert: true, updatePipeline: true };
    await Payment.updateOne(filter, update, options).catch(error => {
      if (error.code !== 11000) throw error;
      return Payment.updateOne(filter, update, options);
    });
    return res.json({ success: true });
  } catch (error) {
    console.error('SePay webhook:', error.message);
    return res.status(500).json({ success: false, message: 'Payment processing failed' });
  }
}
