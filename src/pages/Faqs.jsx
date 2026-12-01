import { useState } from 'react';
import { HiOutlinePencil, HiOutlinePlus } from 'react-icons/hi';
import { useApi } from '../hooks/useApi';
import { useToast } from '../components/Toast';
import api from '../utils/api';
import './Faqs.css';

const draft = { question: '', answer: '', aliases: [], published: false };

export default function Faqs() {
  const [entries, setEntries, { loading, error, refetch }] = useApi('/faqs');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const addToast = useToast();

  function edit(entry) {
    setSaveError('');
    setForm({ ...entry, aliasText: entry.aliases.join('\n') });
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const { id, question, answer, aliasText, published } = form;
    const payload = { question, answer, aliases: aliasText.split('\n').map(line => line.trim()).filter(Boolean), published };
    setSaving(true);
    setSaveError('');
    try {
      const saved = id ? await api.put(`/faqs/${id}`, payload) : await api.post('/faqs', payload);
      setEntries(current => [saved, ...current.filter(entry => entry.id !== saved.id)]);
      addToast(saved.published ? 'Đã công bố câu trả lời' : 'Đã lưu bản nháp');
      setForm(null);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="faq-admin">
      <div className="page-header">
        <h1>Hỏi đáp</h1>
        <p>Quản lý câu trả lời cho phụ huynh trên trang chủ.</p>
      </div>
      <div className="toolbar">
        <button type="button" className="btn btn-primary" onClick={() => edit(draft)} disabled={loading || Boolean(error) || Boolean(form)}><HiOutlinePlus aria-hidden="true" /> Thêm câu hỏi</button>
      </div>
      {loading && <p role="status">Đang tải câu hỏi…</p>}
      {error && <p role="alert">Không tải được câu hỏi. <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()}>Thử lại</button></p>}
      {form && (
        <form className="chart-container faq-editor" onSubmit={save}>
          <h2>{form.id ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}</h2>
          <fieldset disabled={saving}>
            <label htmlFor="faq-question">Câu hỏi</label>
            <input className="form-input" id="faq-question" required maxLength={180} value={form.question} onChange={event => setForm({ ...form, question: event.target.value })} />
            <label htmlFor="faq-answer">Câu trả lời</label>
            <textarea className="form-input" id="faq-answer" required maxLength={2000} rows={5} value={form.answer} onChange={event => setForm({ ...form, answer: event.target.value })} />
            <label htmlFor="faq-aliases">Cách hỏi khác (tuỳ chọn)</label>
            <textarea className="form-input" id="faq-aliases" rows={3} maxLength={2172} placeholder="Mỗi cách hỏi một dòng" value={form.aliasText} onChange={event => setForm({ ...form, aliasText: event.target.value })} />
            <label className="faq-publish"><input type="checkbox" checked={form.published} onChange={event => setForm({ ...form, published: event.target.checked })} /> Công bố cho phụ huynh</label>
            {saveError && <p className="error-text" role="alert">{saveError}</p>}
            <div className="faq-editor-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Hủy</button>
              <button type="submit" className="btn btn-primary">{saving ? 'Đang lưu…' : 'Lưu câu hỏi'}</button>
            </div>
          </fieldset>
        </form>
      )}
      {!loading && !error && entries.length === 0 && <p>Chưa có câu hỏi do trung tâm soạn. Chatbot có sẵn câu trả lời về chương trình học và cách liên hệ.</p>}
      <div className="faq-entry-list">
        {entries.map(entry => (
          <article className="chart-container faq-entry" key={entry.id}>
            <div>
              <span className={`badge ${entry.published ? 'payment-status-paid' : ''}`}>{entry.published ? 'Đã công bố' : 'Bản nháp'}</span>
              <h3>{entry.question}</h3>
              <p>{entry.answer}</p>
            </div>
            <button className="btn btn-secondary btn-sm" type="button" aria-label={`Sửa: ${entry.question}`} disabled={Boolean(form)} onClick={() => edit(entry)}><HiOutlinePencil aria-hidden="true" /> Sửa</button>
          </article>
        ))}
      </div>
    </div>
  );
}
