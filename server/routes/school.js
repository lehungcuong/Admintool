import { Router, urlencoded } from 'express';
import studentsRoutes from './students.js';
import paymentsRoutes from './payments.js';
import { askFaq, manageFaqs } from './faqs.js';
import { createCrudRoutes } from './crud.js';
import { auth, requireRole, requireFinance } from '../middleware/auth.js';
import Teacher from '../models/Teacher.js';
import Class from '../models/Class.js';
import Enrollment from '../models/Enrollment.js';
import Schedule from '../models/Schedule.js';
import ExtraFee from '../models/ExtraFee.js';
import ExtraFeePayment from '../models/ExtraFeePayment.js';
import Student from '../models/Student.js';
import { handleSePay } from './sepay.js';
import { applicableFees, classesInScope, feesInScope, ownStudentRecords, schedulesInScope, teachersInScope } from './studentScope.js';

const router = Router();

router.post('/webhook/sepay', urlencoded({ extended: false }), handleSePay);

// Payment config (public)
router.get('/payment-config', (_, res) => {
  res.json({
    bankAccount: process.env.BANK_ACCOUNT || '96247L30JQ',
    bankName: process.env.BANK_NAME || 'BIDV',
    beneficiary: process.env.BANK_BENEFICIARY || 'DAO LE DIEM MY',
    tuitionAmount: parseInt(process.env.TUITION_AMOUNT || '500000'),
  });
});

router.use('/faq/ask', askFaq);
router.use(auth);
const manageClasses = requireRole('admin', 'teacher');
const manageEnrollments = requireRole('admin', 'receptionist');
const readFinance = requireRole('admin', 'accountant', 'receptionist', 'student');
async function prepareSchedule(input) {
  const cls = input?.classId && await Class.findById(input.classId).select('name level room');
  if (!cls) throw new Error('Vui lòng chọn lớp học hợp lệ');
  return { classId: cls.id, className: cls.name, level: cls.level, day: input.day, time: input.time, room: input.room ?? cls.room };
}
function prepareFee(input) {
  if (input?.appliesTo === 'level' && !input.targetLevel) throw new Error('Vui lòng chọn cấp độ');
  if (input?.appliesTo === 'class' && !input.targetClassId) throw new Error('Vui lòng chọn lớp học');
  return input;
}
router.use('/students', studentsRoutes);
router.use('/faqs', manageFaqs);
router.use('/teachers', createCrudRoutes(Teacher, { readFilter: teachersInScope, write: requireRole('admin') }));
router.use('/classes', createCrudRoutes(Class, { readFilter: classesInScope, write: requireRole('admin', 'teacher', 'receptionist') }));
router.use('/payments', paymentsRoutes);
router.use('/enrollments', createCrudRoutes(Enrollment, { readFilter: ownStudentRecords, write: manageEnrollments }));
router.use('/schedules', createCrudRoutes(Schedule, { readFilter: schedulesInScope, write: manageClasses, prepare: prepareSchedule }));
router.use('/extra-fees', createCrudRoutes(ExtraFee, { read: readFinance, readFilter: feesInScope, write: requireFinance, prepare: prepareFee }));
router.use('/extra-fee-payments', createCrudRoutes(ExtraFeePayment, { read: readFinance, readFilter: ownStudentRecords, write: requireFinance }));

// Extra fee: bulk create payments for targeted students
router.post('/extra-fees/:feeId/charge-all', requireFinance, async (req, res) => {
  try {
    const fee = await ExtraFee.findById(req.params.feeId);
    if (!fee) return res.status(404).json({ error: 'Fee not found' });
    const target = { status: 'active' };
    if (fee.appliesTo === 'level') {
      target.level = fee.targetLevel;
    }
    if (fee.appliesTo === 'class') {
      const enrolledIds = await Enrollment.distinct('studentId', { classId: fee.targetClassId });
      target._id = { $in: enrolledIds };
    }
    const students = await Student.find(target).select('_id').lean();

    const now = new Date();
    const ops = students.map(s => ({
      updateOne: {
        filter: { feeId: fee._id.toString(), studentId: s._id.toString() },
        update: { $setOnInsert: { amount: fee.amount, paid: false, createdAt: now, updatedAt: now } },
        upsert: true,
      }
    }));
    if (ops.length) await ExtraFeePayment.bulkWrite(ops, { ordered: false, timestamps: false });
    res.json({ success: true, count: students.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/extra-fee-payments/confirm/:studentId/:feeId', requireFinance, async (req, res) => {
  const { studentId, feeId } = req.params;
  if (![studentId, feeId].every(id => /^[a-f\d]{24}$/i.test(id))) {
    return res.status(400).json({ error: 'Thông tin khoản phí không hợp lệ' });
  }

  try {
    const fee = await ExtraFee.findOne({ $and: [{ _id: feeId }, await applicableFees(studentId)] });
    if (!fee) return res.status(404).json({ error: 'Không có khoản phí áp dụng cho học sinh này' });

    const filter = { feeId: fee.id, studentId };
    const update = { $set: { paid: true }, $setOnInsert: { amount: fee.amount } };
    const options = { upsert: true, new: true };
    const payment = await ExtraFeePayment.findOneAndUpdate(filter, update, options).catch(error => {
      if (error.code !== 11000) throw error;
      return ExtraFeePayment.findOneAndUpdate(filter, update, options);
    });
    res.json({ ...payment.toObject(), id: payment.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle extra fee payment for a student
router.post('/extra-fee-payments/toggle', requireFinance, async (req, res) => {
  try {
    const { feeId, studentId } = req.body;
    let rec = await ExtraFeePayment.findOne({ feeId, studentId });
    if (!rec) {
      const fee = await ExtraFee.findOne({ $and: [{ _id: feeId }, await applicableFees(studentId)] });
      if (!fee) return res.status(404).json({ error: 'Không có khoản phí áp dụng cho học sinh này' });
      rec = await ExtraFeePayment.create({ feeId, studentId, amount: fee.amount, paid: true });
      return res.json({ action: 'added', item: rec });
    }
    rec.paid = !rec.paid;
    await rec.save();
    res.json({ action: rec.paid ? 'paid' : 'unpaid', item: rec });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Set/clear tuition override for a specific month
router.post('/students/:id/tuition-override', requireFinance, async (req, res) => {
  const { month, year, amount } = req.body ?? {};
  const clear = amount == null || amount === '';
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1 || year > 9999
    || (!clear && (!Number.isSafeInteger(Number(amount)) || Number(amount) < 0))) {
    return res.status(400).json({ error: 'Thông tin học phí không hợp lệ' });
  }
  try {
    const path = `tuitionOverrides.${month}-${year}`;
    const update = clear ? { $unset: { [path]: '' } } : { $set: { [path]: Number(amount) } };
    const student = await Student.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json({ success: true, overrides: Object.fromEntries(student.tuitionOverrides || []) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
