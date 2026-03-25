import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import BackgroundPaths from './components/ui/BackgroundPaths';
import HomePage from './components/HomePage';
import AuthPage from './components/AuthPage';
import ClinicAdminDashboard from './components/ClinicAdminDashboard';
import DeveloperAdminDashboard from './components/DeveloperAdminDashboard';
import './App.css';

/**
 * Main App Component
 * Routes:
 *   / - Marketing home page
 *   /auth - Sign In / Sign Up
 *   /clinic-admin - Clinic admin dashboard (protected)
 *   /developer-admin - Platform admin dashboard (protected)
 */
function AppContent() {
  return (
    <BrowserRouter>
      <BackgroundPaths />
      <div style={{ position: 'relative', zIndex: 1 }}>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/auth" element={<AuthPage />} />

        {/* Clinic Admin Routes (Protected - org_owner, clinic_admin, staff) */}
        <Route
          path="/clinic-admin"
          element={
            <ProtectedRoute allowedRoles={['org_owner', 'clinic_admin', 'staff']}>
              <ClinicAdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Platform Admin Routes (Protected - platform_admin only) */}
        <Route
          path="/developer-admin"
          element={
            <ProtectedRoute allowedRoles={['platform_admin']}>
              <DeveloperAdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Fallback - redirect to home page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </div>
    </BrowserRouter>
  );
}

/**
 * App Root
 * Wraps application with necessary providers
 */
function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
