import { useEffect, useMemo, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { getLevelInfo } from '../utils/data';
import api from '../utils/api';
import { useToast } from '../components/Toast';
import { remainingTuition, tuitionForMonth, tuitionStatus } from '../utils/tuition';
import { feeAppliesToStudent } from '../utils/fees';
import { scheduleClass, scheduleDay, scheduleDayIndex } from '../utils/schedule';

import {
  HiOutlineLibrary, HiOutlineLogout, HiOutlineCheck,
  HiOutlineExclamation, HiOutlineCash, HiOutlinePhone, HiOutlinePencil,
  HiOutlineAcademicCap, HiOutlineCalendar, HiOutlineQrcode,
  HiOutlineClipboard, HiOutlineRefresh, HiOutlineClock,
  HiOutlineBookOpen, HiOutlineLocationMarker, HiOutlineCollection,
} from 'react-icons/hi';
import './StudentTuition.css';

const MONTH_NAMES = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'
];


function RequestState({ requests, loadingText, errorText }) {
  if (requests.some(request => request.loading)) {
    return <p className="empty-state" role="status">{loadingText}</p>;
  }
  const failures = requests.filter(request => request.error);
  return (
    <div className="empty-state">
      <p role="alert">{errorText}</p>
      <button className="btn btn-secondary" onClick={() => (failures.length ? failures : requests).forEach(request => request.refetch())}>Thử lại</button>
    </div>
  );
}

const VN_BANKS = [
  { code: 'mb', name: 'MB Bank', logo: 'https://api.vietqr.io/img/MB.png' },
  { code: 'vcb', name: 'Vietcombank', logo: 'https://api.vietqr.io/img/VCB.png' },
  { code: 'tcb', name: 'Techcombank', logo: 'https://api.vietqr.io/img/TCB.png' },
  { code: 'bidv', name: 'BIDV', logo: 'https://api.vietqr.io/img/BIDV.png' },
  { code: 'icb', name: 'VietinBank', logo: 'https://api.vietqr.io/img/ICB.png' },
  { code: 'acb', name: 'ACB', logo: 'https://api.vietqr.io/img/ACB.png' },
  { code: 'tpb', name: 'TPBank', logo: 'https://api.vietqr.io/img/TPB.png' },
  { code: 'vpb', name: 'VPBank', logo: 'https://api.vietqr.io/img/VPB.png' },
  { code: 'vba', name: 'Agribank', logo: 'https://api.vietqr.io/img/VBA.png' },
  { code: 'hdb', name: 'HDBank', logo: 'https://api.vietqr.io/img/HDB.png' },
  { code: 'ocb', name: 'OCB', logo: 'https://api.vietqr.io/img/OCB.png' },
  { code: 'shb', name: 'SHB', logo: 'https://api.vietqr.io/img/SHB.png' },
  { code: 'vib-2', name: 'VIB', logo: 'https://api.vietqr.io/img/VIB.png' },
  { code: 'lpb', name: 'LPBank', logo: 'https://api.vietqr.io/img/LPB.png' },
  { code: 'shbvn', name: 'Shinhan', logo: 'https://api.vietqr.io/img/SHINHANBANK.png' },
];

