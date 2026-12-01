import { Link } from 'react-router-dom';
import { HiArrowRight, HiOutlineAcademicCap, HiOutlineBookOpen } from 'react-icons/hi';
import { programs } from '../utils/programs.js';

export default function PublicPrograms() {
  return (
    <>
      <p className="public-program-intro">Pre-starter là bước làm quen tại Phúc Ngôn. Starters, Movers và Flyers thuộc nhóm Cambridge English dành cho trẻ em. KET và PET lần lượt hướng tới Cambridge A2 Key và B1 Preliminary.</p>
      <div className="public-program-grid">
        {programs.map(({ slug, name, color, exam, summary }) => (
          <article className="public-program" style={{ '--program-color': color }} key={slug}>
            <Link to={`/chuong-trinh/${slug}`} aria-labelledby={`program-card-${slug}`}>
              <span className="public-icon">{exam ? <HiOutlineAcademicCap aria-hidden="true" /> : <HiOutlineBookOpen aria-hidden="true" />}</span>
              <h3 id={`program-card-${slug}`}>{name}</h3>
              <span className="public-program-qualification">{exam ? `Cambridge ${exam.name}` : 'Tiếng Anh làm quen'}</span>
              <p>{summary}</p>
              <span className="public-program-link">Xem chương trình <HiArrowRight aria-hidden="true" /></span>
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}
