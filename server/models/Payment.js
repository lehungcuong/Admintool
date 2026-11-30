import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  studentId: { type: String, required: true },
  month: { type: Number, required: true },
  year: { type: Number, required: true },
  amount: { type: Number, default: 0 },
  expectedAmount: { type: Number, default: 500000 },
  note: { type: String, default: '' },
  paidAt: { type: String, default: '' },
  referenceCode: String,
  bankReceipts: [String],
  gateway: String,
  paymentMethod: { type: String, default: 'manual' },
}, { timestamps: true });

paymentSchema.index({ studentId: 1, month: 1, year: 1 }, { unique: true });
paymentSchema.index({ year: 1, month: 1 });

export function expectedTuition(student, month, year) {
  const defaultAmount = Number(process.env.TUITION_AMOUNT ?? 500000);
  return student.tuitionOverrides?.get(`${month}-${year}`) ?? student.tuitionAmount
    ?? (Number.isSafeInteger(defaultAmount) && defaultAmount >= 0 ? defaultAmount : 500000);
}

const Payment = mongoose.model('Payment', paymentSchema);

export async function recordTuitionTransfer({ studentId, month, year, amount, expectedAmount, receipt, reference, paidAt, gateway }) {
  const receipts = { $ifNull: ['$bankReceipts', []] };
  const alreadyRecorded = { $in: [{ $literal: receipt }, receipts] };
  const seen = receipt === reference ? { $or: [alreadyRecorded, { $eq: ['$referenceCode', { $literal: reference }] }] } : alreadyRecorded;
  const filter = { studentId, month, year };
  const update = [{ $set: {
    amount: { $cond: [seen, '$amount', { $add: [{ $ifNull: ['$amount', 0] }, amount] }] },
    expectedAmount: { $ifNull: ['$expectedAmount', expectedAmount] },
    bankReceipts: { $cond: [seen, receipts, { $concatArrays: [receipts, [{ $literal: receipt }]] }] },
    referenceCode: { $ifNull: ['$referenceCode', { $literal: reference }] },
    paidAt: { $cond: [seen, '$paidAt', { $literal: paidAt }] },
    gateway: { $ifNull: ['$gateway', { $literal: gateway }] },
    paymentMethod: 'bank_transfer',
    createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
  } }];
  const options = { upsert: true, updatePipeline: true };
  await Payment.updateOne(filter, update, options).catch(error => {
    if (error.code !== 11000) throw error;
    return Payment.updateOne(filter, update, options);
  });
}

export default Payment;
