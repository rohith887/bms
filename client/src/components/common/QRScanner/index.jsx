import { useState, useEffect, useRef, useCallback } from 'react';
import { Box, TextField, Button, Typography, Paper, Alert } from '@mui/material';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import KeyboardIcon from '@mui/icons-material/Keyboard';

const ERROR_LABELS = {
  NotAllowedError: 'Camera permission was denied. Allow camera access in your browser settings and reload the page.',
  NotFoundError: 'No camera was found on this device. Connect a camera or use manual entry.',
  NotReadableError: 'Camera is already in use by another application. Close other apps using the camera and try again.',
  SecurityError: 'Camera access is blocked by browser security policy. Access the site via HTTPS or localhost.',
  OverconstrainedError: 'The requested camera mode is not available on this device.',
  NotSupportedError: 'Camera is not supported by this browser. Use Chrome or Edge on Android.',
  AbortError: 'Camera access was aborted. Try again.',
  InvalidStateError: 'Camera is in an invalid state. Try reloading the page.',
  TypeError: 'A camera configuration parameter was invalid.',
};

function formatError(err) {
  const name = err?.name || 'UnknownError';
  const label = ERROR_LABELS[name] || `Camera error: ${err?.message || String(err)}`;
  return { name, label };
}

// Module-level singleton — guarantees only ONE Html5Qrcode instance exists
let _activeScanner = null;
let _startInFlight = false;

async function destroyActiveScanner() {
  if (_activeScanner) {
    try {
      const state = _activeScanner.getState?.();
      if (state === 2 || state === 3) { await _activeScanner.stop(); }
      _activeScanner.clear();
    } catch { /* ignore cleanup errors */ }
    _activeScanner = null;
  }
}

export default function QRScanner({ onScan, isScanning = true }) {
  const [manualValue, setManualValue] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [errorName, setErrorName] = useState(null);
  const mountedRef = useRef(true);
  const processingRef = useRef(false);
  const startIdRef = useRef(0);

  const startCamera = useCallback(async () => {
    const myId = ++startIdRef.current;
    processingRef.current = false;
    await destroyActiveScanner();
    if (!mountedRef.current || myId !== startIdRef.current) { return; }
    if (_startInFlight) { return; }
    _startInFlight = true;
    setCameraError(null);
    setErrorName(null);

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('getUserMedia is not available.', 'NotSupportedError');
      if (!window.isSecureContext) throw new DOMException('Camera requires HTTPS or localhost.', 'SecurityError');

      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach(t => t.stop());
      if (!mountedRef.current || myId !== startIdRef.current) { return; }

      const { Html5Qrcode } = await import('html5-qrcode');
      if (!mountedRef.current || myId !== startIdRef.current) { return; }

      let config;
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (!mountedRef.current || myId !== startIdRef.current) { return; }
        if (cameras.length === 0) throw new DOMException('No camera found.', 'NotFoundError');
        const rear = cameras.find(c => /back|rear|environment/i.test(c.label));
        config = (rear || cameras[0]).id;
      } catch (camErr) { config = { facingMode: 'environment' }; }

      if (!mountedRef.current || myId !== startIdRef.current) { return; }

      const scanner = new Html5Qrcode('qr-reader');
      _activeScanner = scanner;

      await scanner.start(config, { fps: 15, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0, disableFlip: false },
        (decodedText) => {
          if (decodedText && isScanning && !processingRef.current && mountedRef.current) {
            processingRef.current = true;
            Promise.resolve(onScan(decodedText)).finally(() => { if (mountedRef.current) processingRef.current = false; });
          }
        },
        () => {}
      );
    } catch (err) {
      if (!mountedRef.current || myId !== startIdRef.current) { return; }
      const { name, label } = formatError(err);
      setErrorName(name);
      setCameraError(label);
      setShowManual(true);
    } finally {
      _startInFlight = false;
    }
  }, [onScan, isScanning]);

  useEffect(() => {
    mountedRef.current = true;
    if (isScanning) startCamera();
    return () => {
      mountedRef.current = false; startIdRef.current++; destroyActiveScanner();
    };
  }, [isScanning]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleManualSubmit = (e) => { e.preventDefault(); if (manualValue.trim()) { onScan(manualValue.trim()); setManualValue(''); } };

  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <QrCodeScannerIcon color="primary" />
        <Typography variant="h6" sx={{ flexGrow: 1 }}>Scan Bin QR Code</Typography>
      </Box>
      {errorName && (
        <Alert severity="warning" sx={{ mb: 1.5, fontSize: '0.8125rem' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>{errorName}</Typography>
          {cameraError}
        </Alert>
      )}
      <Box id="qr-reader" sx={{ width: '100%', maxWidth: 320, mx: 'auto', mb: 2, minHeight: cameraError ? 0 : 240, '& video': { borderRadius: 1 } }} />
      {!showManual ? (
        <Button fullWidth variant="outlined" startIcon={<KeyboardIcon />} onClick={() => setShowManual(true)} sx={{ minHeight: 48 }}>Enter QR Code Manually</Button>
      ) : (
        <Box component="form" onSubmit={handleManualSubmit} sx={{ display: 'flex', gap: 1 }}>
          <TextField fullWidth size="medium" placeholder="Paste or type QR code value" value={manualValue} onChange={(e) => setManualValue(e.target.value)} autoFocus />
          <Button type="submit" variant="contained" disabled={!manualValue.trim()} sx={{ minWidth: 80, minHeight: 56 }}>Scan</Button>
        </Box>
      )}
    </Paper>
  );
}
