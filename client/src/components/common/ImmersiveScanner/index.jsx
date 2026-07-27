/**
 * ImmersiveScanner
 *
 * Single shared QR scanner experience for the entire PBLMS platform.
 * Used by: Loader, Unloader, Cleaner, QA Inspector, Manager Mobile.
 *
 * Renders a fullscreen camera feed with:
 *  - animated scan frame (white rounded square + sweeping scan line)
 *  - dark vignette overlay around the scan zone
 *  - back button (top-left, below the application header)
 *  - role label chip (top-right)
 *  - loading pill (while resolving scan)
 *  - error overlay with retry
 *  - manual entry fallback (bottom frosted-glass panel)
 *
 * Camera engine:
 *  - Module-level singleton (_activeScanner) — only ONE Html5Qrcode
 *    instance can ever exist in the whole application at any time.
 *  - DOM id "qr-reader" is shared with the legacy QRScanner so the
 *    singleton lock is application-wide.
 *
 * Lifecycle guarantees:
 *  - Only ONE startup sequence runs at any time.
 *  - A new start never begins until the previous scanner is fully stopped
 *    and cleaned up (no overlapping start/stop operations).
 *  - _startInFlight is always cleared on cleanup so it can never permanently
 *    lock out subsequent startups.
 *
 * Props:
 *  onScan(value: string) → void | Promise<void>
 *  isScanning = true   — false pauses decode (camera stays alive)
 *  onBack (optional)   — callback for the back button
 *  role (optional)     — string shown as a pill (e.g. "Loader")
 *  loading = false     — shows "Looking up bin…" pill
 *  error (optional)    — string error message
 *  onRetry (optional)  — callback for "Try Again" button
 *  backdropTop = 0     — top offset for back/role/loading controls
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box, IconButton, Typography, Button, TextField, Alert, Chip,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import RefreshIcon from '@mui/icons-material/Refresh';

/* eslint-disable react-hooks/exhaustive-deps */

// ─── Error labels ────────────────────────────────────────────────────────────
const ERROR_LABELS = {
  NotAllowedError:      'Camera permission denied. Allow camera access in browser settings.',
  NotFoundError:        'No camera found on this device. Use manual entry below.',
  NotReadableError:     'Camera is in use by another app.',
  SecurityError:        'Camera requires HTTPS or localhost.',
  OverconstrainedError: 'Requested camera mode not available.',
  NotSupportedError:    'Camera not supported. Use Chrome or Edge.',
  AbortError:           'Camera access aborted.',
  InvalidStateError:    'Camera in invalid state. Reload the page.',
  TypeError:            'Invalid camera parameter.',
};

// ─── Singleton camera engine ─────────────────────────────────────────────────
let _activeScanner = null;
let _startInFlight = false;

async function destroyActiveScanner() {
  if (_activeScanner) {
    const t0 = performance.now();
    const state = _activeScanner.getState?.();
    console.log(`[Scanner]   [${t0.toFixed(0)}ms] destroyActiveScanner() begin — state=${state}`);
    try {
      if (state === 2 || state === 3) {
        console.log(`[Scanner]   [${performance.now().toFixed(0)}ms]   calling scanner.stop()...`);
        await _activeScanner.stop();
        console.log(`[Scanner]   [${performance.now().toFixed(0)}ms]   scanner.stop() resolved`);
      }
      console.log(`[Scanner]   [${performance.now().toFixed(0)}ms]   calling scanner.clear()...`);
      _activeScanner.clear();
      console.log(`[Scanner]   [${performance.now().toFixed(0)}ms]   scanner.clear() done`);
    } catch (e) {
      console.log(`[Scanner]   [${performance.now().toFixed(0)}ms]   destroy error: ${e?.message || String(e)}`);
    }
    _activeScanner = null;
    console.log(`[Scanner]   [${performance.now().toFixed(0)}ms] destroyActiveScanner() complete`);
  } else {
    console.log(`[Scanner]   [${performance.now().toFixed(0)}ms] destroyActiveScanner() — no active scanner`);
  }
}

export function pauseImmersiveScanner() {
  if (_activeScanner) {
    try {
      const state = _activeScanner.getState?.();
      if (state === 2 || state === 3) _activeScanner.pause(true);
    } catch {}
  }
}

export function resumeImmersiveScanner() {
  if (_activeScanner) {
    try { _activeScanner.resume(); } catch {}
  }
}
// ─────────────────────────────────────────────────────────────────────────────

