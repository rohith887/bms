import { useState, useEffect, useRef, useCallback } from 'react';
import useAuth from './useAuth';
import { getAccessToken } from '../utils/axiosInstance';

const IDLE_WARNING_MINUTES = 2;
const IDLE_CHECK_INTERVAL_MS = 30 * 1000;
const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'scroll'];

export default function useIdleTimeout({ timeoutMinutes = 15, onTimeout }) {
  const { logout } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const timerRef = useRef(null);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowWarning(false);
  }, []);

  useEffect(() => {
    const handleActivity = () => { resetTimer(); };
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, handleActivity));
    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, handleActivity));
    };
  }, [resetTimer]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      const timeoutMs = timeoutMinutes * 60 * 1000;
      const warningMs = timeoutMs - IDLE_WARNING_MINUTES * 60 * 1000;

      if (idleMs >= timeoutMs) {
        clearInterval(timerRef.current);
        if (onTimeout) onTimeout();
        logout();
        return;
      }

      if (idleMs >= warningMs) {
        setShowWarning(true);
      }
    }, IDLE_CHECK_INTERVAL_MS);

    return () => { clearInterval(timerRef.current); };
  }, [timeoutMinutes, logout, onTimeout]);

  return { showWarning, dismissWarning: () => setShowWarning(false), resetTimer };
}
