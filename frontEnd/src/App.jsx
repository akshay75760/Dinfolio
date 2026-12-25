import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './context/ThemeContext';
import { SyncProvider } from './context/SyncContext';
import { syncEngine } from './offline/SyncEngine';
import { closeActiveDb } from './offline/db';
import apiClient from './api/apiClient';

import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import TodayDashboardPage from './pages/TodayDashboardPage';
import ExpensesPage from './pages/ExpensesPage';
import TargetsPage from './pages/TargetsPage';
import LearningPage from './pages/LearningPage';
import ChartsPage from './pages/ChartsPage';
import TiffinPage from './pages/TiffinPage';
import DuesPage from './pages/DuesPage';
import SavingsPage from './pages/SavingsPage';
import WeeklyReviewPage from './pages/WeeklyReviewPage';
import CalendarPage from './pages/CalendarPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 2, // 2 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function parseJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = parseJwtPayload(token);
  if (!payload || !payload.exp) return true;
  return Date.now() >= payload.exp * 1000;
}

function clearSession() {
  closeActiveDb();
  localStorage.removeItem('dinfolio_token');
  localStorage.removeItem('dinfolio_user');
}

function ProtectedRoute({ children }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('dinfolio_token');

  useEffect(() => {
    let isMounted = true;

    const validateAndRefresh = async () => {
      const currentToken = localStorage.getItem('dinfolio_token');
      if (!currentToken || isTokenExpired(currentToken)) {
        clearSession();
        if (isMounted) navigate('/login', { replace: true });
        return;
      }

      // Skip immediate redundant refresh if token was issued within the last 60 seconds or offline
      const payload = parseJwtPayload(currentToken);
      const issuedAtMs = payload?.iat ? payload.iat * 1000 : 0;
      if (Date.now() - issuedAtMs < 60 * 1000 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        if (payload?.userId) {
          syncEngine.syncNow(payload.userId, { runBackgroundHistory: true });
        }
        return;
      }

      try {
        const res = await apiClient.post('/api/v1/auth/refresh');
        if (res.data?.token) {
          localStorage.setItem('dinfolio_token', res.data.token);
          if (res.data.user) {
            localStorage.setItem('dinfolio_user', JSON.stringify(res.data.user));
            syncEngine.syncNow(res.data.user.id, { runBackgroundHistory: true });
          }
        }
      } catch {
        // 401 is handled by apiClient interceptor; network errors leave valid session intact
      }
    };

    validateAndRefresh();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        validateAndRefresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [navigate]);

  if (!token || isTokenExpired(token)) {
    clearSession();
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SyncProvider>
          <BrowserRouter>
          <ErrorBoundary>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<TodayDashboardPage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="targets" element={<TargetsPage />} />
                <Route path="learning" element={<LearningPage />} />
                <Route path="charts" element={<ChartsPage />} />
                <Route path="tiffin" element={<TiffinPage />} />
                <Route path="dues" element={<DuesPage />} />
                <Route path="savings" element={<SavingsPage />} />
                <Route path="weekly-review" element={<WeeklyReviewPage />} />
                <Route path="calendar" element={<CalendarPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </BrowserRouter>
        </SyncProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
