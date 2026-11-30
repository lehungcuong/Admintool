import { Router } from 'express';
import Payment, { expectedTuition } from '../models/Payment.js';
import Student from '../models/Student.js';
import { requireFinance, requireRole } from '../middleware/auth.js';
import tuitionBatches from './tuitionBatches.js';

const router = Router();
router.use('/batches', tuitionBatches);

function toPayment(item) {
  const { _id, __v, bankReceipts: _bankReceipts, ...payment } = item.toObject();
  return { ...payment, id: _id.toString() };
}

function validPeriod(year, month) {
  return Number.isInteger(month) && month >= 1 && month <= 12
    && Number.isInteger(year) && year >= 1 && year <= 9999;
}

function confirmationUpdate(student, month, year, paidAt) {
  const expectedAmount = { $ifNull: ['$expectedAmount', expectedTuition(student, month, year)] };
  return [{ $set: {
    expectedAmount,
    amount: { $max: [{ $ifNull: ['$amount', 0] }, expectedAmount] },
    paidAt: { $ifNull: ['$paidAt', paidAt] },
    paymentMethod: { $ifNull: ['$paymentMethod', 'manual'] },
    createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
  } }];
}

router.get('/', requireRole('admin', 'accountant', 'receptionist', 'student'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (req.user.role === 'student' && !req.user.studentId) return res.json([]);
    const filter = req.user.role === 'student' ? { studentId: req.user.studentId } : {};
    const { year, month, sinceYear, sinceMonth } = req.query;
    if (year !== undefined || month !== undefined || sinceYear !== undefined || sinceMonth !== undefined) {
      if (!validPeriod(Number(year), Number(month)) || !validPeriod(Number(sinceYear), Number(sinceMonth))) {
        return res.status(400).json({ error: 'Khoảng thời gian học phí không hợp lệ' });
      }
      filter.$or = [
        { year: Number(year), month: Number(month) },
        { year: Number(sinceYear), month: { $gte: Number(sinceMonth) } },
        { year: { $gt: Number(sinceYear) } },
      ];
    }
    const items = await Payment.find(filter).select('-bankReceipts -__v');
    res.json(items.map(toPayment));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Confirm a month without removing existing payments or replacing partial-payment details.
router.put('/confirm/:studentId/:year/:month', requireFinance, async (req, res) => {
  const { studentId } = req.params;
  const year = Number(req.params.year);
  const month = Number(req.params.month);
  if (!validPeriod(year, month)) {
    return res.status(400).json({ error: 'Tháng hoặc năm không hợp lệ' });
  }

  try {
    const student = await Student.findById(studentId).select('tuitionAmount tuitionOverrides');
    if (!student) return res.status(404).json({ error: 'Không tìm thấy học sinh' });

    const filter = { studentId, month, year };
    const update = confirmationUpdate(student, month, year, new Date().toISOString().slice(0, 10));
    const options = { upsert: true, new: true, updatePipeline: true };
    const payment = await Payment.findOneAndUpdate(filter, update, options).catch(error => {
      if (error.code !== 11000) throw error;
      return Payment.findOneAndUpdate(filter, update, options);
    });
    res.json(toPayment(payment));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/confirm-bulk', requireFinance, async (req, res) => {
  const { studentIds, month, year } = req.body ?? {};
  if (!validPeriod(year, month) || !Array.isArray(studentIds) || !studentIds.length
    || !studentIds.every(id => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id))) {
    return res.status(400).json({ error: 'Thông tin học phí không hợp lệ' });
  }

  try {
    const ids = [...new Set(studentIds.map(id => id.toLowerCase()))];
    const students = await Student.find({ _id: { $in: ids } }).select('tuitionAmount tuitionOverrides');
    if (students.length !== ids.length) {
      return res.status(409).json({ error: 'Danh sách học sinh đã thay đổi. Vui lòng tải lại và thử lại.' });
    }
    const paidAt = new Date().toISOString().slice(0, 10);
    const operations = students.map(student => ({ updateOne: {
      filter: { studentId: student.id, month, year },
      update: confirmationUpdate(student, month, year, paidAt),
      upsert: true,
    } }));
    const options = { ordered: false, throwOnValidationError: true };
    try {
      await Payment.bulkWrite(operations, options);
    } catch (err) {
      // A transfer or manual confirmation may create the same record during the bulk upsert.
      if (!err.writeErrors?.length || !err.writeErrors.every(error => error.code === 11000)) throw err;
      await Payment.bulkWrite(err.writeErrors.map(error => operations[error.index]), options);
    }
    res.json({ count: ids.length });
  } catch (err) {
    console.error('Confirm tuition in bulk:', err.message);
    res.status(500).json({ error: 'Có thể một số khoản đã được cập nhật. Vui lòng kiểm tra lại và xác nhận các khoản còn lại.' });
  }
});

router.post('/', requireFinance, async (req, res) => {
  const { studentId, month, year, amount, expectedAmount, note } = req.body ?? {};
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1 || year > 9999
    || !Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(expectedAmount) || expectedAmount < 0) {
    return res.status(400).json({ error: 'Thông tin học phí không hợp lệ' });
  }
  try {
    if (!studentId || !(await Student.exists({ _id: studentId }))) {
      return res.status(404).json({ error: 'Không tìm thấy học sinh' });
    }
    const filter = { studentId, month, year };
    const now = new Date();
    const payment = await Payment.findOneAndUpdate(filter, {
      $setOnInsert: { amount, expectedAmount, note, paidAt: now.toISOString().slice(0, 10), createdAt: now, updatedAt: now },
    }, { new: true, upsert: true, timestamps: false }).catch(error => {
      if (error.code !== 11000) throw error;
      return Payment.findOne(filter);
    });
    res.json(toPayment(payment));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// POST toggle payment (add or remove)
router.post('/toggle', requireFinance, async (req, res) => {
  try {
    const { studentId, month, year, amount, expectedAmount, note } = req.body;
    const existing = await Payment.findOne({ studentId, month, year });

    if (existing) {
      await Payment.deleteOne({ _id: existing._id });
      res.json({ action: 'removed' });
    } else {
      const payment = await Payment.create({
        studentId, month, year,
        amount: amount ?? expectedAmount ?? 500000,
        expectedAmount: expectedAmount ?? 500000,
        note: note || '',
        paidAt: new Date().toISOString().split('T')[0],
      });
      res.json({ action: 'added', payment: toPayment(payment) });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT update payment (for partial payment adjustment)
router.put('/:id', requireFinance, async (req, res) => {
  const { amount, expectedAmount, note } = req.body ?? {};
  if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(expectedAmount) || expectedAmount < 0) {
    return res.status(400).json({ error: 'Số tiền học phí không hợp lệ' });
  }
  try {
    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { amount, expectedAmount, note },
      { new: true }
    );
    if (!payment) return res.status(404).json({ error: 'Not found' });
    res.json(toPayment(payment));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE a payment by id
router.delete('/:id', requireFinance, async (req, res) => {
  try {
    await Payment.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
