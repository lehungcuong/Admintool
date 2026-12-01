import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, matchPath, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components/Toast';
import Sidebar from './components/Sidebar';
const Home = lazy(() => import('./pages/Home'));
const ProgramPages = lazy(() => import('./pages/ProgramPages'));
const Login = lazy(() => import('./pages/Login'));
const StudentTuition = lazy(() => import('./pages/StudentTuition'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Students = lazy(() => import('./pages/Students'));
const Classes = lazy(() => import('./pages/Classes'));
const Tuition = lazy(() => import('./pages/Tuition'));
const Faqs = lazy(() => import('./pages/Faqs'));

function ProtectedRoute({ path, children }) {
  const { hasAccess } = useAuth();
  if (!hasAccess(path)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppContent() {
  const { user, isStudent } = useAuth();
  const location = useLocation();

  if (matchPath('/chuong-trinh/*', location.pathname)) {
    return (
      <Routes>
        <Route path="/chuong-trinh/:slug?" element={<ProgramPages />} />
        <Route path="*" element={<Navigate to="/chuong-trinh" replace />} />
      </Routes>
    );
  }

  // Chưa đăng nhập
  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }
  if (location.pathname === '/login') return <Navigate to="/" replace />;

  // Học sinh → layout riêng
  if (isStudent) {
    return <StudentTuition />;
  }

  // Admin / Teacher / Accountant / Receptionist → layout sidebar
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/students" element={
            <ProtectedRoute path="/students"><Students /></ProtectedRoute>
          } />
          <Route path="/classes" element={
            <ProtectedRoute path="/classes"><Classes /></ProtectedRoute>
          } />
          <Route path="/tuition" element={
            <ProtectedRoute path="/tuition"><Tuition /></ProtectedRoute>
          } />
          <Route path="/faqs" element={
            <ProtectedRoute path="/faqs"><Faqs /></ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';
  return (
    <BrowserRouter basename={basename}>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<p className="app-loading" role="status">Đang tải…</p>}>
            <AppContent />
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
