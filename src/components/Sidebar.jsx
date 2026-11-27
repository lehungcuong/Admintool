import { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_COLORS } from '../utils/roles';
import { 
  HiOutlineViewGrid, 
  HiOutlineUserGroup, 
  HiOutlineAcademicCap, 
  HiOutlineBriefcase,
  HiOutlineCalendar,
  HiOutlineClipboardList,
  HiOutlineCash,
  HiOutlineLogout,
  HiOutlineMenu,
  HiOutlineX,
} from 'react-icons/hi';
import './Sidebar.css';

const allNavItems = [
  { path: '/', icon: HiOutlineViewGrid, label: 'Dashboard' },
  { path: '/students', icon: HiOutlineUserGroup, label: 'Học sinh' },
  { path: '/classes', icon: HiOutlineAcademicCap, label: 'Lớp học' },
  { path: '/teachers', icon: HiOutlineBriefcase, label: 'Giáo viên' },
  { path: '/schedule', icon: HiOutlineCalendar, label: 'Lịch học' },
  { path: '/enrollment', icon: HiOutlineClipboardList, label: 'Ghi danh' },
  { path: '/tuition', icon: HiOutlineCash, label: 'Học phí' },
];

export default function Sidebar() {
  const { user, logout, hasAccess, roleLabel } = useAuth();
  const location = useLocation();
  const [openLocation, setOpenLocation] = useState(null);
  const mobileOpen = openLocation === location;
  const menuButton = useRef(null);
  const closeButton = useRef(null);

  function closeMenu() {
    setOpenLocation(null);
    requestAnimationFrame(() => menuButton.current?.focus());
  }

  useEffect(() => {
    if (!mobileOpen) return;

    const focusFrame = requestAnimationFrame(() => closeButton.current?.focus({ preventScroll: true }));
    const mobileViewport = window.matchMedia('(max-width: 768px)');
    function handleResize(event) {
      if (!event.matches) setOpenLocation(null);
    }
    mobileViewport.addEventListener('change', handleResize);
    return () => {
      cancelAnimationFrame(focusFrame);
      mobileViewport.removeEventListener('change', handleResize);
    };
  }, [mobileOpen]);

  const navItems = allNavItems.filter(item => hasAccess(item.path));
  const roleColor = user ? (ROLE_COLORS[user.role] || '#888') : '#888';

  return (
    <>
      {/* Hamburger button — only visible on mobile */}
      <button
        ref={menuButton}
        className="hamburger-btn"
        type="button"
        onClick={() => mobileOpen ? closeMenu() : setOpenLocation(location)}
        aria-expanded={mobileOpen}
        aria-controls="admin-sidebar"
        aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
      >
        {mobileOpen ? <HiOutlineX /> : <HiOutlineMenu />}
      </button>

      {/* Overlay — only visible on mobile when open */}
      {mobileOpen && (
        <div className="sidebar-overlay" onClick={closeMenu} />
      )}

      <aside
        id="admin-sidebar"
        className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}
        onKeyDown={event => {
          if (mobileOpen && event.key === 'Escape') closeMenu();
        }}
      >
        <div className="sidebar-logo">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: '50%', background: '#fff', padding: 2, flexShrink: 0 }} />
          <div className="logo-text">
            <h2>Anh Ngữ Phúc Ngôn</h2>
            <span>Quản lý</span>
          </div>
          {/* Close button inside sidebar on mobile */}
          <button
            ref={closeButton}
            className="sidebar-close-btn"
            type="button"
            onClick={closeMenu}
            aria-label="Đóng điều hướng"
          >
            <HiOutlineX />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={mobileOpen ? closeMenu : undefined}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <item.icon className="nav-icon" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-info">
            <div className="footer-avatar" style={{ 
              background: roleColor + '22', 
              color: roleColor,
            }}>
              {user?.displayName?.charAt(0) || 'U'}
            </div>
            <div>
              <p className="footer-name">{user?.displayName || 'User'}</p>
              <p className="footer-role" style={{ color: roleColor }}>{roleLabel}</p>
            </div>
          </div>
          <button
            className="sidebar-logout-btn"
            onClick={logout}
            title="Đăng xuất"
          >
            <HiOutlineLogout />
          </button>
        </div>
      </aside>
    </>
  );
}
