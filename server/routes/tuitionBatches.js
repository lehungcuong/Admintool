import { Router } from 'express';
import { createHash } from 'node:crypto';
import Payment, { expectedTuition, recordTuitionTransfer } from '../models/Payment.js';
import ExtraFee from '../models/ExtraFee.js';
import ExtraFeePayment from '../models/ExtraFeePayment.js';
import Student from '../models/Student.js';
import TuitionBatch from '../models/TuitionBatch.js';
import { requireRole } from '../middleware/auth.js';
import { applicableFees } from './studentScope.js';

const router = Router();
const monthFormat = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric' });
const periodNumber = (month, year) => year * 12 + month;

function localMonth(date) {
  const parts = monthFormat.formatToParts(date);
  return periodNumber(Number(parts.find(part => part.type === 'month').value), Number(parts.find(part => part.type === 'year').value));
}

router.post('/', requireRole('student'), async (req, res) => {
  const { months = [], feeIds = [] } = req.body ?? {};
  if (!Array.isArray(months) || !Array.isArray(feeIds) || (!feeIds.length && months.length < 2) || months.some(item =>
    !Number.isInteger(item?.month) || item.month < 1 || item.month > 12
      || !Number.isInteger(item?.year) || item.year < 1 || item.year > 9999)) {
    return res.status(400).json({ error: 'Vui lòng chọn các khoản thanh toán hợp lệ' });
  }
  if (feeIds.some(id => typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))) {
    return res.status(400).json({ error: 'Phí phát sinh không hợp lệ' });
  }
  const selectedFeeIds = feeIds.map(id => id.toLowerCase()).sort();
  const periods = months.map(({ month, year }) => ({ month, year }))
    .sort((first, second) => periodNumber(first.month, first.year) - periodNumber(second.month, second.year));
  const keys = periods.map(({ month, year }) => periodNumber(month, year));
  if (new Set(keys).size !== keys.length) {
    return res.status(400).json({ error: 'Mỗi tháng chỉ được chọn một lần' });
  }
  if (new Set(selectedFeeIds).size !== selectedFeeIds.length) {
    return res.status(400).json({ error: 'Mỗi khoản phí chỉ được chọn một lần' });
  }

  try {
    const studentId = req.user.studentId;
    const student = studentId && await Student.findById(studentId).select('enrolledAt createdAt tuitionAmount tuitionOverrides');
    if (!student) return res.status(404).json({ error: 'Không tìm thấy hồ sơ học sinh' });

    const currentPeriod = localMonth(new Date());
    const enrolledAt = student.enrolledAt || student.createdAt;
    const firstPeriod = enrolledAt ? localMonth(enrolledAt) : currentPeriod;
    if (keys.some(key => key < firstPeriod || key > currentPeriod)) {
      return res.status(400).json({ error: 'Chỉ chọn những tháng đã đến hạn kể từ khi nhập học' });
    }

    const [payments, feeAllocations] = await Promise.all([
      periods.length ? Payment.find({ studentId, $or: periods }).select('month year amount expectedAmount').lean() : [],
      selectedFeeIds.length ? quoteExtraFees(studentId, selectedFeeIds) : [],
    ]);
    const paidByPeriod = new Map(payments.map(payment => [periodNumber(payment.month, payment.year), payment]));
    const allocations = periods.map(({ month, year }) => {
      const payment = paidByPeriod.get(periodNumber(month, year));
      const expectedAmount = payment?.expectedAmount ?? expectedTuition(student, month, year);
      return { month, year, expectedAmount, amount: expectedAmount - (payment?.amount ?? 0) };
    });
    const items = [...allocations, ...feeAllocations];
    const amount = items.reduce((total, item) => total + item.amount, 0);
    if (feeAllocations.length !== selectedFeeIds.length || !Number.isSafeInteger(amount)
      || items.some(item => !Number.isSafeInteger(item.amount) || item.amount <= 0)) {
      return res.status(409).json({ error: 'Các khoản còn phải đóng đã thay đổi. Hãy kiểm tra lại lựa chọn.' });
    }

    const quote = feeAllocations.length ? [studentId, allocations, feeAllocations] : [studentId, allocations];
    const pendingKey = createHash('sha256').update(JSON.stringify(quote)).digest('hex');
    const filter = { pendingKey };
    const batch = await TuitionBatch.findOneAndUpdate(filter, {
      $setOnInsert: { studentId, months: allocations, fees: feeAllocations, amount },
    }, { upsert: true, new: true }).catch(error => {
      if (error.code !== 11000) throw error;
      return TuitionBatch.findOne(filter);
    });
    res.status(201).json({ id: batch.id, code: `EHGD${batch.id.toUpperCase()}`, amount, months: allocations, fees: feeAllocations });
  } catch (error) {
    console.error('Create tuition batch:', error.message);
    res.status(500).json({ error: 'Không thể tạo mã QR cho các khoản đã chọn' });
  }
});

