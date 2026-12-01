import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './context/ThemeContext';

import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import TodayDashboardPage from './pages/TodayDashboardPage';
import ExpensesPage from './pages/ExpensesPage';
import TargetsPage from './pages/TargetsPage';
import LearningPage from './pages/LearningPage';
import ChartsPage from './pages/ChartsPage';
import TiffinPage from './pages/TiffinPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 2, // 2 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('dinfolio_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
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
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
