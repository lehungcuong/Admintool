import { Router } from 'express';
import Payment, { expectedTuition, recordTuitionTransfer } from '../models/Payment.js';
import Student from '../models/Student.js';
import TuitionBatch from '../models/TuitionBatch.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
const monthFormat = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric' });
const periodNumber = (month, year) => year * 12 + month;

function localMonth(date) {
  const parts = monthFormat.formatToParts(date);
  return periodNumber(Number(parts.find(part => part.type === 'month').value), Number(parts.find(part => part.type === 'year').value));
}

router.post('/', requireRole('student'), async (req, res) => {
  const { months } = req.body ?? {};
  if (!Array.isArray(months) || months.length < 2 || months.some(item =>
    !Number.isInteger(item?.month) || item.month < 1 || item.month > 12
      || !Number.isInteger(item?.year) || item.year < 1 || item.year > 9999)) {
    return res.status(400).json({ error: 'Chọn ít nhất hai tháng học phí hợp lệ' });
  }
  const periods = months.map(({ month, year }) => ({ month, year }));
  const keys = periods.map(({ month, year }) => periodNumber(month, year));
  if (new Set(keys).size !== keys.length) {
    return res.status(400).json({ error: 'Mỗi tháng chỉ được chọn một lần' });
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

    const payments = await Payment.find({ studentId, $or: periods }).select('month year amount expectedAmount').lean();
    const paidByPeriod = new Map(payments.map(payment => [periodNumber(payment.month, payment.year), payment]));
    const allocations = periods.map(({ month, year }) => {
      const payment = paidByPeriod.get(periodNumber(month, year));
      const expectedAmount = payment?.expectedAmount ?? expectedTuition(student, month, year);
      return { month, year, expectedAmount, amount: expectedAmount - (payment?.amount ?? 0) };
    });
    const amount = allocations.reduce((total, period) => total + period.amount, 0);
    if (!Number.isSafeInteger(amount) || allocations.some(item => !Number.isSafeInteger(item.amount) || item.amount <= 0)) {
      return res.status(409).json({ error: 'Số dư học phí đã thay đổi. Hãy kiểm tra lại các tháng muốn đóng.' });
    }

    const batch = await TuitionBatch.create({ studentId, months: allocations, amount });
    res.status(201).json({ id: batch.id, code: `EHGD${batch.id.toUpperCase()}`, amount, months: allocations });
  } catch (error) {
    console.error('Create tuition batch:', error.message);
    res.status(500).json({ error: 'Không thể tạo mã QR cho các tháng đã chọn' });
  }
});

router.get('/:id', requireRole('student'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.user.studentId || !/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(404).json({ error: 'Không tìm thấy mã thanh toán' });
  }
  try {
    const batch = await TuitionBatch.findOne({ _id: req.params.id, studentId: req.user.studentId })
      .select('completedAt reviewTransfers');
    if (!batch) return res.status(404).json({ error: 'Không tìm thấy mã thanh toán' });
    res.json({ id: batch.id, reconciliationRequired: !batch.completedAt && batch.reviewTransfers.length > 0 });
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
  if (batch.completedAt) return null;

  // Retrying an interrupted batch reuses a receipt on each monthly record.
  for (const { month, year, amount, expectedAmount } of batch.months) {
    await recordTuitionTransfer({
      studentId: batch.studentId, month, year, amount, expectedAmount,
      receipt: `batch:${batch.id}`, reference: batch.transfer.reference,
      paidAt: batch.transfer.paidAt, gateway: batch.transfer.gateway,
    });
  }
  await TuitionBatch.updateOne({ _id: batchId, completedAt: { $exists: false } }, { $set: { completedAt: new Date() } });
  return null;
}

export default router;
