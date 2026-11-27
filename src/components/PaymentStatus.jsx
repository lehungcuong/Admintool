const labels = { paid: 'Đã đóng đủ', partial: 'Đóng một phần', unpaid: 'Chưa đóng' };

export default function PaymentStatus({ status }) {
  return <span className={`badge payment-status payment-status-${status}`}>{labels[status]}</span>;
}