export default function StudentTuition() {
  const { user, logout, roleLabel } = useAuth();
  const addToast = useToast();
  const [students, setStudents, profileRequest] = useApi('/students');
  const [payments, , paymentRequest] = useApi('/payments');
  const { refetch: refreshPayments } = paymentRequest;
  const [classes, , classesRequest] = useApi('/classes');
  const [enrollments, , enrollmentsRequest] = useApi('/enrollments');
  const [schedules, , schedulesRequest] = useApi('/schedules');
  const [teachers, , teachersRequest] = useApi('/teachers');
  const [extraFees, , feesRequest] = useApi('/extra-fees');
  const { refetch: refreshFees } = feesRequest;
  const [extraFeePayments, , feePaymentsRequest] = useApi('/extra-fee-payments');
  const { refetch: refreshFeePayments } = feePaymentsRequest;
  const [config, , configRequest] = useApi('/payment-config');
  const paymentConfig = config.bankAccount && config.bankName ? config : null;
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('tuition');
  const [excludedItems, setExcludedItems] = useState([]);
  const [batchResult, setBatchResult] = useState(null);
  const [bankPicker, setBankPicker] = useState(null); // null or { ba, am, addinfo }
  const [phoneDraft, setPhoneDraft] = useState(null);
  const [phoneError, setPhoneError] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const editPhoneButton = useRef(null);
  const tuitionRequests = [paymentRequest, feesRequest, feePaymentsRequest, enrollmentsRequest];
  const scheduleRequests = [classesRequest, enrollmentsRequest, schedulesRequest, teachersRequest];
  const tuitionReady = !tuitionRequests.some(request => request.loading || request.error);

  // Tìm học sinh theo studentId từ JWT
  const student = useMemo(() => {
    if (!user?.studentId) return null;
    return students.find(s => s.id === user.studentId) || null;
  }, [students, user]);

  const myEnrollments = useMemo(() => enrollments.filter(e => e.studentId === student?.id), [enrollments, student]);
  const myExtraFees = useMemo(() => {
    if (!student) return [];
    const classIds = myEnrollments.map(enrollment => enrollment.classId);
    return extraFees.filter(fee => feeAppliesToStudent(fee, student, classIds)).map(fee => {
      const payment = extraFeePayments.find(p => p.feeId === fee.id && p.studentId === student.id);
      return { ...fee, amount: payment?.amount ?? fee.amount, paid: payment?.paid || false };
    });
  }, [extraFees, extraFeePayments, student, myEnrollments]);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  // Tạo danh sách tháng từ enrolledAt đến 3 tháng tới
  const months = useMemo(() => {
    if (!student) return [];
    const result = [];

    const savedDate = new Date(student.enrolledAt || student.createdAt);
    const enrolled = Number.isNaN(savedDate.getTime()) ? new Date(currentYear, currentMonth - 1, 1) : savedDate;
    const enrollMonth = enrolled.getMonth() + 1;
    const enrollYear = enrolled.getFullYear();

    // From enrollment month to current + 3 months ahead
    let y = enrollYear;
    let m = enrollMonth;
    const endY = currentMonth + 3 > 12 ? currentYear + 1 : currentYear;
    const endM = (currentMonth + 3 - 1) % 12 + 1;

    while (y < endY || (y === endY && m <= endM)) {
      const isFuture = y > currentYear || (y === currentYear && m > currentMonth);
      const isCurrent = y === currentYear && m === currentMonth;
      result.push({ month: m, year: y, type: isFuture ? 'future' : isCurrent ? 'current' : 'past' });
      m++;
      if (m > 12) { m = 1; y++; }
    }

    return result;
  }, [student, currentMonth, currentYear]);

  const paymentByMonth = new Map(payments.filter(p => p.studentId === student?.id).map(p => [`${p.month}-${p.year}`, p]));
  const tuitionMonths = months.map(period => {
    const key = `${period.month}-${period.year}`;
    const payment = paymentByMonth.get(key);
    const expected = tuitionForMonth(student, period.month, period.year, paymentConfig?.tuitionAmount);
    return { ...period, key, status: tuitionStatus(payment, expected), remaining: remainingTuition(payment, expected) };
  });
  const dueMonths = tuitionMonths.filter(m => m.type !== 'future' && m.status !== 'paid');
  const paidMonths = tuitionMonths.filter(m => m.type !== 'future' && m.status === 'paid').length;
  const dueFees = myExtraFees.filter(fee => !fee.paid && fee.amount > 0);
  const paidFees = myExtraFees.filter(fee => fee.paid);
  const dueCount = dueMonths.length + dueFees.length;
  const totalDue = dueMonths.reduce((total, period) => total + period.remaining, 0)
    + dueFees.reduce((total, fee) => total + fee.amount, 0);

  const level = student ? getLevelInfo(student.level) : { name: '—', color: '#888' };

  const selectedMonths = dueMonths.filter(period => !excludedItems.includes(period.key));
  const selectedFees = dueFees.filter(fee => !excludedItems.includes(fee.id));
  const selectedCount = selectedMonths.length + selectedFees.length;
  const selectedTotal = selectedMonths.reduce((total, period) => total + period.remaining, 0)
    + selectedFees.reduce((total, fee) => total + fee.amount, 0);
  const singleMonth = selectedCount === 1 && selectedMonths[0];
  const batchKey = selectedMonths.length > 1 || selectedFees.length
    ? JSON.stringify({
      months: selectedMonths.map(({ month, year, remaining }) => ({ month, year, amount: remaining })),
      fees: selectedFees.map(({ id, amount }) => ({ feeId: id, amount })).sort((a, b) => a.feeId.localeCompare(b.feeId)),
    })
    : null;
  const resolvedBatchKey = batchResult?.key;
  const currentBatchResult = batchKey && batchKey === resolvedBatchKey ? batchResult : null;
  const activeBatch = currentBatchResult?.batch;
  const activePayment = activeBatch ?? (singleMonth && {
    code: `EH ${user.username} ${singleMonth.month} ${singleMonth.year}`,
    amount: singleMonth.remaining,
    months: [singleMonth],
    fees: [],
  });
  const canPrepareQR = Boolean(activeTab === 'tuition' && tuitionReady && paymentConfig && student);
  const showTuitionPayment = Boolean(canPrepareQR && activePayment);
  const lastBatch = batchResult?.batch;
  const [batchStatus, , { refetch: refreshBatchStatus }] = useApi(lastBatch ? `/payments/batches/${lastBatch.id}` : null);
  const batchNeedsReview = lastBatch && batchStatus.id === lastBatch.id && batchStatus.reconciliationRequired;
  const qrUrl = paymentConfig && activePayment
    ? `https://qr.sepay.vn/img?acc=${paymentConfig.bankAccount}&bank=${paymentConfig.bankName}&amount=${activePayment.amount}&des=${encodeURIComponent(activePayment.code)}`
    : '';

  useEffect(() => {
    if (!canPrepareQR || !batchKey || batchKey === resolvedBatchKey) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const selected = JSON.parse(batchKey);
      try {
        const batch = await api.post('/payments/batches', {
          months: selected.months.map(({ month, year }) => ({ month, year })),
          feeIds: selected.fees.map(fee => fee.feeId),
        });
        if (cancelled) return;
        const quoted = {
          months: batch.months.map(({ month, year, amount }) => ({ month, year, amount })),
          fees: (batch.fees || []).map(({ feeId, amount }) => ({ feeId, amount })),
        };
        if (JSON.stringify(quoted) !== batchKey) {
          setBatchResult({ key: batchKey, error: 'Số tiền còn thiếu đã thay đổi. Hãy kiểm tra lại các khoản đã chọn.' });
          refreshPayments({ background: true });
          refreshFeePayments({ background: true });
          refreshFees({ background: true });
          return;
        }
        setBatchResult({ key: batchKey, batch });
      } catch (error) {
        if (cancelled) return;
        setBatchResult({ key: batchKey, error: error.message });
        refreshPayments({ background: true });
        refreshFeePayments({ background: true });
        refreshFees({ background: true });
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [canPrepareQR, batchKey, resolvedBatchKey, refreshPayments, refreshFeePayments, refreshFees]);

  useEffect(() => {
    if (activeTab !== 'tuition' || !showTuitionPayment) return;
    const checkPayment = () => {
      if (document.visibilityState !== 'visible') return;
      refreshPayments({ background: true });
      refreshFeePayments({ background: true });
      refreshBatchStatus({ background: true });
    };
    const timer = window.setInterval(checkPayment, 15000);
    document.addEventListener('visibilitychange', checkPayment);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkPayment);
    };
  }, [activeTab, showTuitionPayment, refreshPayments, refreshFeePayments, refreshBatchStatus]);

  function togglePaymentItem(key) {
    setExcludedItems(excluded => excluded.includes(key) ? excluded.filter(item => item !== key) : [...excluded, key]);
    setCopied(false);
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // === Student's enrolled classes & schedule ===
  const myClasses = useMemo(() => {
    const classIds = myEnrollments.map(e => e.classId);
    return classes.filter(c => classIds.includes(c.id));
  }, [classes, myEnrollments]);

  const mySchedule = useMemo(() => {
    const items = schedules.flatMap(schedule => {
      const cls = scheduleClass(schedule, myClasses);
      return cls ? [{ ...schedule, classId: cls.id }] : [];
    });
    return items.sort((a, b) => {
      const dayA = scheduleDayIndex(a.day);
      const dayB = scheduleDayIndex(b.day);
      if (dayA !== dayB) return dayA - dayB;
      return (a.time || '').localeCompare(b.time || '');
    });
  }, [schedules, myClasses]);

  const formatMoney = (v) => new Intl.NumberFormat('vi-VN').format(v) + 'đ';

  const getTeacherName = (teacherId) => {
    const t = teachers.find(t => t.id === teacherId);
    return t?.name || '—';
  };

  function closePhoneEditor() {
    setPhoneDraft(null);
    setPhoneError('');
    editPhoneButton.current?.focus();
  }

  async function savePhone(event) {
    event.preventDefault();
    if (savingPhone) return;
    const phone = phoneDraft.trim();
    if (phone === (student.phone || '')) {
      closePhoneEditor();
      return;
    }

    setPhoneError('');
    setSavingPhone(true);
    try {
      const updated = await api.put(`/students/${student.id}`, { phone });
      setStudents(current => current.map(item => item.id === updated.id ? updated : item));
      closePhoneEditor();
      addToast('Đã cập nhật số điện thoại!');
    } catch (error) {
      setPhoneError(error.message);
    } finally {
      setSavingPhone(false);
    }
  }

  if (!student) {
    return (
      <div className="student-page">
        <header className="student-header">
          <div className="student-header-left">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
            <h2>Anh Ngữ Phúc Ngôn</h2>
          </div>
          <button className="logout-btn" onClick={logout}>
            <HiOutlineLogout /> Đăng xuất
          </button>
        </header>
        <div className="student-body">
          {profileRequest.loading || profileRequest.error ? (
            <RequestState requests={[profileRequest]} loadingText="Đang tải hồ sơ…" errorText="Không thể tải hồ sơ." />
          ) : <div className="empty-state" style={{ marginTop: 80 }}>
            <HiOutlineExclamation style={{ fontSize: '3rem' }} />
            <h3>Không tìm thấy thông tin học sinh</h3>
            <p>Tài khoản chưa được liên kết với hồ sơ học sinh nào.</p>
          </div>}
        </div>
      </div>
    );
  }

  return (
    <div className="student-page">
      {/* Header */}
      <header className="student-header">
        <div className="student-header-left">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <h2>Anh Ngữ Phúc Ngôn</h2>
        </div>
        <div className="student-header-right">
          <div className="student-user-info">
            <div className="name">{user.displayName}</div>
            <div className="role">{roleLabel}</div>
          </div>
          <button className="logout-btn" onClick={logout}>
            <HiOutlineLogout /> Đăng xuất
          </button>
        </div>
      </header>

      <div className="student-body">
        {/* Student Info */}
        <div className="student-info-card">
          <div className="student-avatar-big" style={{
            background: level.color + '22', color: level.color,
          }}>
            {student.name.charAt(0)}
          </div>
          <div className="student-details">
            <h2>{student.name}</h2>
            <div className="student-meta">
              <button
                ref={editPhoneButton}
                type="button"
                className="student-phone-button"
                aria-label={student.phone ? `Sửa số điện thoại ${student.phone}` : 'Thêm số điện thoại'}
                aria-expanded={phoneDraft !== null}
                onClick={() => {
                  if (savingPhone) return;
                  if (phoneDraft !== null) closePhoneEditor();
                  else setPhoneDraft(student.phone || '');
                }}
              >
                <HiOutlinePhone aria-hidden="true" /> {student.phone || 'Thêm số điện thoại'}
                <HiOutlinePencil aria-hidden="true" />
              </button>
              <span><HiOutlineAcademicCap style={{ color: level.color }} /> {level.name}</span>
              {student.dob && <span><HiOutlineCalendar /> {student.dob}</span>}
              {myClasses.length > 0 && <span><HiOutlineBookOpen /> {myClasses.map(c => c.name).join(', ')}</span>}
            </div>
            {phoneDraft !== null && (
              <form className="student-phone-editor" aria-busy={savingPhone} onSubmit={savePhone}>
                <div className="form-group">
                  <label htmlFor="student-phone">Số điện thoại</label>
                  <div className="student-phone-fields">
                    <input
                      id="student-phone"
                      className={`form-input ${phoneError ? 'input-error' : ''}`}
                      type="tel"
                      autoComplete="tel-national"
                      autoFocus
                      value={phoneDraft}
                      readOnly={savingPhone}
                      aria-invalid={Boolean(phoneError)}
                      aria-describedby={phoneError ? 'student-phone-error' : undefined}
                      onChange={event => {
                        setPhoneDraft(event.target.value);
                        setPhoneError('');
                      }}
                    />
                    <button className="btn btn-primary btn-sm" disabled={savingPhone} type="submit">
                      {savingPhone ? 'Đang lưu…' : 'Lưu'}
                    </button>
                    <button className="btn btn-secondary btn-sm" disabled={savingPhone} type="button" onClick={closePhoneEditor}>
                      Hủy
                    </button>
                  </div>
                  {phoneError && <span className="error-text" id="student-phone-error" role="alert">{phoneError}</span>}
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="student-tabs">
          <button
            className={`tab-btn ${activeTab === 'tuition' ? 'active' : ''}`}
            onClick={() => setActiveTab('tuition')}
          >
            <HiOutlineCash /> Học phí
          </button>
          <button
            className={`tab-btn ${activeTab === 'schedule' ? 'active' : ''}`}
            onClick={() => setActiveTab('schedule')}
          >
            <HiOutlineClock /> Lịch học
          </button>
        </div>

        {/* === TAB: Học phí === */}
        {activeTab === 'tuition' && (!tuitionReady ? (
          <RequestState requests={tuitionRequests} loadingText="Đang tải học phí…" errorText="Không thể tải học phí." />
        ) : (
          <>
            {dueCount > 0 && (
              <section className="student-payment-due" aria-labelledby="student-due-title">
                <div>
                  <h3 id="student-due-title">Tổng còn phải đóng</h3>
                  <p>{[
                    dueMonths.length ? `${dueMonths.length} tháng học phí` : '',
                    dueFees.length ? `${dueFees.length} khoản phí phát sinh` : '',
                  ].filter(Boolean).join(' · ')}</p>
                </div>
                <strong>{formatMoney(totalDue)}</strong>
                <fieldset className="student-batch-months">
                  <legend>Chọn khoản muốn đóng</legend>
                  {dueCount > 1 && (
                    <button type="button" className="btn btn-secondary btn-sm student-select-all" onClick={() => {
                      setExcludedItems(selectedCount === dueCount ? [...dueMonths.map(item => item.key), ...dueFees.map(fee => fee.id)] : []);
                      setCopied(false);
                    }}>
                      {selectedCount === dueCount ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                    </button>
                  )}
                  {dueMonths.length > 0 && <p className="student-payment-category">Học phí</p>}
                  {dueMonths.map(period => (
                    <label key={period.key}>
                      <input type="checkbox" checked={!excludedItems.includes(period.key)} onChange={() => togglePaymentItem(period.key)} />
                      <span>{MONTH_NAMES[period.month - 1]}/{period.year}</span>
                      <span>{formatMoney(period.remaining)}</span>
                    </label>
                  ))}
                  {dueFees.length > 0 && <p className="student-payment-category">Phí phát sinh</p>}
                  {dueFees.map(fee => (
                    <label key={fee.id}>
                      <input type="checkbox" checked={!excludedItems.includes(fee.id)} onChange={() => togglePaymentItem(fee.id)} />
                      <span>
                        {fee.name}
                        {fee.description && fee.description !== fee.name && <small>{fee.description}</small>}
                      </span>
                      <span>{formatMoney(fee.amount)}</span>
                    </label>
                  ))}
                  <div className="student-batch-total">
                    <p>{selectedCount ? `Tổng ${selectedCount} khoản đã chọn` : 'Chọn ít nhất một khoản để hiện mã QR.'}</p>
                    {selectedCount > 0 && <strong>{formatMoney(selectedTotal)}</strong>}
                  </div>
                </fieldset>
              </section>
            )}
            {!paymentConfig && selectedCount > 0 && (
              <RequestState requests={[configRequest]} loadingText="Đang tải thông tin thanh toán…" errorText="Không thể tải thông tin thanh toán." />
            )}
            {batchNeedsReview && (
              <p className="tuition-batch-notice" role="alert">Có giao dịch cần đối soát. Liên hệ trung tâm để kiểm tra khoản đã chuyển.</p>
            )}
            <div id="student-tuition-payment" className="student-tuition-payment" hidden={!showTuitionPayment && !(canPrepareQR && batchKey)}>
              {canPrepareQR && batchKey && !activeBatch && (
                currentBatchResult?.error ? (
                  <div className="tuition-qr-feedback">
                    <p role="alert">{currentBatchResult.error}</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBatchResult(null)}>Thử lại</button>
                  </div>
                ) : <p className="tuition-qr-feedback" role="status">Đang tạo mã QR…</p>
              )}
              {showTuitionPayment && (() => {
                return (
                  <div style={{
                    background: 'var(--bg-card)',
                    border: '1px solid rgb(var(--brand-rgb) / 0.2)',
                    borderRadius: 16, overflow: 'hidden',
                    boxShadow: 'var(--shadow-md)',
                  }}>
                    {/* Header */}
                    <div style={{
                      padding: '16px 20px',
                      background: 'var(--bg-card-hover)',
                      borderBottom: '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <HiOutlineQrcode aria-hidden="true" /> Thanh toán các khoản đã chọn
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                          {[
                            ...activePayment.months.map(period => `${MONTH_NAMES[period.month - 1]}/${period.year}`),
                            ...(activePayment.fees?.length ? [`${activePayment.fees.length} khoản phí phát sinh`] : []),
                          ].join(' · ')}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)' }}>{formatMoney(activePayment.amount)}</div>
                        <button type="button" onClick={() => {
                          refreshPayments();
                          refreshFeePayments();
                          refreshFees({ background: true });
                          if (activeBatch) refreshBatchStatus();
                        }}
                          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 3, marginLeft: 'auto' }}>
                          <HiOutlineRefresh /> Kiểm tra
                        </button>
                      </div>
                    </div>

                    <div className="mobile-only student-bank-action">
                      <button type="button" className="btn btn-primary" onClick={() => setBankPicker({
                        ba: paymentConfig.bankAccount, bankId: paymentConfig.bankName.toLowerCase(),
                        am: activePayment.amount, tn: activePayment.code, bn: paymentConfig.beneficiary, tuition: true,
                      })}>
                        <HiOutlineLibrary aria-hidden="true" /> Mở app ngân hàng
                      </button>
                    </div>

                    {/* Body: QR + Info side by side */}
                    <div style={{ padding: '20px', display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center' }}>
                      {/* QR */}
                      <div style={{ textAlign: 'center', flexShrink: 0 }}>
                        <div style={{
                          padding: 8, background: '#fff', borderRadius: 12,
                          boxShadow: 'var(--shadow-sm)',
                          display: 'inline-block',
                        }}>
                          <img src={qrUrl} alt="QR" style={{ width: 160, height: 160, display: 'block', borderRadius: 6 }} />
                        </div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', marginTop: 6 }}>Quét bằng app ngân hàng</div>
                      </div>

                      {/* Bank details */}
                      <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {[
                          { label: 'Ngân hàng', value: paymentConfig.bankName, icon: '🏦' },
                          { label: 'Số TK', value: paymentConfig.bankAccount, icon: '📋' },
                          { label: 'Chủ TK', value: paymentConfig.beneficiary, icon: '👤' },
                        ].map((r, i) => (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: '0.8rem' }}>{r.icon}</span>
                            <div>
                              <div style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 }}>{r.label}</div>
                              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>{r.value}</div>
                            </div>
                          </div>
                        ))}

                        {/* Transfer content */}
                        <div style={{
                          marginTop: 4, padding: '8px 12px', borderRadius: 8,
                          background: 'rgb(var(--brand-rgb) / 0.1)', border: '1px solid rgb(var(--brand-rgb) / 0.2)',
                        }}>
                          <div style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600, marginBottom: 4 }}>
                            Nội dung CK
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--brand)', letterSpacing: 0.5, overflowWrap: 'anywhere' }}>{activePayment.code}</span>
                            <button onClick={() => copyToClipboard(activePayment.code)}
                              style={{
                                background: 'var(--bg-secondary)', border: 'none', color: 'var(--brand)',
                                cursor: 'pointer', padding: '4px 10px', borderRadius: 6,
                                fontSize: '0.72rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3,
                                transition: 'all 0.2s',
                              }}>
                              <HiOutlineClipboard aria-hidden="true" /> {copied ? 'Đã chép' : 'Sao chép'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '0 20px 14px' }}>
                      Chuyển đúng số tiền và giữ nguyên nội dung để hệ thống tự động xác nhận.
                    </div>
                  </div>
                );
              })()}

            </div>

            {/* Summary */}
            <div className="student-summary">
              <div className="summary-item" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 'var(--radius-md)' }}>
                <HiOutlineCheck className="icon" style={{ color: 'var(--accent-green)' }} />
                <div>
                  <div className="count" style={{ color: 'var(--accent-green)' }}>{paidMonths}</div>
                  <div className="text" style={{ color: 'var(--text-muted)' }}>Tháng đã đóng</div>
                </div>
              </div>
              <div className={`summary-item ${dueMonths.length ? 'student-summary-overdue' : 'student-summary-neutral'}`}>
                <HiOutlineExclamation className="icon" />
                <div>
                  <div className="count">{dueMonths.length}</div>
                  <div className="text" style={{ color: 'var(--text-muted)' }}>Tháng còn phải đóng</div>
                </div>
              </div>
              {!dueMonths.length && <div className="summary-item" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <HiOutlineCash className="icon" style={{ color: 'var(--brand)' }} />
                <div>
                  <div className="count" style={{ color: 'var(--brand)' }}>{formatMoney(tuitionForMonth(student, currentMonth, currentYear, paymentConfig?.tuitionAmount))}</div>
                  <div className="text" style={{ color: 'var(--text-muted)' }}>Học phí tháng này</div>
                </div>
              </div>}
            </div>

            {!dueCount && (
              <div style={{
                background: 'rgba(34,197,94,0.08)',
                border: '1px solid rgba(34,197,94,0.2)', borderRadius: 16,
                padding: '24px', textAlign: 'center',
              }}>
                <div style={{ fontSize: '2rem', marginBottom: 8 }}>✓</div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--accent-green)' }}>Đã thanh toán đủ các khoản</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>Cảm ơn bạn đã đóng đầy đủ.</div>
              </div>
            )}

            {paidFees.length > 0 && (
              <div className="schedule-section paid-fees">
                <h3><HiOutlineCollection /> Phí phát sinh đã đóng</h3>
                {paidFees.map(fee => (
                  <div key={fee.id} className="paid-fee-row">
                    <span>{fee.name}</span>
                    <strong>{formatMoney(fee.amount)}</strong>
                  </div>
                ))}
              </div>
            )}
            {/* Payment Timeline */}
            <div className="payment-timeline">
              <h3><HiOutlineCalendar /> Tiến trình học phí</h3>
              <div className="months-grid">
                {tuitionMonths.map(m => {
                  const isFuture = m.type === 'future';
                  const cls = isFuture ? 'future' : m.status;

                  return (
                    <div key={`${m.month}-${m.year}`} className={`month-cell ${cls}`}>
                      <div className="month-name">
                        {MONTH_NAMES[m.month - 1]} {m.year !== currentYear ? m.year : ''}
                      </div>
                      <div className="month-status">
                        {isFuture ? (
                          <>— Chưa đến</>
                        ) : m.status === 'paid' ? (
                          <><HiOutlineCheck /> Đã đóng đủ</>
                        ) : m.status === 'partial' ? (
                          <>Đóng một phần · còn {formatMoney(m.remaining)}</>
                        ) : (
                          <><HiOutlineExclamation /> Chưa đóng</>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </>
        ))}

        {/* === TAB: Lịch học === */}
        {activeTab === 'schedule' && (scheduleRequests.some(request => request.loading || request.error) ? (
          <RequestState requests={scheduleRequests} loadingText="Đang tải lịch học…" errorText="Không thể tải lịch học." />
        ) : (
          <>
            {myClasses.length === 0 ? (
              <div className="empty-state" style={{ marginTop: 40 }}>
                <HiOutlineBookOpen style={{ fontSize: '2.5rem' }} />
                <h3>Chưa đăng ký lớp</h3>
                <p>Bạn chưa được ghi danh vào lớp nào. Liên hệ trung tâm để được hỗ trợ.</p>
              </div>
            ) : (
              <>
                {/* My Classes */}
                <div className="schedule-section">
                  <h3><HiOutlineBookOpen /> Lớp đang học</h3>
                  <div className="class-cards">
                    {myClasses.map(cls => {
                      const clsLevel = getLevelInfo(cls.level);
                      return (
                        <div key={cls.id} className="class-card">
                          <div className="class-card-header">
                            <span className={`badge badge-${cls.level}`}>{clsLevel.name}</span>
                            <span className="class-name">{cls.name}</span>
                          </div>
                          <div className="class-card-body">
                            <div className="class-detail">
                              <HiOutlineAcademicCap /> GV: {getTeacherName(cls.teacherId)}
                            </div>
                            {cls.room && (
                              <div className="class-detail">
                                <HiOutlineLocationMarker /> Phòng: {cls.room}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Weekly Schedule */}
                <div className="schedule-section">
                  <h3><HiOutlineClock /> Lịch học trong tuần</h3>
                  {mySchedule.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Chưa có lịch học nào được thiết lập cho lớp của bạn.</p>
                  ) : (
                    <div className="stu-schedule-grid">
                      {mySchedule.map((sch, i) => {
                        const cls = classes.find(c => c.id === sch.classId);
                        return (
                          <div key={i} className="stu-schedule-item">
                            <div className="stu-schedule-day">{scheduleDay(sch.day)}</div>
                            <div className="stu-schedule-info">
                              <div className="stu-schedule-time">{sch.time || '—'}</div>
                              <div className="stu-schedule-class">{cls?.name || '—'}</div>
                              {sch.room && <div className="stu-schedule-room"><HiOutlineLocationMarker /> {sch.room}</div>}
                              <div className="stu-schedule-teacher"><HiOutlineAcademicCap /> {getTeacherName(cls?.teacherId)}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        ))}
      </div>

      {/* Contact footer */}
      <div style={{
        textAlign: 'center', padding: '20px 24px', marginTop: 32,
        borderTop: '1px solid var(--border-color)',
      }}>
        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 8 }}>
          Cần hỗ trợ kỹ thuật hoặc có thắc mắc?
        </div>
        <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 600, marginBottom: 10 }}>
          Liên hệ Cô Đào Lê Diễm My
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <a href="tel:0964848934" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '8px 16px', borderRadius: 20,
            background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)',
            color: 'var(--accent-green)', fontSize: '0.82rem', fontWeight: 600,
            textDecoration: 'none', transition: 'all 0.2s',
          }}>
            📞 0964 848 934
          </a>
          <a href="https://zalo.me/0964848934" target="_blank" rel="noopener noreferrer" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '8px 16px', borderRadius: 20,
            background: 'rgb(var(--brand-rgb) / 0.1)', border: '1px solid rgb(var(--brand-rgb) / 0.2)',
            color: 'var(--brand)', fontSize: '0.82rem', fontWeight: 600,
            textDecoration: 'none', transition: 'all 0.2s',
          }}>
            💬 Nhắn Zalo
          </a>
        </div>
      </div>

      {/* Bank Picker Modal */}
      {bankPicker && (!bankPicker.tuition || (showTuitionPayment && activePayment.code === bankPicker.tn)) && (
        <div onClick={() => setBankPicker(null)} style={{
          position: 'fixed', inset: 0, background: 'var(--overlay)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          zIndex: 9999, padding: '0 0 0',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--bg-secondary)',
            borderRadius: '20px 20px 0 0', width: '100%', maxWidth: 420,
            maxHeight: '80vh', overflow: 'auto',
            boxShadow: '0 -8px 40px rgb(15 23 42 / 0.16)',
            animation: 'slideUp 0.3s ease',
          }}>
            {/* Handle bar */}
            <div style={{ textAlign: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)', margin: '0 auto' }} />
            </div>

            <div style={{ padding: '8px 20px 12px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)', fontWeight: 700 }}>Chọn ngân hàng của bạn</h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Chọn app ngân hàng bạn muốn mở để thanh toán
              </p>
            </div>

            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
              padding: '4px 16px 24px',
            }}>
              {VN_BANKS.map(bank => (
                <a
                  key={bank.code}
                  href={`https://dl.vietqr.io/pay?app=${bank.code}&ba=${bankPicker.ba}@${bankPicker.bankId}&am=${bankPicker.am}&tn=${encodeURIComponent(bankPicker.tn)}&bn=${encodeURIComponent(bankPicker.bn)}`}
                  target="_blank" rel="noopener noreferrer"
                  onClick={() => setBankPicker(null)}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                    padding: '14px 6px', borderRadius: 12,
                    background: 'var(--bg-glass)', border: '1px solid var(--border-color)',
                    textDecoration: 'none', cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <div className="bank-picker-logo" aria-hidden="true">
                    <HiOutlineLibrary />
                    <img src={bank.logo} alt="" onError={event => { event.currentTarget.hidden = true; }} />
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-primary)', textAlign: 'center' }}>
                    {bank.name}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
