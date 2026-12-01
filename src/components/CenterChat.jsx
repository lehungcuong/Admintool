import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineChatAlt2, HiOutlinePaperAirplane, HiOutlineX } from 'react-icons/hi';
import api from '../utils/api';
import { studentPaymentIntent } from '../utils/paymentQuestions.js';
import './CenterChat.css';

const suggestions = ['Có những lớp nào?', 'Lịch khai giảng', 'Học phí bao nhiêu?', 'Có ưu đãi gì?'];

export default function CenterChat({ zalo, getStudentPaymentAnswer, onViewTuition }) {
  const dialog = useRef(null);
  const history = useRef(null);
  const input = useRef(null);
  const nextId = useRef(0);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const questions = getStudentPaymentAnswer ? ['Tôi còn thiếu bao nhiêu học phí?', ...suggestions] : suggestions;

  useEffect(() => {
    const thread = history.current;
    thread.scrollTop = thread.scrollHeight;
  }, [messages, asking]);

  async function ask(value) {
    const text = value.trim();
    if (!text || asking) return;

    setQuestion('');
    setAsking(true);
    const id = ++nextId.current;
    setMessages(current => [...current.slice(-18), { id, question: text }]);
    try {
      const intent = getStudentPaymentAnswer && studentPaymentIntent(text);
      const answer = intent ? getStudentPaymentAnswer(intent) : await api.post('/faq/ask', { question: text });
      setMessages(current => current.map(turn => turn.id === id ? { ...turn, answer } : turn));
    } catch {
      const answer = { text: 'Chưa thể tra cứu lúc này. Phụ huynh có thể thử lại hoặc nhắn Zalo cho cô My.', action: 'contact' };
      setMessages(current => current.map(turn => turn.id === id ? { ...turn, answer } : turn));
    } finally {
      setAsking(false);
    }
  }

  return (
    <>
      <button className="center-chat-launch" type="button" aria-haspopup="dialog" aria-controls="center-chat" onClick={() => dialog.current.showModal()}>
        <HiOutlineChatAlt2 aria-hidden="true" /> Hỏi trung tâm
      </button>
      <dialog id="center-chat" ref={dialog} className="center-chat" aria-labelledby="center-chat-title">
        <div className="center-chat-layout">
          <header>
            <h2 id="center-chat-title">Hỏi trung tâm</h2>
            <button type="button" className="center-chat-close" aria-label="Đóng hỏi đáp" onClick={() => dialog.current.close()}><HiOutlineX aria-hidden="true" /></button>
          </header>
          <div ref={history} className="center-chat-history" role="log" aria-label="Cuộc trò chuyện" aria-live="polite" tabIndex={0}>
            <p className="center-chat-reply">{getStudentPaymentAnswer
              ? 'Chào bạn! Bạn có thể hỏi các khoản còn phải đóng của tài khoản này hoặc thông tin về trung tâm.'
              : 'Chào phụ huynh! Mình có thể giúp tìm thông tin về lớp học, khai giảng, học phí và ưu đãi.'}</p>
            {messages.map(({ id, question: text, answer }) => (
              <div className="center-chat-turn" key={id}>
                <p className="center-chat-question">{text}</p>
                {answer && (
                  <div className="center-chat-reply">
                    <p>{answer.text}</p>
                    {answer.action === 'contact' && <a href={zalo} target="_blank" rel="noreferrer">Nhắn Zalo cho cô My</a>}
                    {answer.action === 'login' && <Link to="/login">Đăng nhập xem học phí</Link>}
                    {answer.action === 'tuition' && <button type="button" className="center-chat-action" onClick={() => { dialog.current.close(); onViewTuition(); }}>Xem mục Học phí</button>}
                    {answer.programSlug && <Link to={`/chuong-trinh/${encodeURIComponent(answer.programSlug)}`}>Xem chương trình và mẫu chứng nhận</Link>}
                  </div>
                )}
              </div>
            ))}
            {asking && <p className="center-chat-searching">Đang tra cứu…</p>}
          </div>
          {messages.length === 0 && (
            <div className="center-chat-suggestions" aria-label="Câu hỏi gợi ý">
              {questions.map(text => <button type="button" key={text} onClick={() => { input.current.focus(); ask(text); }}>{text}</button>)}
            </div>
          )}
          <form onSubmit={event => { event.preventDefault(); ask(question); }}>
            <input ref={input} aria-label="Câu hỏi của phụ huynh" maxLength={280} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Nhập câu hỏi…" />
            <button type="submit" aria-label="Gửi câu hỏi" disabled={asking || !question.trim()}><HiOutlinePaperAirplane aria-hidden="true" /></button>
          </form>
        </div>
      </dialog>
    </>
  );
}
