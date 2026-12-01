import { Link } from 'react-router-dom';
import CenterChat from '../components/CenterChat';
import { HiArrowRight, HiOutlineAcademicCap, HiOutlineBookOpen, HiOutlineCalendar, HiOutlineGift, HiOutlineLogin, HiOutlinePhone, HiOutlineSparkles } from 'react-icons/hi';
import classroom from '../assets/home-classroom-1120.webp';
import smallClassroom from '../assets/home-classroom-640.webp';
import logo from '../assets/home-logo.webp';
import './Home.css';

const zalo = 'https://zalo.me/0964848934';
const programs = [
  { name: 'Pre-starter', icon: HiOutlineSparkles, summary: 'Làm quen với tiếng Anh qua từ vựng, âm thanh và những tình huống gần gũi.' },
  { name: 'Starters · Movers · Flyers', icon: HiOutlineBookOpen, summary: 'Phát triển kỹ năng nghe, nói, đọc và viết theo từng cấp độ.' },
  { name: 'KET', icon: HiOutlineAcademicCap, summary: 'Củng cố nền tảng và làm quen với các dạng bài Cambridge A2 Key.' },
  { name: 'PET', icon: HiOutlineAcademicCap, summary: 'Phát triển kỹ năng tiếng Anh ở trình độ B1 và làm quen với bài thi Cambridge B1 Preliminary.' },
];

export default function Home() {
  return (
    <div className="public-home">
      <header className="public-header">
        <div className="public-container public-header-inner">
          <a href="#trang-chu" className="public-brand"><img src={logo} alt="" width="44" height="44" />Anh Ngữ Phúc Ngôn</a>
          <nav className="public-nav" aria-label="Khám phá trung tâm">
            <a href="#chuong-trinh">Chương trình</a>
            <a href="#khai-giang">Khai giảng</a>
            <a href="#uu-dai">Ưu đãi</a>
          </nav>
          <Link className="public-btn public-btn-outline" to="/login"><HiOutlineLogin aria-hidden="true" /> Đăng nhập</Link>
        </div>
      </header>

      <main id="trang-chu">
        <section className="public-container public-hero" aria-labelledby="public-title">
          <div>
            <p className="public-kicker">Trung tâm Anh Ngữ Phúc Ngôn</p>
            <h1 id="public-title">Học tiếng Anh <em>từ bước đầu tiên</em></h1>
            <p className="public-hero-copy">Khám phá lộ trình từ Pre-starter đến PET và tìm lớp phù hợp với trình độ của con.</p>
            <div className="public-actions">
              <a className="public-btn public-btn-primary" href={zalo} target="_blank" rel="noreferrer">Tư vấn chọn lớp <HiArrowRight aria-hidden="true" /></a>
              <a className="public-btn public-btn-outline" href="#khai-giang">Lịch khai giảng</a>
            </div>
          </div>
          <figure className="public-hero-image">
            <img src={classroom} srcSet={`${smallClassroom} 640w, ${classroom} 1120w`} sizes="(max-width: 760px) 92vw, 50vw" fetchPriority="high" alt="Minh họa giáo viên hướng dẫn học sinh trong giờ tiếng Anh" />
          </figure>
        </section>

        <section id="chuong-trinh" className="public-programs" aria-labelledby="programs-title">
          <div className="public-container">
            <h2 id="programs-title">Chương trình tiếng Anh</h2>
            <div className="public-program-grid">
              {programs.map(({ name, icon, summary }) => {
                const Icon = icon;
                return (
                  <article className="public-program" key={name}>
                    <span className="public-icon"><Icon aria-hidden="true" /></span>
                    <h3>{name}</h3>
                    <p>{summary}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <div className="public-container public-info-grid">
          <section id="khai-giang" className="public-info" aria-labelledby="intake-title">
            <span className="public-icon"><HiOutlineCalendar aria-hidden="true" /></span>
            <h2 id="intake-title">Lịch khai giảng</h2>
            <p>Liên hệ trung tâm để hỏi ngày khai giảng và giờ học của lớp phù hợp.</p>
            <a href={zalo} target="_blank" rel="noreferrer">Hỏi lịch qua Zalo <HiArrowRight aria-hidden="true" /></a>
          </section>
          <section id="uu-dai" className="public-info public-info-accent" aria-labelledby="offer-title">
            <span className="public-icon"><HiOutlineGift aria-hidden="true" /></span>
            <h2 id="offer-title">Ưu đãi học phí</h2>
            <p>Hỏi trung tâm về các ưu đãi đang áp dụng và điều kiện đăng ký.</p>
            <a href={zalo} target="_blank" rel="noreferrer">Hỏi ưu đãi qua Zalo <HiArrowRight aria-hidden="true" /></a>
          </section>
        </div>
      </main>

      <footer className="public-footer">
        <div className="public-container public-footer-inner">
          <div><strong>Trung tâm Anh Ngữ Phúc Ngôn</strong><p>Liên hệ cô Đào Lê Diễm My</p></div>
          <a href="tel:0964848934"><HiOutlinePhone aria-hidden="true" /> 0964 848 934</a>
        </div>
      </footer>
      <CenterChat zalo={zalo} />
    </div>
  );
}