export default function ImmersiveScanner({
  onScan,
  isScanning = true,
  onBack,
  role,
  loading = false,
  error: externalError,
  onRetry,
  backdropTop = 0,
}) {
  const [cameraError, setCameraError] = useState(null);
  const [showManual, setShowManual]   = useState(false);
  const [manualValue, setManualValue] = useState('');
  const containerRef    = useRef(null);
  const mountedRef      = useRef(true);
  const processingRef   = useRef(false);
  const startIdRef      = useRef(0);
  const isScanningRef   = useRef(isScanning);
  const destroyPromiseRef = useRef(null);

  useEffect(() => { isScanningRef.current = isScanning; }, [isScanning]);

  // ── Camera lifecycle ───────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    const t0 = performance.now();
    const myId = ++startIdRef.current;
    processingRef.current = false;
    console.log(`[Scanner]   [${(t0 - t0).toFixed(0)}ms] startCamera() entry — myId=${myId}, startIdRef=${startIdRef.current}, _startInFlight=${_startInFlight}, hasDestroyPromise=${!!destroyPromiseRef.current}`);

    if (destroyPromiseRef.current) {
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms]   waiting for destroyPromise...`);
      await destroyPromiseRef.current;
      destroyPromiseRef.current = null;
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms]   destroyPromise resolved`);
    }

    if (!mountedRef.current || myId !== startIdRef.current) {
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN: mounted=${mountedRef.current}, idMatch=${myId === startIdRef.current}`);
      return;
    }

    if (_startInFlight) {
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN: _startInFlight already true`);
      return;
    }
    _startInFlight = true;
    setCameraError(null);
    console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] _startInFlight set to true`);

    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new DOMException('getUserMedia not available', 'NotSupportedError');
      if (!window.isSecureContext)
        throw new DOMException('Camera requires HTTPS or localhost', 'SecurityError');

      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] importing html5-qrcode...`);
      const { Html5Qrcode } = await import('html5-qrcode');
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] html5-qrcode imported`);
      if (!mountedRef.current || myId !== startIdRef.current) {
        console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN after import — mounted=${mountedRef.current}, idMatch=${myId === startIdRef.current}`);
        return;
      }

      // Use facingMode directly — skipping Html5Qrcode.getCameras() because
      // it internally calls getUserMedia() then immediately releases the stream.
      // The subsequent scanner.start() calls getUserMedia() again, but on many
      // devices the camera hardware is still in a cooldown state from the first
      // release, causing a 2-4 minute hang. Using facingMode directly means only
      // ONE getUserMedia() call is made (inside scanner.start()), eliminating the
      // hardware cooldown issue entirely.
      const cameraConfig = { facingMode: 'environment' };
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] cameraConfig=facingMode:environment (skipped getCameras to avoid double-getUserMedia)`);

      if (!mountedRef.current || myId !== startIdRef.current) {
        console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN after cameraConfig — mounted=${mountedRef.current}, idMatch=${myId === startIdRef.current}`);
        return;
      }
      const el = document.getElementById('qr-reader');
      if (!el) {
        console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN — #qr-reader not in DOM`);
        return;
      }
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] creating Html5Qrcode instance...`);

      const scanner = new Html5Qrcode('qr-reader');
      _activeScanner = scanner;
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] calling scanner.start()...`);

      await scanner.start(
        cameraConfig,
        { fps: 15, qrbox: { width: 280, height: 280 }, aspectRatio: 1.0, disableFlip: false },
        (decodedText) => {
          console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] first decoded frame: ${decodedText?.substring(0, 20)}`);
          if (decodedText && isScanningRef.current && !processingRef.current && mountedRef.current) {
            processingRef.current = true;
            if (navigator.vibrate) navigator.vibrate(50);
            Promise.resolve(onScan(decodedText)).finally(() => {
              if (mountedRef.current) processingRef.current = false;
            });
          }
        },
        () => {},
      );

      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] scanner.start() RESOLVED`);

      await new Promise((resolve) => {
        let attempts = 0;
        const check = () => {
          if (!mountedRef.current || myId !== startIdRef.current) {
            console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] video poll bail — mounted=${mountedRef.current}`);
            return resolve();
          }
          const video = el.querySelector('video');
          const vw = video?.videoWidth ?? -1;
          const vh = video?.videoHeight ?? -1;
          const readyState = video?.readyState ?? -1;
          const paused = video?.paused ?? true;
          console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] video poll attempt=${attempts} exists=${!!video} readyState=${readyState} paused=${paused} w=${vw} h=${vh}`);
          if (video && vw > 0 && vh > 0) {
            return resolve();
          }
          if (++attempts > 50) {
            console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] video poll GAVE UP after 50 attempts (5s)`);
            return resolve();
          }
          setTimeout(check, 100);
        };
        check();
      });

      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] START SEQUENCE COMPLETE`);
    } catch (err) {
      console.error(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EXCEPTION in startCamera:`, err);
      if (!mountedRef.current || myId !== startIdRef.current) {
        console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] EARLY RETURN in catch — mounted=${mountedRef.current}`);
        return;
      }
      const name = err?.name || 'UnknownError';
      setCameraError(ERROR_LABELS[name] || `Camera error: ${err?.message || String(err)}`);
      setShowManual(true);
    } finally {
      _startInFlight = false;
      console.log(`[Scanner]   [${(performance.now() - t0).toFixed(0)}ms] finally — _startInFlight=false`);
    }
  }, [onScan]);

  // Mount: start camera once. Unmount: destroy once.
  useEffect(() => {
    const mountTime = performance.now();
    mountedRef.current = true;
    console.log(`[Scanner]   [${mountTime.toFixed(0)}ms] MOUNT`);
    startCamera();
    return () => {
      const unmountTime = performance.now();
      mountedRef.current = false;
      startIdRef.current++;
      console.log(`[Scanner]   [${unmountTime.toFixed(0)}ms] UNMOUNT — startIdRef=${startIdRef.current}, elapsed since mount=${(unmountTime - mountTime).toFixed(0)}ms`);
      _startInFlight = false;
      const p = destroyActiveScanner();
      destroyPromiseRef.current = p;
      console.log(`[Scanner]   [${performance.now().toFixed(0)}ms] UNMOUNT — destroyPromiseRef set`);
    };
  }, []);

  // Pause / resume decode pipeline when isScanning toggles.
  useEffect(() => {
    if (isScanning) {
      resumeImmersiveScanner();
    } else {
      pauseImmersiveScanner();
    }
  }, [isScanning]);

  // ── Manual entry ───────────────────────────────────────────────────────────
  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (manualValue.trim()) { onScan(manualValue.trim()); setManualValue(''); }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', bgcolor: '#000' }}>

      {/* ── Camera feed ──────────────────────────────────────────────── */}
      <Box
        ref={containerRef}
        id="qr-reader"
        sx={{
          position: 'absolute',
          inset: 0,
          // Override html5-qrcode's inline style: it sets
          // #qr-reader { position: relative } which breaks inset:0 children
          '&': { position: 'absolute !important' },
          // Video must fill the container — object-fit:cover for aspect ratio
          '& video': {
            width:     '100% !important',
            height:    '100% !important',
            objectFit: 'cover !important',
            display:   'block',
          },
          // Suppress ALL html5-qrcode-injected UI
          '& img[alt="Info icon"]':         { display: 'none !important' },
          '& #qr-reader__header_message':   { display: 'none !important' },
          '& #qr-reader__dashboard':        { display: 'none !important' },
          '& #qr-reader__status_span':      { display: 'none !important' },
          '& #qr-reader__camera_selection': { display: 'none !important' },
          // Force all direct children to fill (scan_region, etc.)
          '& > div': {
            width: '100% !important',
            height: '100% !important',
            border: 'none !important',
            padding: '0 !important',
            position: 'absolute !important',
            inset: '0 !important',
          },
          '& #qr-reader__scan_region': {
            minHeight: '100% !important',
            height: '100% !important',
            border: 'none !important',
            position: 'absolute !important',
            inset: '0 !important',
            overflow: 'hidden !important',
          },
          '& #qr-reader__scan_region > img': { display: 'none !important' },
        }}
      />

      {/* ── Vignette + scan frame + helper text ──────────────────────── */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        {/* Scan frame — responsive size, max 340px */}
        <Box
          sx={{
            width: { xs: 'min(340px, 80vw)', sm: 340 },
            height: { xs: 'min(340px, 80vw)', sm: 340 },
            borderRadius: '24px',
            position: 'relative',
            // White frame + dark vignette surround
            boxShadow: '0 0 0 2px rgba(255,255,255,0.6), 0 0 0 9999px rgba(0,0,0,0.48)',
            overflow: 'hidden',
          }}
        >
          {/* Animated scan line */}
          <Box
            sx={{
              position: 'absolute',
              left: 12,
              right: 12,
              height: 2,
              borderRadius: 1,
              bgcolor: 'rgba(255,255,255,0.80)',
              animation: 'immersiveScanLine 2s ease-in-out infinite',
              '@keyframes immersiveScanLine': {
                '0%':   { top: '12px',                 opacity: 1 },
                '45%':  { top: 'calc(100% - 14px)',     opacity: 1 },
                '50%':  { opacity: 0 },
                '55%':  { top: '12px',                 opacity: 0 },
                '60%':  { opacity: 1 },
                '100%': { top: '12px',                 opacity: 1 },
              },
            }}
          />
        </Box>

        <Typography
          sx={{
            mt: 2,
            fontSize: '0.85rem',
            fontWeight: 600,
            color: '#fff',
            textShadow: '0 1px 8px rgba(0,0,0,0.7)',
            letterSpacing: '0.01em',
          }}
        >
          Align QR code within the frame
        </Typography>
      </Box>

      {/* ── Back button (top-left, below application header) ─────────── */}
      {onBack && (
        <Box sx={{ position: 'absolute', top: backdropTop + 12, left: 12, zIndex: 10 }}>
          <IconButton
            onClick={onBack}
            aria-label="Go back"
            sx={{
              bgcolor: 'rgba(0,0,0,0.45)',
              backdropFilter: 'blur(4px)',
              color: '#fff',
              width: 40,
              height: 40,
              '&:hover': { bgcolor: 'rgba(0,0,0,0.65)' },
            }}
          >
            <ArrowBackIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>
      )}

      {/* ── Role chip (top-right) ─────────────────────────────────────── */}
      {role && (
        <Box sx={{ position: 'absolute', top: backdropTop + 12, right: 12, zIndex: 10 }}>
          <Chip
            label={role.replace('_', ' ')}
            size="small"
            sx={{
              bgcolor: 'rgba(0,0,0,0.45)',
              backdropFilter: 'blur(4px)',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.7rem',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.25)',
              height: 26,
            }}
          />
        </Box>
      )}

      {/* ── Loading pill ──────────────────────────────────────────────── */}
      {loading && (
        <Box
          sx={{
            position: 'absolute',
            top: backdropTop + 12,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 10,
            pointerEvents: 'none',
          }}
        >
          <Typography
            sx={{
              fontSize: '0.82rem',
              fontWeight: 600,
              color: '#fff',
              textShadow: '0 1px 8px rgba(0,0,0,0.6)',
              bgcolor: 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(6px)',
              px: 2.5,
              py: 0.75,
              borderRadius: '20px',
            }}
          >
            Looking up bin…
          </Typography>
        </Box>
      )}

      {/* ── Camera error alert ────────────────────────────────────────── */}
      {cameraError && (
        <Box
          sx={{
            position: 'absolute',
            bottom: showManual ? 148 : 100,
            left: 16,
            right: 16,
            zIndex: 3,
            pointerEvents: 'auto',
          }}
        >
          <Alert
            severity="warning"
            sx={{ borderRadius: '12px', fontSize: '0.78rem', boxShadow: '0 4px 20px rgba(0,0,0,0.35)' }}
          >
            {cameraError}
          </Alert>
        </Box>
      )}

      {/* ── External error overlay (e.g. bin not found) ──────────────── */}
      {externalError && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(4px)',
            px: 3,
          }}
        >
          <Alert
            severity="error"
            sx={{
              mb: 2.5,
              borderRadius: '12px',
              width: '100%',
              maxWidth: 360,
              fontSize: '0.85rem',
            }}
          >
            {externalError}
          </Alert>
          {onRetry && (
            <Button
              onClick={onRetry}
              variant="contained"
              startIcon={<RefreshIcon />}
              sx={{
                bgcolor: '#fff',
                color: '#212529',
                borderRadius: '12px',
                px: 3.5,
                py: 1.25,
                fontSize: '0.9rem',
                fontWeight: 700,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { bgcolor: '#F0F0F0', boxShadow: 'none' },
              }}
            >
              Try Again
            </Button>
          )}
        </Box>
      )}

      {/* ── Bottom controls: manual entry + keyboard toggle ──────────── */}
      <Box
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 3,
          px: 2,
          pb: 'max(env(safe-area-inset-bottom, 0px), 16px)',
          pt: 2,
          pointerEvents: 'auto',
          bgcolor: 'rgba(255,255,255,0.10)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid rgba(255,255,255,0.15)',
        }}
      >
        {!showManual ? (
          <Button
            fullWidth
            variant="outlined"
            startIcon={<KeyboardIcon />}
            onClick={() => setShowManual(true)}
            sx={{
              minHeight: 48,
              borderRadius: '12px',
              color: '#fff',
              borderColor: 'rgba(255,255,255,0.4)',
              fontWeight: 600,
              fontSize: '0.85rem',
              textTransform: 'none',
              '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.08)' },
            }}
          >
            Enter QR Code Manually
          </Button>
        ) : (
          <Box component="form" onSubmit={handleManualSubmit} sx={{ display: 'flex', gap: 1 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Paste or type QR code"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              autoFocus
              sx={{
                '& .MuiInputBase-root': {
                  bgcolor: 'rgba(255,255,255,0.92)',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!manualValue.trim()}
              sx={{
                minWidth: 80,
                minHeight: 40,
                borderRadius: '10px',
                fontWeight: 600,
                textTransform: 'none',
              }}
            >
              <QrCodeScannerIcon />
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  );
}
