import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { Permission, STAFF_ROLES, UserRole } from '@/types/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: Permission[];
  allowedRoles?: UserRole[];
  redirectTo?: string;
}

export function ProtectedRoute({ 
  children, 
  requiredPermissions = [], 
  allowedRoles,
  redirectTo = '/login' 
}: ProtectedRouteProps) {
  const { user, isAuthenticated, loading, hasAnyPermission } = useAuth();
  const location = useLocation();

  // Wait for the server session check before deciding where to send the user.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-live="polite">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" aria-hidden="true" />
        <span className="sr-only">Memeriksa sesi…</span>
      </div>
    );
  }

  // Not authenticated - redirect to login
  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check role-based access
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <DeniedRedirect to={homeOf(user.role)} />;
  }

  // Check permission-based access
  if (requiredPermissions.length > 0 && !hasAnyPermission(requiredPermissions)) {
    return <DeniedRedirect to={homeOf(user.role)} />;
  }

  return <>{children}</>;
}

const homeOf = (role: UserRole) => (role === 'guardian' ? '/portal' : role === 'student' ? '/student' : '/dashboard');

/** Sends the user to their home page and says why, instead of a silent redirect. */
function DeniedRedirect({ to }: { to: string }) {
  const location = useLocation();
  useEffect(() => {
    toast.error('Anda tidak memiliki akses ke halaman itu', {
      id: 'access-denied',
      description: `Halaman ${location.pathname} hanya untuk peran tertentu. Anda dialihkan ke beranda akun Anda.`,
    });
  }, [location.pathname]);
  return <Navigate to={to} replace />;
}

// Component to protect admin routes (non-guardian roles)
export function AdminRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute 
      allowedRoles={STAFF_ROLES}
      // Signed-out staff (incl. right after logout or session expiry) go to the staff login, not the parent/student one.
      redirectTo="/login/admin"
    >
      {children}
    </ProtectedRoute>
  );
}

// Component to protect guardian routes
export function GuardianRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['guardian']} redirectTo="/login">
      {children}
    </ProtectedRoute>
  );
}
