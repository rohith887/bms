import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ScannerOverlayContext = createContext(null);

export function ScannerOverlayProvider({ children }) {
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerRole, setScannerRole] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const callbacksRef = useRef({ onScan: null, onBack: null, onRetry: null });

  const openScanner = useCallback(({ role, onScan, onBack, onRetry } = {}) => {
    if (onScan !== undefined) callbacksRef.current.onScan = onScan;
    if (onBack !== undefined) callbacksRef.current.onBack = onBack;
    if (onRetry !== undefined) callbacksRef.current.onRetry = onRetry;
    setScannerRole(role);
    setLoading(false);
    setError(null);
    setIsScannerOpen(true);
  }, []);

  const closeScanner = useCallback(() => {
    setIsScannerOpen(false);
    setScannerRole(null);
    setLoading(false);
    setError(null);
    callbacksRef.current = { onScan: null, onBack: null, onRetry: null };
  }, []);

  const setCallbacks = useCallback(({ onScan, onBack, onRetry }) => {
    if (onScan !== undefined) callbacksRef.current.onScan = onScan;
    if (onBack !== undefined) callbacksRef.current.onBack = onBack;
    if (onRetry !== undefined) callbacksRef.current.onRetry = onRetry;
  }, []);

  const updateState = useCallback(({ loading: newLoading, error: newError }) => {
    if (newLoading !== undefined) setLoading(newLoading);
    if (newError !== undefined) setError(newError);
  }, []);

  return (
    <ScannerOverlayContext.Provider value={{
      isScannerOpen,
      scannerRole,
      loading,
      error,
      callbacksRef,
      openScanner,
      closeScanner,
      setCallbacks,
      updateState,
    }}>
      {children}
    </ScannerOverlayContext.Provider>
  );
}

const NO_OP_CONTEXT = {
  isScannerOpen: false,
  scannerRole:   null,
  loading:       false,
  error:         null,
  callbacksRef:  { current: { onScan: null, onBack: null, onRetry: null } },
  openScanner:   () => {},
  closeScanner:  () => {},
  setCallbacks:  () => {},
  updateState:   () => {},
};

export function useScannerOverlay() {
  const context = useContext(ScannerOverlayContext);
  if (!context) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('useScannerOverlay called outside ScannerOverlayProvider — returning no-op context.');
    }
    return NO_OP_CONTEXT;
  }
  return context;
}
