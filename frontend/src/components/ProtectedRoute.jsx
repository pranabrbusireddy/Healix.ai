import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/**
 * ProtectedRoute Component
 * Wraps routes that require authentication
 * Redirects to landing page if not authenticated
 * Optionally checks for specific roles
 */
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, isAuthenticated, loading } = useAuth();
  const { theme } = useTheme();

  // Show loading spinner while checking auth state
  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: theme.bgPrimary }}
      >
        <div className="text-center">
          <svg
            className="animate-spin h-12 w-12 mx-auto mb-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke={theme.accentPrimary}
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill={theme.accentPrimary}
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p style={{ color: theme.textPrimary }}>Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to landing page if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Check role-based access if allowedRoles specified
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ background: theme.bgPrimary }}
      >
        <div
          className="max-w-md w-full p-8 rounded-2xl text-center"
          style={{
            background: theme.name === 'dark'
              ? 'rgba(255, 255, 255, 0.05)'
              : 'rgba(255, 255, 255, 0.9)',
            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
          }}
        >
          <div className="text-6xl mb-4">🚫</div>
          <h2
            className="text-2xl font-bold mb-2"
            style={{ color: theme.textPrimary }}
          >
            Access Denied
          </h2>
          <p
            className="opacity-70 mb-6"
            style={{ color: theme.textPrimary }}
          >
            You do not have permission to access this page.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="px-6 py-3 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
            style={{
              background: theme.accentPrimary,
              color: 'white'
            }}
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  // User is authenticated and has required role
  return children;
}
