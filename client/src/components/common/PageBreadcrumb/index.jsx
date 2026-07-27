import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumbs, Link, Typography } from '@mui/material';
import { ROLE_LABELS } from '../../../constants/roles';
import useAuth from '../../../hooks/useAuth';
import { resolveBreadcrumb } from '../../../constants/breadcrumbRoutes';
import { useBreadcrumbContext } from '../../../contexts/BreadcrumbContext';

export default function PageBreadcrumb() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { entityLabel } = useBreadcrumbContext() || {};
  const params = useParams();

  const config = useMemo(() => {
    return resolveBreadcrumb(location.pathname);
  }, [location.pathname]);

  if (!config || config.hidden) return null;

  const roleLabel = ROLE_LABELS[user?.role] || 'Administrator';

  // Determine the root link destination based on the portal type
  const rootPath = location.pathname.startsWith('/admin/')
    ? '/admin/dashboard'
    : location.pathname.startsWith('/loader/')
      ? '/loader/dashboard'
      : location.pathname.startsWith('/unloader/')
        ? '/unloader/dashboard'
        : location.pathname.startsWith('/cleaner/')
          ? '/cleaner/dashboard'
          : location.pathname.startsWith('/qa/')
            ? '/qa/dashboard'
            : '/admin/dashboard';

  // Build the final label for the current page
  let finalLabel = config.label;
  if (config.dynamic) {
    // Use entity label from context if available, otherwise use the first URL param
    if (entityLabel) {
      finalLabel = entityLabel;
    } else {
      const paramValues = Object.values(params);
      finalLabel = paramValues[0] || '';
    }
    if (config.suffix) {
      finalLabel = finalLabel + config.suffix;
    }
  }

  return (
    <Breadcrumbs separator="›" sx={{ mb: 1 }}>
      <Link
        underline="hover"
        color="text.secondary"
        onClick={() => navigate(rootPath)}
        sx={{ cursor: 'pointer', fontSize: '0.8125rem' }}
      >
        {roleLabel}
      </Link>
      {config.trail.map((segment) => (
        <Typography key={segment} color="text.secondary" sx={{ fontSize: '0.8125rem' }}>
          {segment}
        </Typography>
      ))}
      {finalLabel && (
        <Typography color="text.primary" sx={{ fontSize: '0.8125rem', fontWeight: 600 }}>
          {finalLabel}
        </Typography>
      )}
    </Breadcrumbs>
  );
}
