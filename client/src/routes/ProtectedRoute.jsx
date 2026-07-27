import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import LoadingSpinner from '../components/common/LoadingSpinner';
import routePaths from '../constants/routePaths';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingSpinner fullScreen message="Loading..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.mustChangePassword && location.pathname !== routePaths.CHANGE_PASSWORD) {
    return <Navigate to={routePaths.CHANGE_PASSWORD} replace />;
  }
  if (allowedRoles && user?.role && !allowedRoles.includes(user.role)) {
    const homeByRole = {
      Administrator: '/admin/dashboard',
      Manager: '/manager/dashboard',
      Loader: '/loader/dashboard',
      Unloader: '/unloader/dashboard',
      Cleaner: '/cleaner/dashboard',
      QA_Inspector: '/qa/dashboard',
    };
    return <Navigate to={homeByRole[user.role] || '/login'} replace />;
  }
  return children;
}