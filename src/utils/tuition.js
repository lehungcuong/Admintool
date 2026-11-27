export function tuitionForMonth(student, month, year, defaultAmount = 500000) {
  return student?.tuitionOverrides?.[`${month}-${year}`] ?? student?.tuitionAmount ?? defaultAmount;
}

export function remainingTuition(payment, expectedAmount) {
  return Math.max(0, (payment?.expectedAmount ?? expectedAmount) - (payment?.amount ?? 0));
}

export function tuitionStatus(payment, expectedAmount = 500000) {
  if (remainingTuition(payment, expectedAmount) === 0) return 'paid';
  return payment?.amount > 0 ? 'partial' : 'unpaid';
}
