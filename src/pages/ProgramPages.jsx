import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { HiArrowLeft, HiArrowRight, HiOutlineAcademicCap, HiOutlineCheck, HiOutlineExternalLink, HiOutlineLogin } from 'react-icons/hi';
import { useAuth } from '../contexts/AuthContext';
import PublicPrograms from '../components/PublicPrograms';
import logo from '../assets/home-logo.webp';
import youngLearnerCertificates from '../assets/cambridge-young-learners-certificates.jpg';
import moversCertificate from '../assets/cambridge-movers-certificate.png';
import keyCertificate from '../assets/cambridge-a2-key-certificate.jpg';
import preliminaryCertificate from '../assets/cambridge-b1-preliminary-certificate.jpg';
import { programs } from '../utils/programs.js';
import './Home.css';
import './ProgramPages.css';

const zalo = 'https://zalo.me/0964848934';
const cambridgeResults = 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/results/';
const certificatePreviews = {
  'young-learners': { src: youngLearnerCertificates, width: 960, height: 300, alt: 'Mẫu chứng chỉ Cambridge English Starters Digital và Flyers' },
  movers: { src: moversCertificate, width: 328, height: 197, alt: 'Ba mẫu chứng chỉ Cambridge English với Movers ở giữa' },
  key: { src: keyCertificate, width: 1008, height: 1432, alt: 'Mẫu chứng chỉ Cambridge English A2 Key' },
  pet: { src: preliminaryCertificate, width: 1009, height: 1435, alt: 'Mẫu chứng chỉ Cambridge English B1 Preliminary' },
};

function CambridgeCertificate({ exam }) {
  const { certificate } = exam;
  const preview = certificatePreviews[certificate.preview];
  return (
    <section id="mau-chung-nhan" className="certificate-section" aria-labelledby="certificate-section-title">
      <div className="certificate-section-header">
        <h2 id="certificate-section-title">Mẫu chứng chỉ Cambridge English</h2>
        <p>{exam.youngLearners
          ? 'Chứng chỉ ghi số khiên cho từng phần thi. Thí sinh hoàn thành bài thi đều nhận được chứng chỉ Cambridge English.'
          : 'Chứng chỉ thể hiện điểm tổng, điểm từng kỹ năng, xếp hạng và trình độ CEFR.'}</p>
      </div>
      <figure className="cambridge-certificate-preview" style={{ maxWidth: preview.height > preview.width ? 440 : preview.width }}>
        <a href={certificate.url} target="_blank" rel="noreferrer">
          <img {...preview} loading="lazy" />
        </a>
        <figcaption>{certificate.caption}</figcaption>
      </figure>
      <div className="certificate-source">
        <div className="public-actions">
          <a className="public-btn public-btn-outline" href={certificate.url} target="_blank" rel="noreferrer">Mở mẫu {exam.name} <HiOutlineExternalLink aria-hidden="true" /></a>
          <a className="certificate-results-link" href={exam.youngLearners ? `${cambridgeResults}young-learners/` : cambridgeResults} target="_blank" rel="noreferrer">Cách đọc kết quả thi <HiOutlineExternalLink aria-hidden="true" /></a>
        </div>
      </div>
    </section>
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
            {exam && <a className="public-btn public-btn-outline" href="#mau-chung-nhan">Xem mẫu chứng chỉ</a>}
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

      {exam && <CambridgeCertificate exam={exam} />}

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