async function quoteExtraFees(studentId, feeIds) {
  const [fees, payments] = await Promise.all([
    applicableFees(studentId).then(filter => ExtraFee.find({ $and: [{ _id: { $in: feeIds } }, filter] }).select('amount').lean()),
    ExtraFeePayment.find({ studentId, feeId: { $in: feeIds } }).select('feeId amount paid').lean(),
  ]);
  const feesById = new Map(fees.map(fee => [fee._id.toString(), fee]));
  const paymentsById = new Map(payments.map(payment => [payment.feeId, payment]));
  return feeIds.flatMap(feeId => {
    const fee = feesById.get(feeId);
    const payment = paymentsById.get(feeId);
    return fee && !payment?.paid ? [{ feeId, amount: payment?.amount ?? fee.amount }] : [];
  });
}

router.get('/:id', requireRole('student'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.user.studentId || !/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(404).json({ error: 'Không tìm thấy mã thanh toán' });
  }
  try {
    const batch = await TuitionBatch.findOne({ _id: req.params.id, studentId: req.user.studentId })
      .select('completedAt reviewTransfers reviewFeeIds');
    if (!batch) return res.status(404).json({ error: 'Không tìm thấy mã thanh toán' });
    res.json({ id: batch.id, reconciliationRequired: batch.reviewFeeIds.length > 0 || (!batch.completedAt && batch.reviewTransfers.length > 0) });
  } catch (error) {
    console.error('Read tuition batch:', error.message);
    res.status(500).json({ error: 'Không thể kiểm tra mã thanh toán' });
  }
});

export async function settleTuitionBatch(batchId, transactionKey, transfer) {
  let batch = await TuitionBatch.findById(batchId);
  if (!batch) return 'tuition_batch_not_found';
  if (batch.amount !== transfer.amount) {
    await TuitionBatch.updateOne({ _id: batchId }, { $addToSet: { reviewTransfers: transfer } });
    return 'tuition_batch_amount_mismatch';
  }

  if (!batch.transactionKey) {
    try {
      await TuitionBatch.updateOne({ _id: batchId, transactionKey: { $exists: false } }, {
        $set: { transactionKey, transfer },
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      await TuitionBatch.updateOne({ _id: batchId }, { $addToSet: { reviewTransfers: transfer } });
      return 'tuition_batch_transfer_already_used';
    }
    batch = await TuitionBatch.findById(batchId);
  }
  if (batch.transactionKey !== transactionKey && batch.transfer?.reference !== transfer.reference) {
    await TuitionBatch.updateOne({ _id: batchId }, { $addToSet: { reviewTransfers: transfer } });
    return 'tuition_batch_already_paid';
  }
  if (batch.completedAt) return batch.reviewFeeIds.length ? 'tuition_batch_fees_need_review' : null;

  // Retrying an interrupted batch reuses a receipt on each monthly record.
  for (const { month, year, amount, expectedAmount } of batch.months) {
    await recordTuitionTransfer({
      studentId: batch.studentId, month, year, amount, expectedAmount,
      receipt: `batch:${batch.id}`, reference: batch.transfer.reference,
      paidAt: batch.transfer.paidAt, gateway: batch.transfer.gateway,
    });
  }
  const reviewFeeIds = [];
  for (const fee of batch.fees) {
    if (!(await settleExtraFee(batch, fee))) reviewFeeIds.push(fee.feeId);
  }
  await TuitionBatch.updateOne({ _id: batchId, completedAt: { $exists: false } }, {
    $set: { completedAt: new Date(), reviewFeeIds },
    $unset: { pendingKey: '' },
  });
  return reviewFeeIds.length ? 'tuition_batch_fees_need_review' : null;
}

async function settleExtraFee(batch, { feeId, amount }) {
  if (!(await ExtraFee.exists({ _id: feeId }))) return false;
  const filter = { studentId: batch.studentId, feeId };
  const bill = { $ifNull: ['$amount', amount] };
  const canRecord = { $and: [
    { $ne: [{ $ifNull: ['$paid', false] }, true] },
    { $eq: [bill, amount] },
  ] };
  const update = [{ $set: {
    amount: bill,
    paid: { $cond: [canRecord, true, '$paid'] },
    tuitionBatchId: { $cond: [canRecord, batch.id, '$tuitionBatchId'] },
    createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
  } }];
  const options = { upsert: true, new: true, updatePipeline: true };
  const payment = await ExtraFeePayment.findOneAndUpdate(filter, update, options).catch(error => {
    if (error.code !== 11000) throw error;
    return ExtraFeePayment.findOneAndUpdate(filter, update, options);
  });
  return payment.tuitionBatchId === batch.id;
}

export default router;
