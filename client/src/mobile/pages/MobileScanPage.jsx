import { useState, useCallback, useRef } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import ImmersiveScanner, { resumeImmersiveScanner } from '../../components/common/ImmersiveScanner';
import useBinScan from '../../hooks/useBinScan';

export default function MobileScanPage() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(true);
  const processingRef = useRef(false);
  const { scanBin, loading } = useBinScan();

  const handleScan = useCallback(async (qrValue) => {
    if (processingRef.current) return;
    processingRef.current = true;
    setScanning(false);
    setError(null);

    try {
      const result = await scanBin(qrValue);
      const binId = result?.binId || result?.Bin_ID;
      if (binId) {
        navigate(`/mobile/bin/${binId}`);
      } else {
        setError('No bin found for this QR code.');
        setScanning(true);
      }
    } catch (err) {
      const msg = err?.response?.data?.error?.message || err.message || 'Scan failed';
      setError(msg);
      // Error overlay shown; user taps Try Again to resume
    } finally {
      processingRef.current = false;
    }
  }, [scanBin, navigate]);

  const handleRetry = useCallback(() => {
    setError(null);
    setScanning(true);
    resumeImmersiveScanner();
  }, []);

  const handleBack = useCallback(() => {
    navigate('/mobile/delegation');
  }, [navigate]);

  return (
    <Box sx={{ position: 'relative', width: '100%', height: '100vh', overflow: 'hidden' }}>
      <ImmersiveScanner
        onScan={handleScan}
        isScanning={scanning}
        onBack={handleBack}
        role="Manager"
        loading={loading}
        error={error && !scanning ? error : null}
        onRetry={handleRetry}
      />
    </Box>
  );
}
