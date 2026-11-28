import { feeAppliesToStudent } from './fees';
import { remainingTuition, tuitionForMonth, tuitionStatus } from './tuition';

function indexByStudent(records, getKey) {
  const index = new Map();
  for (const record of records) {
    if (!index.has(record.studentId)) index.set(record.studentId, new Map());
    index.get(record.studentId).set(getKey(record), record);
  }
  return index;
}

const monthKey = ({ month, year }) => `${month}-${year}`;

export function indexDebts({ payments, extraFees, extraFeePayments, enrollments }) {
  return {
    tuitionPayments: indexByStudent(payments, monthKey),
    feePayments: indexByStudent(extraFeePayments, record => record.feeId),
    classes: indexByStudent(enrollments, record => record.classId),
    extraFees,
  };
}

export function getUnpaidItems(student, debtIndex, month, year, defaultAmount) {
  const items = [];
  const enrollment = new Date(student.enrolledAt || student.createdAt);
  const currentPeriod = year * 12 + month - 1;
  const firstPeriod = Number.isNaN(enrollment.getTime())
    ? currentPeriod
    : enrollment.getFullYear() * 12 + enrollment.getMonth();
  const payments = debtIndex.tuitionPayments.get(student.id);

  for (let period = currentPeriod; period >= firstPeriod; period--) {
    const month = period % 12 + 1;
    const year = Math.floor(period / 12);
    const key = monthKey({ month, year });
    const payment = payments?.get(key);
    const expected = tuitionForMonth(student, month, year, defaultAmount);
    const status = tuitionStatus(payment, expected);
    if (status === 'paid') continue;
    const partial = status === 'partial';
    items.push({
      key, month, year, type: partial ? 'partial' : 'tuition',
      label: `Học phí T${month}/${year}${partial ? ' (1 phần)' : ''}`,
      amount: remainingTuition(payment, expected),
    });
  }

  const classIds = [...(debtIndex.classes.get(student.id)?.keys() || [])];
  const feePayments = debtIndex.feePayments.get(student.id);
  for (const fee of debtIndex.extraFees) {
    if (!feeAppliesToStudent(fee, student, classIds)) continue;
    const payment = feePayments?.get(fee.id);
    const amount = payment?.amount ?? fee.amount;
    if (!payment?.paid && amount > 0) {
      items.push({ key: `fee-${fee.id}`, feeId: fee.id, type: 'extra', label: fee.name, amount });
    }
  }
  return items;
}

export function getDebtTotals(students, debtIndex, month, year, defaultAmount) {
  const totals = { tuition: 0, fees: 0, studentsWithDebt: 0 };
  for (const student of students) {
    const items = getUnpaidItems(student, debtIndex, month, year, defaultAmount);
    if (items.length) totals.studentsWithDebt++;
    for (const item of items) {
      if (item.type === 'extra') totals.fees += item.amount;
      else totals.tuition += item.amount;
    }
  }
  return totals;
}
