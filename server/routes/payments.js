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

// GET all payments
router.get('/', requireRole('admin', 'accountant', 'receptionist', 'student'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (req.user.role === 'student' && !req.user.studentId) return res.json([]);
    const items = await Payment.find(req.user.role === 'student' ? { studentId: req.user.studentId } : {});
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
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1 || year > 9999) {
    return res.status(400).json({ error: 'Tháng hoặc năm không hợp lệ' });
  }

  try {
    const student = await Student.findById(studentId).select('tuitionAmount tuitionOverrides');
    if (!student) return res.status(404).json({ error: 'Không tìm thấy học sinh' });

    const tuition = expectedTuition(student, month, year);
    const expectedAmount = { $ifNull: ['$expectedAmount', tuition] };
    const filter = { studentId, month, year };
    const update = [{
      $set: {
        expectedAmount,
        amount: { $max: [{ $ifNull: ['$amount', 0] }, expectedAmount] },
        paidAt: { $ifNull: ['$paidAt', new Date().toISOString().slice(0, 10)] },
        paymentMethod: { $ifNull: ['$paymentMethod', 'manual'] },
        createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
      },
    }];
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
