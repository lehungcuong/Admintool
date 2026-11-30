export function normalizeStudentPhone(phone) {
  if (phone == null) return '';
  if (typeof phone !== 'string') return phone;

  const value = phone.trim();
  return /^#?n\s*\/\s*a$/i.test(value) ? '' : value;
}
