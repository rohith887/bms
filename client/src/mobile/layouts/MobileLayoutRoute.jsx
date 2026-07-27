import { Outlet } from 'react-router-dom';
import MobileShell from './MobileShell';
import ProtectedRoute from '../../routes/ProtectedRoute';

export default function MobileLayoutRoute() {
  return (
    <ProtectedRoute>
      <MobileShell />
    </ProtectedRoute>
  );
}
