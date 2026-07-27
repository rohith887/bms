import { useParams } from 'react-router-dom';
import { Box, Typography, Paper, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';

export default function DeviationApproval() {
  const { user, logout } = useAuth();
  const { deviationId } = useParams();

  return (
      <Box>
        <PageHeader title="Deviation Approval" />
      <Paper sx={{ p: 3 }}>
        <Alert severity="info">
          Deviation #{deviationId} approval is handled via the shared approval workflow.
          Navigate to <strong>Approval Requests</strong> in the sidebar to approve or reject this deviation.
        </Alert>
      </Paper>
      </Box>
  );
}
