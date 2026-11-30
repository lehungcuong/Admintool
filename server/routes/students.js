import { Router } from 'express';
import bcrypt from 'bcryptjs';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { requireStudentManagers } from '../middleware/auth.js';
import { normalizeStudentPhone } from '../../shared/studentPhone.js';

const router = Router();

// Helper: bỏ dấu tiếng Việt
function removeVietnamese(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

// Tạo username: chữ đầu họ + tên đệm cuối + tên
function generateUsername(name, existingUsernames) {
  const parts = removeVietnamese(name).toLowerCase().split(/\s+/).filter(Boolean);
  let base;
  if (parts.length >= 3) {
    base = parts[0].charAt(0) + parts[parts.length - 2] + parts[parts.length - 1];
  } else if (parts.length === 2) {
    base = parts[0].charAt(0) + parts[1];
  } else {
    base = parts[0] || 'hocsinh';
  }
  base = base.replace(/[^a-z0-9]/g, '');
  if (!base) base = 'hocsinh';

  let username = base;
  let counter = 1;
  while (existingUsernames.has(username)) {
    username = base + counter;
    counter++;
  }
  return username;
}

function toObj(item) {
  const obj = item.toObject({ flattenMaps: true });
  obj.id = obj._id.toString();
  obj.phone = normalizeStudentPhone(obj.phone);
  delete obj._id;
  delete obj.__v;
  return obj;
}

// GET all students
router.get('/', async (req, res) => {
  try {
    const isStudent = req.user.role === 'student';
    if (isStudent && !req.user.studentId) return res.json([]);
    const filter = isStudent ? { _id: req.user.studentId } : {};
    const items = await Student.find(filter).sort({ createdAt: -1 });
    res.json(items.map(toObj));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET by id
router.get('/:id', async (req, res) => {
  if (req.user.role === 'student' && req.user.studentId !== req.params.id) {
    return res.status(403).json({ error: 'Bạn chỉ được xem hồ sơ của mình' });
  }
  try {
    const item = await Student.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(toObj(item));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create student + auto-create account
router.post('/', requireStudentManagers, async (req, res) => {
  try {
    const student = await Student.create(req.body);
    const obj = toObj(student);

    const allUsers = await User.find({}, 'username');
    const existingUsernames = new Set(allUsers.map(u => u.username));
    const username = generateUsername(student.name, existingUsernames);
    const password = 'hs123@';
    const hashedPwd = await bcrypt.hash(password, 10);

    await User.create({
      username, password: hashedPwd, role: 'student',
      displayName: student.name, studentName: student.name, studentId: student._id,
    });

    res.status(201).json({ ...obj, username, password });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// POST bulk create students + accounts
router.post('/bulk', requireStudentManagers, async (req, res) => {
  try {
    const students = await Student.insertMany(req.body);
    const allUsers = await User.find({}, 'username');
    const existingUsernames = new Set(allUsers.map(u => u.username));
    const password = 'hs123@';
    const hashedPwd = await bcrypt.hash(password, 10);

    const userDocs = [];
    const results = [];

    for (const s of students) {
      const username = generateUsername(s.name, existingUsernames);
      existingUsernames.add(username);
      userDocs.push({
        username, password: hashedPwd, role: 'student',
        displayName: s.name, studentName: s.name, studentId: s._id,
      });
      results.push({ ...toObj(s), username, password });
    }

    await User.insertMany(userDocs);
    res.status(201).json(results);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update
router.put('/:id', (req, res, next) => {
  if (req.user.role === 'student') return next();
  return requireStudentManagers(req, res, next);
}, async (req, res) => {
  let update = req.body;
  if (req.user.role === 'student') {
    if (req.user.studentId !== req.params.id) {
      return res.status(403).json({ error: 'Bạn chỉ được sửa hồ sơ của mình' });
    }
    if (!update || Object.keys(update).some(field => field !== 'phone')) {
      return res.status(403).json({ error: 'Bạn chỉ được sửa số điện thoại' });
    }
    if (typeof update.phone !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập số điện thoại hợp lệ' });
    }
    const phone = normalizeStudentPhone(update.phone);
    if (phone && !/^0\d{9}$/.test(phone)) {
      return res.status(400).json({ error: 'Số điện thoại phải có 10 chữ số và bắt đầu bằng 0' });
    }
    update = { $set: { phone } };
  }

  try {
    const item = await Student.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(toObj(item));
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE + xóa account
router.delete('/:id', requireStudentManagers, async (req, res) => {
  try {
    const item = await Student.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
    await User.deleteOne({ studentId: req.params.id });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
