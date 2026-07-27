import { Outlet } from 'react-router-dom';
import PortalLayout from '../PortalLayout';
import useAuth from '../../../hooks/useAuth';

export default function PortalLayoutRoute() {
  const { user, logout } = useAuth();

  return (
    <PortalLayout user={user} onLogout={logout}>
      <Outlet />
    </PortalLayout>
  );
}
