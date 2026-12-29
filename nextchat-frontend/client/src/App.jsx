import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import MainPage from './pages/MainPage';

const APP_PATHS = ['/login', '/dashboard', '/chat'];

function getSafeAppPath(pathname) {
  return APP_PATHS.includes(pathname) ? pathname : '/login';
}

function HistoryGuard() {
  const navigate = useNavigate();
  const location = useLocation();
  const lastAppPathRef = useRef(getSafeAppPath(location.pathname));

  useEffect(() => {
    if (APP_PATHS.includes(location.pathname)) {
      lastAppPathRef.current = location.pathname;
    }
  }, [location.pathname]);

  useEffect(() => {
    const current = window.location.pathname + window.location.search + window.location.hash;
    window.history.replaceState({ __nexchat: 'guard' }, '', current);
    window.history.pushState({ __nexchat: 'app' }, '', current);

    const onPopState = (event) => {
      const state = event.state;
      if (state && state.__nexchat === 'guard') {
        const safePath = getSafeAppPath(lastAppPathRef.current);
        window.history.pushState({ __nexchat: 'app' }, '', safePath);
        navigate(safePath);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [navigate]);

  return null;
}

function RootRedirect() {
  return <Navigate to="/login" replace />;
}

function UnknownRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loader-card">
          <div className="brand-mark small">NC</div>
          <div className="loader-spinner" />
          <span>Loading NEXCHAT...</span>
        </div>
      </div>
    );
  }
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <HistoryGuard />
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<MainPage />} />
                <Route path="/chat" element={<MainPage />} />
              </Route>
              <Route path="/app" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<UnknownRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
