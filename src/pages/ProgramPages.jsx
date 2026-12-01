import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { HiArrowLeft, HiArrowRight, HiOutlineAcademicCap, HiOutlineCheck, HiOutlineExternalLink, HiOutlineLogin, HiOutlinePrinter } from 'react-icons/hi';
import { useAuth } from '../contexts/AuthContext';
import PublicPrograms from '../components/PublicPrograms';
import logo from '../assets/home-logo.webp';
import { programs } from '../utils/programs.js';
import './Home.css';
import './ProgramPages.css';

const zalo = 'https://zalo.me/0964848934';
const youngLearnerResults = 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/results/young-learners/';

function Certificate({ name }) {
  return (
    <figure className="program-certificate" aria-label={`Mẫu giấy chứng nhận hoàn thành khóa học ${name}`}>
      <div className="program-certificate-inner">
        <img src={logo} alt="" width="58" height="58" />
        <p className="certificate-brand">Trung tâm Anh Ngữ Phúc Ngôn</p>
        <p className="certificate-title">Giấy chứng nhận</p>
        <p className="certificate-label">Mẫu tham khảo</p>
        <p className="certificate-name">[Họ và tên học viên]</p>
        <p>Đã hoàn thành chương trình tiếng Anh</p>
        <p className="certificate-course">{name}</p>
        <div className="certificate-signoff">
          <span>Ngày hoàn thành</span>
          <span>Đại diện trung tâm</span>
        </div>
      </div>
    </figure>
  );
}

function ProgramDetail({ program, next }) {
  const { name, exam, summary, introduction, audience, skills } = program;
  return (
    <>
      <section className="program-detail-hero">
        <div>
          <p className="public-kicker">{exam ? `Cambridge English · ${exam.level}` : 'Tiếng Anh làm quen'}</p>
          <h1>{name}</h1>
          <p className="program-detail-summary">{summary}</p>
          <div className="public-actions">
            <a className="public-btn public-btn-primary" href={zalo} target="_blank" rel="noreferrer">Hỏi lịch lớp {name} <HiArrowRight aria-hidden="true" /></a>
            <a className="public-btn public-btn-outline" href="#mau-chung-nhan">Xem mẫu chứng nhận</a>
          </div>
        </div>
        <aside className="program-audience">
          <HiOutlineAcademicCap aria-hidden="true" />
          <h2>Phù hợp với ai?</h2>
          <p>{audience}</p>
        </aside>
      </section>

      <div className="program-details-grid">
        <section className="program-content" aria-labelledby="program-intro-title">
          <h2 id="program-intro-title">Giới thiệu chương trình</h2>
          <p>{introduction}</p>
          {exam && <a href={exam.url} target="_blank" rel="noreferrer">Kỳ thi {exam.name} tại Cambridge English <HiOutlineExternalLink aria-hidden="true" /></a>}
        </section>
        <section className="program-content" aria-labelledby="program-skills-title">
          <h2 id="program-skills-title">Học viên sẽ luyện gì?</h2>
          <ul className="program-skill-list">
            {skills.map(skill => <li key={skill}><HiOutlineCheck aria-hidden="true" /><span>{skill}</span></li>)}
          </ul>
        </section>
      </div>

      <section id="mau-chung-nhan" className="certificate-section" aria-labelledby="certificate-section-title">
        <div className="certificate-section-header">
          <div>
            <h2 id="certificate-section-title">Mẫu giấy chứng nhận</h2>
            <p>Mẫu tham khảo của Phúc Ngôn dành cho học viên hoàn thành khóa {name}.</p>
          </div>
          <button type="button" className="public-btn public-btn-outline" onClick={() => window.print()}><HiOutlinePrinter aria-hidden="true" /> In / lưu PDF</button>
        </div>
        <Certificate name={name} />
        {exam && <p className="certificate-source">
          {exam.youngLearners
            ? 'Thí sinh hoàn thành bài thi Cambridge sẽ nhận chứng chỉ Cambridge English. Kết quả được thể hiện bằng số khiên ở từng phần thi.'
            : `Thông tin về kết quả và chứng chỉ kỳ thi ${exam.name} được Cambridge English công bố.`}{' '}
          <a href={exam.youngLearners ? youngLearnerResults : exam.url} target="_blank" rel="noreferrer">Xem thông tin chính thức <HiOutlineExternalLink aria-hidden="true" /></a>
        </p>}
      </section>

      <nav className="program-bottom-nav" aria-label="Khám phá chương trình">
        <Link to="/chuong-trinh"><HiArrowLeft aria-hidden="true" /> Tất cả chương trình</Link>
        {next && <Link to={`/chuong-trinh/${next.slug}`}>Tìm hiểu {next.name} <HiArrowRight aria-hidden="true" /></Link>}
      </nav>
    </>
  );
}

export default function ProgramPages() {
  const { slug } = useParams();
  const { hash } = useLocation();
  const { user } = useAuth();
  const page = useRef(null);
  const index = programs.findIndex(program => program.slug === slug);
  const program = programs[index];
  const title = program ? `${program.name} | Anh Ngữ Phúc Ngôn` : 'Chương trình tiếng Anh | Anh Ngữ Phúc Ngôn';

  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => { document.title = previous; };
  }, [title]);

  useEffect(() => {
    page.current.scrollTop = 0;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [slug, hash]);

  return (
    <div ref={page} className="public-home program-page" style={{ '--program-color': program?.color }}>
      <header className="public-header">
        <div className="public-container public-header-inner">
          <Link className="public-brand" to="/"><img src={logo} alt="" width="44" height="44" />Anh Ngữ Phúc Ngôn</Link>
          <Link className="public-btn public-btn-outline" to={user ? '/' : '/login'}><HiOutlineLogin aria-hidden="true" /> {user ? 'Vào tài khoản' : 'Đăng nhập'}</Link>
        </div>
      </header>
      <main className="public-container program-main">
        <nav className="program-breadcrumb" aria-label="Đường dẫn">
          <Link to={program ? '/chuong-trinh' : '/'}><HiArrowLeft aria-hidden="true" /> {program ? 'Tất cả chương trình' : 'Trang chủ'}</Link>
        </nav>
        {program ? <ProgramDetail program={program} next={programs[index + 1]} /> : (
          <section className="program-catalog" aria-labelledby="catalog-title">
            {slug && <p role="status">Không tìm thấy chương trình này. Bạn có thể chọn một chương trình bên dưới.</p>}
            <h1 id="catalog-title">Chương trình tiếng Anh</h1>
            <PublicPrograms />
          </section>
        )}
      </main>
    </div>
  );
}
