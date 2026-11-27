export function removeVietnamese(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeSearchText(text) {
  return removeVietnamese(text ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
}
