import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { CLASS_LEVELS } from '../utils/data';
import { ROLES } from '../utils/roles';
import { tuitionForMonth, tuitionStatus } from '../utils/tuition';
import { HiOutlineUserGroup, HiOutlineAcademicCap, HiOutlineBriefcase, HiOutlineChartBar } from 'react-icons/hi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const tooltipStyle = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-sm)',
  color: 'var(--text-primary)',
  boxShadow: 'var(--shadow-md)',
};

const activityDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

export default function Dashboard() {
  const { user } = useAuth();
  const showTuition = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST].includes(user?.role);
  const [students, , studentsRequest] = useApi('/students');
  const [classes, , classesRequest] = useApi('/classes');
  const [teachers, , teachersRequest] = useApi('/teachers');
  const [enrollments, , enrollmentsRequest] = useApi('/enrollments');
  const [payments, , paymentsRequest] = useApi(showTuition ? '/payments' : null);
  const requests = [studentsRequest, classesRequest, teachersRequest, enrollmentsRequest, paymentsRequest];

  const activeStudents = students.filter(s => s.status === 'active').length;
  const activeTeachers = teachers.filter(t => t.status === 'active').length;
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const currentPayments = new Map(payments.filter(p => p.month === currentMonth && p.year === currentYear).map(p => [p.studentId, p]));
  const paidStudents = students.filter(s => tuitionStatus(currentPayments.get(s.id), tuitionForMonth(s, currentMonth, currentYear)) === 'paid').length;
  const unpaidStudents = students.length - paidStudents;

  // Students by level
  const studentsByLevel = CLASS_LEVELS.map(level => ({
    name: level.name,
    value: students.filter(s => s.level === level.id).length,
    color: level.color,
  }));

  // Enrollment by class
  const enrollmentByClass = classes.slice(0, 6).map(cls => ({
    name: cls.name,
    enrolled: enrollments.filter(e => e.classId === cls.id).length,
    capacity: cls.capacity,
  }));

  const stats = [
    { icon: HiOutlineUserGroup, label: 'Học sinh', value: students.length, sub: `${activeStudents} đang học` },
    { icon: HiOutlineAcademicCap, label: 'Lớp học', value: classes.length, sub: `${CLASS_LEVELS.length} cấp độ` },
    { icon: HiOutlineBriefcase, label: 'Giáo viên', value: teachers.length, sub: `${activeTeachers} đang dạy` },
    ...(showTuition ? [{ icon: HiOutlineChartBar, label: 'Học phí', value: `${paidStudents}/${students.length}`, sub: `${unpaidStudents} chưa đóng đủ` }] : []),
  ];

  const studentNames = new Map(students.map(student => [student.id, student.name]));
  const classNames = new Map(classes.map(cls => [cls.id, cls.name]));
  const recentActivities = [
    ...students.map(student => ({ id: student.id, text: `Thêm học sinh ${student.name}`, date: student.createdAt })),
    ...classes.map(cls => ({ id: cls.id, text: `Thêm lớp ${cls.name}`, date: cls.createdAt })),
    ...enrollments.filter(record => studentNames.has(record.studentId) && classNames.has(record.classId)).map(record => ({
      id: record.id,
      text: `Ghi danh ${studentNames.get(record.studentId)} vào lớp ${classNames.get(record.classId)}`,
      date: record.createdAt || record.enrolledAt,
    })),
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

      <div className="charts-row">
        <div className="chart-container">
          <h3>📊 Phân bố học sinh theo cấp độ</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={studentsByLevel}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={4}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
              >
                {studentsByLevel.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-container">
          <h3>📈 Sĩ số theo lớp</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={enrollmentByClass}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--bg-glass)' }} />
              <Bar dataKey="enrolled" fill="var(--brand)" radius={[4, 4, 0, 0]} name="Đã ghi danh" />
              <Bar dataKey="capacity" fill="var(--text-muted)" radius={[4, 4, 0, 0]} name="Sức chứa" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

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
