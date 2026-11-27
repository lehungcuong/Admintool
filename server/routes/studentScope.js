import Class from '../models/Class.js';
import Enrollment from '../models/Enrollment.js';
import Schedule from '../models/Schedule.js';
import Student from '../models/Student.js';

const noRecords = { _id: null };
const classNameKey = name => (name || '').trim().toLowerCase();

export const ownStudentRecords = req => req.user.role !== 'student'
  ? {}
  : req.user.studentId ? { studentId: req.user.studentId } : noRecords;

async function enrolledClassIds(studentId) {
  return studentId ? Enrollment.distinct('classId', { studentId }) : [];
}

export async function classesInScope(req) {
  if (req.user.role !== 'student') return {};
  return { _id: { $in: await enrolledClassIds(req.user.studentId) } };
}

export async function teachersInScope(req) {
  if (req.user.role !== 'student') return {};
  const classes = await Class.find(await classesInScope(req)).select('teacherId').lean();
  return { _id: { $in: classes.map(item => item.teacherId).filter(Boolean) } };
}

export async function schedulesInScope(req) {
  if (req.user.role !== 'student') return {};
  const classIds = await enrolledClassIds(req.user.studentId);
  if (!classIds.length) return noRecords;

  const classes = await Class.find().select('name').lean();
  const matches = new Map();
  for (const item of classes) {
    const name = classNameKey(item.name);
    matches.set(name, matches.has(name) ? null : item._id.toString());
  }
  const legacy = await Schedule.find({ classId: { $in: ['', null] } }).select('className').lean();
  const legacyIds = legacy.filter(item => classIds.includes(matches.get(classNameKey(item.className)))).map(item => item._id);
  return { $or: [{ classId: { $in: classIds } }, { _id: { $in: legacyIds } }] };
}

export async function applicableFees(studentId) {
  if (!studentId) return noRecords;
  const student = await Student.findById(studentId).select('level').lean();
  if (!student) return noRecords;
  return { $or: [
    { appliesTo: 'all' },
    { appliesTo: 'level', targetLevel: student.level },
    { appliesTo: 'class', targetClassId: { $in: await enrolledClassIds(studentId) } },
  ] };
}

export const feesInScope = req => req.user.role === 'student' ? applicableFees(req.user.studentId) : {};
