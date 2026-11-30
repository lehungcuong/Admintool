import { useMemo, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';
import { useToast } from '../components/Toast';
import ConfirmationDialog from '../components/ConfirmationDialog';
import PaymentStatus from '../components/PaymentStatus';
import { CLASS_LEVELS, getLevelInfo } from '../utils/data';
import { normalizeSearchText } from '../utils/text';
import { normalizeStudentPhone } from '../../shared/studentPhone.js';
import { tuitionForMonth, tuitionStatus } from '../utils/tuition';
import { getUnpaidItems, indexDebts } from '../utils/debts';
import { ROLES } from '../utils/roles';
import { HiOutlineSearch, HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineUpload, HiOutlineDownload, HiOutlineKey, HiOutlineCash, HiOutlineExclamationCircle, HiOutlineCheck } from 'react-icons/hi';

// Map Vietnamese/English column names to our fields
const COLUMN_MAP = {
  'họ và tên': 'name', 'ho va ten': 'name', 'tên': 'name', 'ten': 'name', 'name': 'name', 'họ tên': 'name', 'ho ten': 'name', 'fullname': 'name', 'full name': 'name', 'student name': 'name',
  'điện thoại': 'phone', 'dien thoai': 'phone', 'phone': 'phone', 'sđt': 'phone', 'sdt': 'phone', 'số điện thoại': 'phone', 'so dien thoai': 'phone', 'tel': 'phone', 'mobile': 'phone',
  'ngày sinh': 'dob', 'ngay sinh': 'dob', 'dob': 'dob', 'date of birth': 'dob', 'birthday': 'dob', 'sinh nhật': 'dob', 'năm sinh': 'dob',
  'cấp độ': 'level', 'cap do': 'level', 'level': 'level', 'lớp': 'level', 'lop': 'level', 'class': 'level',
  'trạng thái': 'status', 'trang thai': 'status', 'status': 'status',
};

const LEVEL_MAP = {
  'pre-starter': 'prestarter', 'prestarter': 'prestarter', 'pre starter': 'prestarter',
  'starters': 'starters', 'starter': 'starters',
  'movers': 'movers', 'mover': 'movers',
  'flyers': 'flyers', 'flyer': 'flyers',
  'ket': 'ket',
};

const STATUS_MAP = {
  'đang học': 'active', 'dang hoc': 'active', 'active': 'active', 'đang': 'active',
  'tạm nghỉ': 'inactive', 'tam nghi': 'inactive', 'inactive': 'inactive', 'nghỉ': 'inactive',
};

const debtFilters = [
  { value: 'all', label: 'Tất cả' },
  { value: 'outstanding', label: 'Còn nợ' },
  { value: 'settled', label: 'Đã đóng đủ' },
];

export default function Students() {
  const { user } = useAuth();
  const canConfirmPayment = [ROLES.ADMIN, ROLES.ACCOUNTANT].includes(user?.role);
  const [students, , studentsRequest] = useApi('/students');
  const { refetch } = studentsRequest;
  const [payments, setPayments, { loading: loadingPayments, error: paymentError, refetch: refetchPayments }] = useApi('/payments');
  const [extraFees, , extraFeesRequest] = useApi('/extra-fees');
  const [extraFeePayments, setExtraFeePayments, feePaymentsRequest] = useApi('/extra-fee-payments');
  const [enrollments, , enrollmentsRequest] = useApi('/enrollments');
  const [classes] = useApi('/classes');
  const [paymentConfig, , configRequest] = useApi('/payment-config');
  const detailRequests = [extraFeesRequest, feePaymentsRequest, enrollmentsRequest, configRequest];
  const detailsLoading = loadingPayments || detailRequests.some(request => request.loading);
  const detailsError = paymentError || detailRequests.some(request => request.error);
  const [search, setSearch] = useState('');
  const [filterLevel, setFilterLevel] = useState('all');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDebtFilter = searchParams.get('debt');
  const debtFilter = debtFilters.find(filter => filter.value === requestedDebtFilter)?.value ?? 'all';
  const isDebtFiltered = debtFilter !== 'all';
  const [modal, setModal] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);
  const [importData, setImportData] = useState([]);
  const fileInputRef = useRef(null);
  const addToast = useToast();
  const [createdAccount, setCreatedAccount] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [detailStudent, setDetailStudent] = useState(null);
  const [confirmingPayment, setConfirmingPayment] = useState(null);
  const [paymentToVoid, setPaymentToVoid] = useState(null);
  const [voidingPayment, setVoidingPayment] = useState(false);
  const [voidError, setVoidError] = useState('');

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const defaultAmount = paymentConfig.tuitionAmount;
  const debtIndex = useMemo(
    () => indexDebts({ payments, extraFees, extraFeePayments, enrollments }),
    [payments, extraFees, extraFeePayments, enrollments],
  );
  const debtByStudent = useMemo(() => {
    if (!isDebtFiltered || detailsLoading || detailsError) return new Map();
    return new Map(students.map(student => {
      const items = getUnpaidItems(student, debtIndex, currentMonth, currentYear, defaultAmount);
      return [student.id, items.reduce((total, item) => total + item.amount, 0)];
    }));
  }, [isDebtFiltered, detailsLoading, detailsError, students, debtIndex, currentMonth, currentYear, defaultAmount]);
  const listLoading = studentsRequest.loading || (isDebtFiltered && detailsLoading);
  const listError = studentsRequest.error || (isDebtFiltered && detailsError);
  const classNames = new Map(classes.map(cls => [cls.id, cls.name]));
  const classesByStudent = new Map();
  for (const { studentId, classId } of enrollments) {
    const name = classNames.get(classId);
    if (name) classesByStudent.set(studentId, [...(classesByStudent.get(studentId) || []), name]);
  }

  const paymentThisMonth = studentId => payments.find(p => p.studentId === studentId && p.month === currentMonth && p.year === currentYear);

  const formatMoney = (n) => n?.toLocaleString('vi-VN') + 'đ';

  function selectDebtFilter(value) {
    setSearchParams(current => {
      const next = new URLSearchParams(current);
      if (value === 'all') next.delete('debt');
      else next.set('debt', value);
      return next;
    });
  }

  function retryDebtData() {
    if (paymentError) refetchPayments();
    detailRequests.filter(request => request.error).forEach(request => request.refetch());
  }

  function openDetail(student) {
    setDetailStudent(student);
    setModal('detail');
  }

  function renderPaymentStatus(student) {
    if (isDebtFiltered) {
      const amount = debtByStudent.get(student.id) ?? 0;
      return amount > 0
        ? <span className="badge payment-status-unpaid">Còn nợ {formatMoney(amount)}</span>
        : <PaymentStatus status="paid" />;
    }
    if (loadingPayments) return <span className="payment-status-pending">Đang tải…</span>;
    if (paymentError) return <span className="payment-status-pending">Chưa tải được</span>;
    return <PaymentStatus status={tuitionStatus(paymentThisMonth(student.id), tuitionForMonth(student, currentMonth, currentYear, paymentConfig.tuitionAmount))} />;
  }

  async function voidPayment() {
    if (!paymentToVoid || voidingPayment) return;
    setVoidError('');
    setVoidingPayment(true);
    try {
      await api.delete(`/payments/${paymentToVoid.id}`);
      setPayments(current => current.filter(payment => payment.id !== paymentToVoid.id));
      setPaymentToVoid(null);
      addToast('Đã hủy ghi nhận học phí');
    } catch (err) {
      setVoidError('Không thể hủy ghi nhận: ' + err.message);
    } finally {
      setVoidingPayment(false);
    }
  }

  async function confirmPayment(student, item) {
    setConfirmingPayment(`${student.id}-${item.key}`);
    try {
      if (item.type === 'extra') {
        const payment = await api.put(`/extra-fee-payments/confirm/${student.id}/${item.feeId}`, {});
        setExtraFeePayments(current => [...current.filter(entry => !(
          entry.studentId === student.id && entry.feeId === item.feeId
        )), payment]);
      } else {
        const payment = await api.put(`/payments/confirm/${student.id}/${item.year}/${item.month}`, {});
        setPayments(current => [...current.filter(entry => !(
          entry.studentId === student.id && entry.month === item.month && entry.year === item.year
        )), payment]);
      }
      addToast(`Đã xác nhận đóng ${item.label}`);
    } catch (err) {
      addToast('Lỗi cập nhật thanh toán: ' + err.message, 'error');
    } finally {
      setConfirmingPayment(null);
    }
  }

  // Validation helpers
  const validatePhone = (phone) => {
    if (!phone) return null; // optional
    if (!/^0\d{9}$/.test(phone)) return 'SĐT phải có 10 số, bắt đầu bằng 0';
    return null;
  };

  const validateDob = (dob) => {
    if (!dob) return null; // optional
    const d = new Date(dob);
    if (isNaN(d.getTime())) return 'Ngày sinh không hợp lệ';
    const age = (Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
    if (age < 3 || age > 25) return 'Tuổi phải từ 3 đến 25';
    return null;
  };

  const validateForm = () => {
    const errors = {};
    if (!form.name.trim()) errors.name = 'Vui lòng nhập tên';
    const phoneErr = validatePhone(form.phone);
    if (phoneErr) errors.phone = phoneErr;
    const dobErr = validateDob(form.dob);
    if (dobErr) errors.dob = dobErr;
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const [form, setForm] = useState({ name: '', phone: '', dob: '', level: 'prestarter', status: 'active', tuitionAmount: 500000 });

  const nameQuery = normalizeSearchText(search);
  const phoneQuery = search.trim();
  const filtered = listLoading || listError ? [] : students.filter(s => {
    const matchSearch = normalizeSearchText(s.name).includes(nameQuery) || (s.phone || '').includes(phoneQuery);
    const matchLevel = filterLevel === 'all' || s.level === filterLevel;
    const hasDebt = (debtByStudent.get(s.id) ?? 0) > 0;
    const matchDebt = !isDebtFiltered || (debtFilter === 'outstanding' ? hasDebt : !hasDebt);
    return matchSearch && matchLevel && matchDebt;
  });

  const openAdd = () => {
    setForm({ name: '', phone: '', dob: '', level: 'prestarter', status: 'active', tuitionAmount: 500000 });
    setFormErrors({});
    setModal('add');
  };

  const openEdit = (student) => {
    setEditingStudent(student);
    setForm({ ...student, phone: normalizeStudentPhone(student.phone) });
    setFormErrors({});
    setModal('edit');
  };

  const openDelete = (student) => {
    setEditingStudent(student);
    setModal('delete');
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    try {
      if (modal === 'add') {
        const payload = { ...form, tuitionAmount: form.tuitionAmount === '' ? undefined : Number(form.tuitionAmount) };
        const result = await api.post('/students', payload);
        setCreatedAccount({ username: result.username, password: result.password, studentName: form.name.trim() });
        setModal('account-created');
        addToast('Thêm học sinh thành công!');
      } else {
        const payload = { ...form, tuitionAmount: form.tuitionAmount === '' ? undefined : Number(form.tuitionAmount) };
        await api.put(`/students/${editingStudent.id}`, payload);
        addToast('Cập nhật học sinh thành công!');
        setModal(null);
      }
      refetch();
    } catch (err) {
      addToast('Lỗi: ' + err.message, 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/students/${editingStudent.id}`);
      addToast('Đã xoá học sinh và tài khoản!', 'info');
      setModal(null);
      refetch();
    } catch (err) {
      addToast('Lỗi: ' + err.message, 'error');
    }
  };

  // --- Excel Import ---
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawData = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (rawData.length === 0) {
          addToast('File không có dữ liệu!', 'error');
          return;
        }

        const mapped = rawData.map(row => {
          const student = { name: '', phone: '', dob: '', level: 'prestarter', status: 'active' };
          Object.entries(row).forEach(([col, val]) => {
            const key = COLUMN_MAP[col.toLowerCase().trim()];
            if (!key) return;
            const v = String(val).trim();
            if (key === 'level') {
              student.level = LEVEL_MAP[v.toLowerCase()] || 'prestarter';
            } else if (key === 'status') {
              student.status = STATUS_MAP[v.toLowerCase()] || 'active';
            } else if (key === 'phone') {
              student.phone = normalizeStudentPhone(v);
            } else if (key === 'dob') {
              if (typeof val === 'number') {
                const d = XLSX.SSF.parse_date_code(val);
                student.dob = `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
              } else {
                student.dob = v;
              }
            } else {
              student[key] = v;
            }
          });
          return student;
        }).filter(s => s.name.trim() !== '');

        if (mapped.length === 0) {
          addToast('Không tìm thấy dữ liệu hợp lệ!', 'error');
          return;
        }

        setImportData(mapped);
        setModal('import');
      } catch (err) {
        console.error(err);
        addToast('Lỗi đọc file Excel!', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleImportConfirm = async () => {
    try {
      await api.post('/students/bulk', importData);
      addToast(`Đã import ${importData.length} học sinh (tài khoản đã tạo tự động)!`);
      setImportData([]);
      setModal(null);
      refetch();
    } catch (err) {
      addToast('Lỗi import: ' + err.message, 'error');
    }
  };


  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <h1>Quản lý học sinh</h1>
        <p>Quản lý thông tin học sinh trung tâm</p>
      </div>

      <div className="toolbar student-toolbar">
        <div className="toolbar-actions">
          <div className="search-box">
            <HiOutlineSearch />
            <input aria-label="Tìm kiếm học sinh" placeholder="Tìm kiếm học sinh..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-select" aria-label="Lọc theo cấp độ" style={{ width: 'auto' }} value={filterLevel} onChange={e => setFilterLevel(e.target.value)}>
            <option value="all">Tất cả cấp độ</option>
            {CLASS_LEVELS.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <div className="toolbar-actions">
          <a href={`${import.meta.env.BASE_URL}template_hoc_sinh.xlsx`} download="template_hoc_sinh.xlsx" className="btn btn-secondary" title="Tải file Excel mẫu">
            <HiOutlineDownload /> File mẫu
          </a>
          <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
            <HiOutlineUpload /> Import Excel
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />
          <button className="btn btn-primary" onClick={openAdd}>
            <HiOutlinePlus /> Thêm học sinh
          </button>
        </div>
      </div>

      <div className="tabs student-debt-filters" role="group" aria-label="Lọc theo công nợ">
        {debtFilters.map(({ value, label }) => (
          <button key={value} type="button" className={`tab ${debtFilter === value ? 'active' : ''}`}
            aria-pressed={debtFilter === value} onClick={() => selectDebtFilter(value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="table-container student-table-desktop">
        <table>
          <thead>
            <tr>
              <th>Họ và tên</th>
              <th>Điện thoại</th>
              <th>Ngày sinh</th>
              <th>Cấp độ</th>
              <th>Trạng thái</th>
              <th>{isDebtFiltered ? 'Công nợ' : `Học phí (T${currentMonth})`}</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(student => {
              const level = getLevelInfo(student.level);
              return (
                <tr key={student.id}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                    <button
                      type="button"
                      className="student-detail-trigger"
                      onClick={() => openDetail(student)}
                      title="Xem khoản chưa đóng"
                    >
                      <span className="avatar" aria-hidden="true" style={{ background: level.color + '22', color: level.color }}>
                        {student.name.charAt(0)}
                      </span>
                      <span>{student.name}</span>
                    </button>
                  </td>
                  <td>{student.phone}</td>
                  <td>{student.dob}</td>
                  <td><span className={`badge badge-${student.level}`}>{level.name}</span></td>
                  <td><span className={`badge badge-${student.status}`}>{student.status === 'active' ? 'Đang học' : 'Tạm nghỉ'}</span></td>
                  <td>{renderPaymentStatus(student)}</td>
                  <td>
                    <div className="actions-cell">
                      <button className="btn-icon" onClick={() => openEdit(student)} title="Sửa"><HiOutlinePencil /></button>
                      <button className="btn-icon" onClick={() => openDelete(student)} title="Xoá" style={{ color: 'var(--accent-red)' }}><HiOutlineTrash /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="student-list-mobile">
        {filtered.map(student => {
          const level = getLevelInfo(student.level);
          const classLabel = classesByStudent.get(student.id)?.join(', ') || level.name;
          return (
            <article className="student-list-card" key={student.id}>
              <div className="student-list-identity">
                <div className="avatar" aria-hidden="true" style={{ background: level.color + '22', color: level.color }}>{student.name.charAt(0)}</div>
                <div>
                  <h2>{student.name}</h2>
                  <p>{classLabel}{student.phone ? ` · ${student.phone}` : ''}</p>
                </div>
                {student.status !== 'active' && <span className="badge badge-inactive">Tạm nghỉ</span>}
              </div>
              <div className="student-list-footer">
                <div className="student-list-tuition"><span>{isDebtFiltered ? 'Công nợ' : `Học phí T${currentMonth}`}</span>{renderPaymentStatus(student)}</div>
                <div className="actions-cell">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(student)} aria-label={`Chi tiết ${student.name}`}>Chi tiết</button>
                  <button type="button" className="btn-icon" onClick={() => openEdit(student)} aria-label={`Sửa ${student.name}`}><HiOutlinePencil /></button>
                  <button type="button" className="btn-icon student-list-delete" onClick={() => openDelete(student)} aria-label={`Xóa ${student.name}`}><HiOutlineTrash /></button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {listLoading ? (
        <p className="empty-state" role="status">Đang tải danh sách học sinh…</p>
      ) : listError ? (
        <div className="empty-state">
          <p role="alert">Không thể tải danh sách học sinh.</p>
          <button type="button" className="btn btn-secondary" onClick={() => {
            if (studentsRequest.error) refetch();
            if (isDebtFiltered) retryDebtData();
          }}>Thử lại</button>
        </div>
      ) : filtered.length === 0 && (
        <div className="empty-state">
          <HiOutlineSearch style={{ fontSize: '2rem' }} />
          <h3>Không tìm thấy học sinh</h3>
          <p>Thử thay đổi bộ lọc hoặc thêm học sinh mới</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      {(modal === 'add' || modal === 'edit') && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>{modal === 'add' ? 'Thêm học sinh mới' : 'Chỉnh sửa học sinh'}</h2>
              <button className="btn-icon" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="form-group">
              <label>Họ và tên *</label>
              <input className={`form-input${formErrors.name ? ' input-error' : ''}`} placeholder="Nguyễn Văn A" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              {formErrors.name && <span className="error-text">{formErrors.name}</span>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label>Điện thoại</label>
                <input type="tel" className={`form-input${formErrors.phone ? ' input-error' : ''}`} placeholder="0912345678 (có thể để trống)" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })} />
                {formErrors.phone && <span className="error-text">{formErrors.phone}</span>}
              </div>
              <div className="form-group">
                <label>Ngày sinh</label>
                <input className={`form-input${formErrors.dob ? ' input-error' : ''}`} type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} />
                {formErrors.dob && <span className="error-text">{formErrors.dob}</span>}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label>Cấp độ</label>
                <select className="form-select" value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                  {CLASS_LEVELS.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Trạng thái</label>
                <select className="form-select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Đang học</option>
                  <option value="inactive">Tạm nghỉ</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Học phí / tháng (đ)</label>
              <input className="form-input" type="number" min="0" step="50000" placeholder="500000" value={form.tuitionAmount ?? ''} onChange={e => setForm({ ...form, tuitionAmount: e.target.value === '' ? '' : Number(e.target.value) })} />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Huỷ</button>
              <button className="btn btn-primary" onClick={handleSave}>{modal === 'add' ? 'Thêm' : 'Cập nhật'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {modal === 'delete' && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal-content" style={{ maxWidth: 400 }}>
            <div className="confirm-dialog">
              <h2 style={{ marginBottom: 16 }}>Xác nhận xoá</h2>
              <p>Bạn có chắc muốn xoá học sinh <strong>{editingStudent?.name}</strong>?</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--accent-red)', marginTop: 8 }}>⚠️ Tài khoản đăng nhập của học sinh cũng sẽ bị xoá.</p>
              <div className="actions">
                <button className="btn btn-secondary" onClick={() => setModal(null)}>Huỷ</button>
                <button className="btn btn-danger" onClick={handleDelete}>Xoá</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Created Modal */}
      {modal === 'account-created' && createdAccount && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { setModal(null); setCreatedAccount(null); } }}>
          <div className="modal-content" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h2><HiOutlineKey /> Tài khoản đã tạo</h2>
              <button className="btn-icon" onClick={() => { setModal(null); setCreatedAccount(null); }}>✕</button>
            </div>
            <div style={{ padding: '0 0 8px' }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
                Tài khoản cho học sinh <strong style={{ color: 'var(--text-primary)' }}>{createdAccount.studentName}</strong> đã được tạo tự động:
              </p>
              <div style={{
                background: 'rgb(var(--brand-rgb) / 0.06)',
                border: '1px solid rgb(var(--brand-rgb) / 0.15)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Tên đăng nhập</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--brand)', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
                    {createdAccount.username}
                  </span>
                </div>
                <div style={{ height: 1, background: 'var(--border-color)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Mật khẩu</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-green)', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
                    {createdAccount.password}
                  </span>
                </div>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 12 }}>
                💡 Hãy gửi thông tin này cho học sinh để đăng nhập xem học phí.
              </p>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => {
                  navigator.clipboard.writeText(`Tài khoản: ${createdAccount.username}\nMật khẩu: ${createdAccount.password}`);
                  addToast('Đã copy thông tin tài khoản!');
                }}
              >
                📋 Copy
              </button>
              <button className="btn btn-primary" onClick={() => { setModal(null); setCreatedAccount(null); }}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Preview Modal */}
      {modal === 'import' && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { setModal(null); setImportData([]); } }}>
          <div className="modal-content" style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <h2>📥 Import học sinh từ Excel</h2>
              <button className="btn-icon" onClick={() => { setModal(null); setImportData([]); }}>✕</button>
            </div>

            <div style={{ marginBottom: 16, padding: '10px 14px', background: 'rgb(var(--brand-rgb) / 0.08)', borderRadius: 'var(--radius-sm)', border: '1px solid rgb(var(--brand-rgb) / 0.15)' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--brand)' }}>✓ Tìm thấy <strong>{importData.length}</strong> học sinh. Xem trước và xác nhận bên dưới.</span>
            </div>

            <div style={{ maxHeight: 350, overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Họ và tên</th>
                    <th>Điện thoại</th>
                    <th>Ngày sinh</th>
                    <th>Cấp độ</th>
                  </tr>
                </thead>
                <tbody>
                  {importData.map((s, i) => (
                    <tr key={i}>
                      <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.name}</td>
                      <td>{s.phone}</td>
                      <td>{s.dob}</td>
                      <td><span className={`badge badge-${s.level}`}>{getLevelInfo(s.level).name}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => { setModal(null); setImportData([]); }}>Huỷ</button>
              <button className="btn btn-primary" onClick={handleImportConfirm}>
                <HiOutlineUpload /> Import {importData.length} học sinh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unpaid Detail Modal */}
      {modal === 'detail' && detailStudent && (() => {
        const unpaid = getUnpaidItems(detailStudent, debtIndex, currentMonth, currentYear, paymentConfig.tuitionAmount);
        const total = unpaid.reduce((s, i) => s + i.amount, 0);
        const level = getLevelInfo(detailStudent.level);
        const currentPayment = paymentThisMonth(detailStudent.id);
        return (
          <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { setModal(null); setDetailStudent(null); } }}>
            <div className="modal-content" style={{ maxWidth: 480 }} role="dialog" aria-modal="true" aria-labelledby="student-dues-title">
              <div className="modal-header">
                <h2 id="student-dues-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <HiOutlineCash /> Khoản chưa đóng
                </h2>
                <button className="btn-icon" aria-label="Đóng chi tiết" onClick={() => { setModal(null); setDetailStudent(null); }}>✕</button>
              </div>

              {/* Student info */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16,
                padding: '12px 16px', background: 'rgb(var(--brand-rgb) / 0.05)', borderRadius: 'var(--radius-md)',
                border: '1px solid rgb(var(--brand-rgb) / 0.1)',
              }}>
                <div className="avatar" style={{ background: level.color + '22', color: level.color, width: 40, height: 40, fontSize: '1rem' }}>
                  {detailStudent.name.charAt(0)}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{detailStudent.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {level.name} • {detailStudent.phone || 'Chưa có SĐT'}
                  </div>
                  {detailStudent.dob && <div className="payment-status-pending">Ngày sinh: {detailStudent.dob}</div>}
                </div>
              </div>

              {detailsLoading ? (
                <p role="status">Đang tải công nợ…</p>
              ) : detailsError ? (
                <div className="student-due-actions">
                  <p role="alert">Không thể tải công nợ.</p>
                  <button className="btn btn-secondary btn-sm" onClick={retryDebtData}>Thử lại</button>
                </div>
              ) : unpaid.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--accent-green)' }}>
                  <div style={{ fontSize: '2rem', marginBottom: 8 }}>✓</div>
                  <div style={{ fontWeight: 600 }}>Không có khoản nào chưa đóng!</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
                    {unpaid.map(item => (
                      <div key={item.key} className="student-due-row" style={{
                        borderLeft: `3px solid ${item.type === 'extra' ? 'var(--accent-amber)' : item.type === 'partial' ? 'var(--brand)' : 'var(--accent-red)'}`,
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <HiOutlineExclamationCircle style={{ color: item.type === 'extra' ? 'var(--accent-amber)' : 'var(--accent-red)', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>{item.label}</span>
                        </div>
                        <div className="student-due-actions">
                          <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--accent-red)', whiteSpace: 'nowrap' }}>
                            {formatMoney(item.amount)}
                          </span>
                          {canConfirmPayment && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              aria-label={`Xác nhận đã đóng ${item.label}`}
                              disabled={confirmingPayment !== null}
                              onClick={() => confirmPayment(detailStudent, item)}
                            >
                              <HiOutlineCheck aria-hidden="true" />
                              {confirmingPayment === `${detailStudent.id}-${item.key}`
                                ? 'Đang lưu…'
                                : item.type === 'partial' ? 'Xác nhận đóng đủ' : 'Đánh dấu đã đóng'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Total */}
                  <div style={{
                    marginTop: 12, padding: '12px 16px', borderRadius: 'var(--radius-md)',
                    background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>Tổng cộng</span>
                    <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--accent-red)' }}>{formatMoney(total)}</span>
                  </div>
                </>
              )}

              <div className="modal-footer">
                {canConfirmPayment && currentPayment && tuitionStatus(currentPayment) === 'paid' && (
                  <button className="btn btn-danger" disabled={loadingPayments} onClick={() => {
                    setVoidError('');
                    setPaymentToVoid({ ...currentPayment, name: detailStudent.name });
                  }}>
                    Hủy ghi nhận T{currentMonth}
                  </button>
                )}
                <button className="btn btn-primary" onClick={() => { setModal(null); setDetailStudent(null); }}>Đóng</button>
              </div>
            </div>
          </div>
        );
      })()}
      {paymentToVoid && (
        <ConfirmationDialog title="Hủy ghi nhận học phí?" confirmLabel="Hủy ghi nhận" danger busy={voidingPayment} error={voidError} onCancel={() => setPaymentToVoid(null)} onConfirm={voidPayment}>
          Hủy ghi nhận học phí tháng {paymentToVoid.month}/{paymentToVoid.year} của {paymentToVoid.name}.
        </ConfirmationDialog>
      )}
    </div>
  );
}
