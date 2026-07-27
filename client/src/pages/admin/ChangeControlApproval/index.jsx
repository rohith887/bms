import { Box, Typography } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';

export default function ChangeControlApproval() {
  const { user, logout } = useAuth();

  return (
      <Box>
        <PageHeader title="Change Control Approval" />
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '40vh' }}>
          <Typography variant="h4" color="text.secondary">Change Control Approval</Typography>
        </Box>
      </Box>
  );
}
