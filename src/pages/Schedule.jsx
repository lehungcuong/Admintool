import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import api from '../utils/api';
import { useToast } from '../components/Toast';
import { DAYS, TIME_SLOTS, CLASS_LEVELS } from '../utils/data';
import { scheduleClass, scheduleDay } from '../utils/schedule';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineLocationMarker } from 'react-icons/hi';

export default function Schedule() {
  const [scheduleData, , { loading, error, refetch }] = useApi('/schedules');
  const [classes] = useApi('/classes');
  const [filterLevel, setFilterLevel] = useState('all');
  const [modal, setModal] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const addToast = useToast();

  const [form, setForm] = useState({ classId: '', day: 'Thứ 2', time: '08:00', room: '' });
  const selectedClass = classes.find(cls => cls.id === form.classId);

  const filtered = filterLevel === 'all'
    ? scheduleData
    : scheduleData.filter(s => s.level === filterLevel);

  const getItems = (day, time) => filtered.filter(s => scheduleDay(s.day) === day && s.time === time);

  const openAdd = (day, time) => {
    setForm({ classId: '', day: day || 'Thứ 2', time: time || '08:00', room: '' });
    setModal('add');
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({ classId: scheduleClass(item, classes)?.id || '', day: scheduleDay(item.day), time: item.time, room: item.room || '' });
    setModal('edit');
  };

  const openDelete = (item) => {
    setEditingItem(item);
    setModal('delete');
  };

  const handleSave = async () => {
    if (!selectedClass) return;
    const payload = { ...form, className: selectedClass.name, level: selectedClass.level };
    try {
      if (modal === 'add') {
        await api.post('/schedules', payload);
        addToast('Thêm lịch học thành công!');
      } else {
        await api.put(`/schedules/${editingItem.id}`, payload);
        addToast('Cập nhật lịch học thành công!');
      }
      setModal(null);
      refetch();
    } catch (err) { addToast('Lỗi: ' + err.message, 'error'); }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/schedules/${editingItem.id}`);
      addToast('Đã xoá lịch học!', 'info');
      setModal(null);
      refetch();
    } catch (err) { addToast('Lỗi: ' + err.message, 'error'); }
  };

  function renderSlot(item, showTime = false) {
    return (
      <div key={item.id} className={`schedule-item schedule-slot ${item.level}`}>
        {showTime && <time className="schedule-slot-time">{item.time}</time>}
        <div className="schedule-slot-info">
          <div className="schedule-slot-name">{item.className}</div>
          {item.room && <div className="schedule-slot-room"><HiOutlineLocationMarker aria-hidden="true" />{item.room}</div>}
        </div>
        <div className="schedule-slot-actions">
          <button type="button" className="btn-icon" onClick={() => openEdit(item)} aria-label={`Sửa lịch ${item.className} ${item.time}`} title="Sửa">
            <HiOutlinePencil aria-hidden="true" />
          </button>
          <button type="button" className="btn-icon schedule-delete" onClick={() => openDelete(item)} aria-label={`Xóa lịch ${item.className} ${item.time}`} title="Xoá">
            <HiOutlineTrash aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <h1>Lịch học</h1>
        <p>Thời khoá biểu các lớp trong tuần</p>
      </div>

      <div className="toolbar">
        <div className="tabs">
          <button className={`tab ${filterLevel === 'all' ? 'active' : ''}`} onClick={() => setFilterLevel('all')}>Tất cả</button>
          {CLASS_LEVELS.map(l => (
            <button key={l.id} className={`tab ${filterLevel === l.id ? 'active' : ''}`} onClick={() => setFilterLevel(l.id)}>
              <span className={`level-dot level-dot-${l.id}`}></span> {l.name}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => openAdd()}>
          <HiOutlinePlus /> Thêm lịch
        </button>
      </div>

      {loading ? <p role="status">Đang tải lịch học…</p> : error ? (
        <div className="toolbar">
          <p role="alert">Không thể tải lịch học.</p>
          <button type="button" className="btn btn-secondary" onClick={refetch}>Thử lại</button>
        </div>
      ) : <>
        <div className="schedule-grid schedule-week-desktop animate-fadeIn" role="region" aria-label="Thời khoá biểu" tabIndex={0}>
          {/* Header */}
          <div className="schedule-header" style={{ fontWeight: 700 }}>⏰</div>
          {DAYS.map(day => (
            <div key={day} className="schedule-header">{day}</div>
          ))}

          {/* Rows */}
          {TIME_SLOTS.map(time => (
            <div key={`row-${time}`} style={{ display: 'contents' }}>
              <div className="schedule-time">{time}</div>
              {DAYS.map(day => {
                const items = getItems(day, time);
                return (
                  <div
                    key={`${day}-${time}`}
                    className="schedule-cell"
                    onDoubleClick={event => { if (!event.target.closest('.schedule-slot')) openAdd(day, time); }}
                    title="Nhấp đúp để thêm lịch"
                    style={{ cursor: 'cell' }}
                  >
                    {items.map(item => renderSlot(item))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="schedule-days-mobile" role="region" aria-label="Lịch học theo ngày">
          {DAYS.map(day => {
            const slots = filtered.filter(item => scheduleDay(item.day) === day).sort((a, b) => a.time.localeCompare(b.time));
            return (
              <section className="schedule-day-card" key={day}>
                <div className="schedule-day-heading">
                  <h2>{day}</h2>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAdd(day)} aria-label={`Thêm lịch ${day}`}>
                    <HiOutlinePlus aria-hidden="true" /> Thêm
                  </button>
                </div>
                {slots.length ? slots.map(item => renderSlot(item, true)) : <p className="schedule-day-empty">Chưa có lịch</p>}
              </section>
            );
          })}
        </div>
      </>}

      {/* Legend */}
      <div style={{
        display: 'flex', gap: 16, marginTop: 16, padding: '12px 16px',
        background: 'var(--bg-card)', borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-color)', flexWrap: 'wrap',
        alignItems: 'center'
      }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Chú thích:</span>
        {CLASS_LEVELS.map(l => (
          <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}>
            <span className={`level-dot level-dot-${l.id}`}></span>
            <span style={{ color: 'var(--text-secondary)' }}>{l.name}</span>
          </div>
        ))}
        <span className="schedule-week-hint">Nhấp đúp vào ô trống để thêm lịch</span>
      </div>

      {/* Add/Edit Modal */}
      {(modal === 'add' || modal === 'edit') && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>{modal === 'add' ? 'Thêm lịch học' : 'Chỉnh sửa lịch học'}</h2>
              <button className="btn-icon" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="form-group">
              <label htmlFor="schedule-class">Lớp học *</label>
              <select id="schedule-class" className="form-select" value={form.classId} onChange={e => {
                const cls = classes.find(item => item.id === e.target.value);
                setForm({ ...form, classId: e.target.value, room: cls?.room || '' });
              }}>
                <option value="">Chọn lớp</option>
                {classes.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="schedule-room">Phòng học</label>
              <input id="schedule-room" className="form-input" placeholder="VD: S201" value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label htmlFor="schedule-day">Ngày</label>
                <select id="schedule-day" className="form-select" value={form.day} onChange={e => setForm({ ...form, day: e.target.value })}>
                  {DAYS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="schedule-time">Giờ</label>
                <select id="schedule-time" className="form-select" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })}>
                  {TIME_SLOTS.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Huỷ</button>
              <button className="btn btn-primary" disabled={!selectedClass} onClick={handleSave}>{modal === 'add' ? 'Thêm' : 'Cập nhật'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {modal === 'delete' && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal-content" style={{ maxWidth: 400 }}>
            <div className="confirm-dialog">
              <h2 style={{ marginBottom: 16 }}>Xác nhận xoá</h2>
              <p>Bạn có chắc muốn xoá lịch <strong>{editingItem?.className}</strong> ({editingItem?.day} - {editingItem?.time})?</p>
              <div className="actions">
                <button className="btn btn-secondary" onClick={() => setModal(null)}>Huỷ</button>
                <button className="btn btn-danger" onClick={handleDelete}>Xoá</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
