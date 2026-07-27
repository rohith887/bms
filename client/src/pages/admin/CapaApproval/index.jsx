import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Paper, Button, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import capaService from '../../../services/capaService';

export default function CapaApproval() {
  const { user, logout } = useAuth();
  const { capaId } = useParams();
  const navigate = useNavigate();
  const [capa, setCapa] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    capaService.getCapa(capaId).then((res) => {
      setCapa(res.data?.data?.capa);
    }).catch(() => navigate('/admin/capa/list'));
  }, [capaId]);

  if (!capa) return null;

  return (
      <Box>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <PageHeader title="CAPA Approval" />
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6">{capa.Capa_Number} — {capa.Title}</Typography>
        <Typography sx={{ mt: 2 }}>Status: <strong>{capa.Status}</strong></Typography>
        {capa.Status === 'PENDING_APPROVAL' && (
          <Box sx={{ mt: 2 }}>
            <Typography color="text.secondary">This CAPA is pending approval via the approval request workflow.</Typography>
            <Typography color="text.secondary">Navigate to <strong>Approval Requests</strong> from the sidebar to process this approval.</Typography>
          </Box>
        )}
        <Box sx={{ mt: 2 }}>
          <Button variant="outlined" onClick={() => navigate(`/admin/capa/${capaId}`)}>Back to Detail</Button>
        </Box>
      </Paper>
      </Box>
  );
}
