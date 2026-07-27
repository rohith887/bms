import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import alertService from '../services/alertService';
import { getAccessToken } from '../utils/axiosInstance';

const AlertContext = createContext(null);

export function AlertContextProvider({ children }) {
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef(null);

  const refresh = useCallback(async () => {
    // Only fetch alerts if the user is authenticated (has a token)
    if (!getAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await alertService.getAlerts({ status: 'active' });
      const data = res.data?.data || [];
      setAlerts(data);
      // Unread = alerts that have NOT been acknowledged yet
      const unread = data.filter((a) => !a.Acknowledged_At);
      setUnreadCount(unread.length);
    } catch {
      // Silently fail — alerts are non-critical
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch alerts on mount and every 60 seconds, only if authenticated
  useEffect(() => {
    refresh();
    intervalRef.current = setInterval(refresh, 60000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [refresh]);

  const acknowledgeAlert = useCallback(async (alertId) => {
    try {
      await alertService.acknowledgeAlert(alertId);
      // Mark as acknowledged locally — update the alert in place
      setAlerts((prev) =>
        prev.map((a) =>
          a.Alert_ID === alertId ? { ...a, Acknowledged_At: new Date().toISOString() } : a,
        ),
      );
      setUnreadCount((prev) => Math.max(prev - 1, 0));
    } catch {
      // Error handled silently
    }
  }, []);

  const value = {
    alerts,
    unreadCount,
    loading,
    refresh,
    acknowledgeAlert,
  };

  return (
    <AlertContext.Provider value={value}>
      {children}
    </AlertContext.Provider>
  );
}

export function useAlertContext() {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAlertContext must be used within an AlertContextProvider');
  return ctx;
}

export default AlertContext;