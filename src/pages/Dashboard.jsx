import { useApi } from '../hooks/useApi';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CLASS_LEVELS } from '../utils/data';
import { ROLES } from '../utils/roles';
import { tuitionForMonth, tuitionStatus } from '../utils/tuition';
import { getDebtTotals, indexDebts } from '../utils/debts';
import { HiOutlineUserGroup, HiOutlineAcademicCap, HiOutlineChartBar, HiOutlineArrowRight } from 'react-icons/hi';

const activityDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const money = new Intl.NumberFormat('vi-VN');
const formatMoney = amount => `${money.format(amount)}đ`;

export default function Dashboard() {
  const { user } = useAuth();
  const showTuition = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST].includes(user?.role);
  const [students, , studentsRequest] = useApi('/students');
  const [classes, , classesRequest] = useApi('/classes');
  const [enrollments, , enrollmentsRequest] = useApi(showTuition ? '/enrollments' : null);
  const [payments, , paymentsRequest] = useApi(showTuition ? '/payments' : null);
  const [extraFees, , extraFeesRequest] = useApi(showTuition ? '/extra-fees' : null);
  const [extraFeePayments, , feePaymentsRequest] = useApi(showTuition ? '/extra-fee-payments' : null);
  const [paymentConfig, , configRequest] = useApi(showTuition ? '/payment-config' : null);
  const requests = [studentsRequest, classesRequest, enrollmentsRequest, paymentsRequest, extraFeesRequest, feePaymentsRequest, configRequest];
  const debtRequests = [studentsRequest, enrollmentsRequest, paymentsRequest, extraFeesRequest, feePaymentsRequest, configRequest];
  const debtLoading = debtRequests.some(request => request.loading);
  const debtError = debtRequests.some(request => request.error);

  const activeStudents = students.filter(s => s.status === 'active').length;
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const defaultAmount = paymentConfig.tuitionAmount;
  const currentPayments = new Map(payments.filter(p => p.month === currentMonth && p.year === currentYear).map(p => [p.studentId, p]));
  const paidStudents = students.filter(s => tuitionStatus(currentPayments.get(s.id), tuitionForMonth(s, currentMonth, currentYear, defaultAmount)) === 'paid').length;
  const unpaidStudents = students.length - paidStudents;
  const debtTotals = useMemo(() => {
    if (!showTuition || debtLoading || debtError) return null;
    const debtIndex = indexDebts({ payments, extraFees, extraFeePayments, enrollments });
    return getDebtTotals(students, debtIndex, currentMonth, currentYear, defaultAmount);
  }, [showTuition, debtLoading, debtError, payments, extraFees, extraFeePayments, enrollments, students, currentMonth, currentYear, defaultAmount]);

  // Students by level
  const studentsByLevel = CLASS_LEVELS.map(level => ({
    name: level.name,
    value: students.filter(s => s.level === level.id).length,
    color: level.color,
  }));

  const stats = [
    { icon: HiOutlineUserGroup, label: 'Học sinh', value: students.length, sub: `${activeStudents} đang học` },
    { icon: HiOutlineAcademicCap, label: 'Lớp học', value: classes.length, sub: `${CLASS_LEVELS.length} cấp độ` },
    ...(showTuition ? [{ icon: HiOutlineChartBar, label: 'Học phí', value: `${paidStudents}/${students.length}`, sub: `${unpaidStudents} chưa đóng đủ` }] : []),
  ];

  const studentNames = new Map(students.map(student => [student.id, student.name]));
  const recentActivities = [
    ...students.map(student => ({ id: student.id, text: `Thêm học sinh ${student.name}`, date: student.createdAt })),
    ...classes.map(cls => ({ id: cls.id, text: `Thêm lớp ${cls.name}`, date: cls.createdAt })),
    ...payments.filter(payment => studentNames.has(payment.studentId)).map(payment => ({
      id: payment.id,
      text: `Ghi nhận học phí T${payment.month}/${payment.year} của ${studentNames.get(payment.studentId)}`,
      date: payment.updatedAt || payment.createdAt || payment.paidAt,
    })),
  ].map(activity => ({ ...activity, time: Date.parse(activity.date) }))
    .filter(activity => Number.isFinite(activity.time))
    .sort((first, second) => second.time - first.time)
    .slice(0, 5);

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Tổng quan Trung Tâm Anh Ngữ Phúc Ngôn</p>
      </div>
      {requests.some(request => request.error) && (
        <div className="toolbar">
          <p role="alert">Một số dữ liệu chưa tải được.</p>
          <button className="btn btn-secondary" onClick={() => requests.filter(request => request.error).forEach(request => request.refetch())}>Thử lại</button>
        </div>
      )}

      <div className="stats-grid">
        {stats.map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon">
              <stat.icon />
            </div>
            <div className="stat-info">
              <h3>{stat.value}</h3>
              <p>{stat.label} • {stat.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {showTuition && (
        <section className="chart-container debt-summary" aria-labelledby="debt-summary-title">
          <div className="debt-summary-heading">
            <h2 id="debt-summary-title">Tổng công nợ</h2>
            <p>Tính đến tháng {currentMonth}/{currentYear}</p>
          </div>
          {debtTotals ? (
            <>
              <dl className="debt-summary-values">
                <div className="debt-summary-total">
                  <dt>Tổng còn phải đóng</dt>
                  <dd>{formatMoney(debtTotals.tuition + debtTotals.fees)}</dd>
                </div>
                <div>
                  <dt>Học phí còn thiếu</dt>
                  <dd>{formatMoney(debtTotals.tuition)}</dd>
                </div>
                <div>
                  <dt>Phí phát sinh còn thiếu</dt>
                  <dd>{formatMoney(debtTotals.fees)}</dd>
                </div>
              </dl>
              <Link className="debt-summary-link" to="/students?debt=outstanding">
                {debtTotals.studentsWithDebt} học sinh còn nợ <HiOutlineArrowRight aria-hidden="true" />
              </Link>
            </>
          ) : (
            <p role={debtError ? 'alert' : 'status'}>{debtError ? 'Không thể tải công nợ.' : 'Đang tải công nợ…'}</p>
          )}
        </section>
      )}

      <section className="chart-container" aria-labelledby="levels-title">
        <h3 id="levels-title">Phân bố học sinh theo cấp độ</h3>
        <dl className="dashboard-levels">
          {studentsByLevel.map(({ name, value, color }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd className="dashboard-level-bar" aria-hidden="true">
                <span style={{ width: `${students.length ? value / students.length * 100 : 0}%`, background: color }} />
              </dd>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="chart-container" style={{ marginTop: 16 }}>
        <h3>🕐 Hoạt động gần đây</h3>
        <div style={{ padding: '8px 0' }}>
          {recentActivities.length === 0 && <p role="status">{requests.some(request => request.loading) ? 'Đang tải hoạt động…' : 'Chưa có hoạt động gần đây.'}</p>}
          {recentActivities.map((act, i) => (
            <div key={act.id} style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 4px',
              borderBottom: i < recentActivities.length - 1 ? '1px solid var(--border-color)' : 'none',
            }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{act.text}</span>
              <time dateTime={new Date(act.time).toISOString()} style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: 16 }}>{activityDate.format(act.time)}</time>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
