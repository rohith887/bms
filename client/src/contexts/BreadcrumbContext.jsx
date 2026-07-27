import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';

const BreadcrumbContext = createContext(null);

export function BreadcrumbProvider({ children }) {
  const [entityLabel, setEntityLabel] = useState(null);

  const setBreadcrumbLabel = useCallback((label) => {
    setEntityLabel(label || null);
  }, []);

  const clearBreadcrumbLabel = useCallback(() => {
    setEntityLabel(null);
  }, []);

  return (
    <BreadcrumbContext.Provider value={{ entityLabel, setBreadcrumbLabel, clearBreadcrumbLabel }}>
      {children}
    </BreadcrumbContext.Provider>
  );
}

/**
 * Convenience hook: sets the dynamic breadcrumb entity label while mounted.
 * Automatically clears on unmount.
 *
 * Usage:
 *   const { bin } = useBin();
 *   useBreadcrumbLabel(bin?.Bin_Code || bin?.Bin_Number);
 */
export function useBreadcrumbLabel(label) {
  const ctx = useContext(BreadcrumbContext);
  const prevRef = useRef(null);

  useEffect(() => {
    if (!ctx) return;
    if (label !== prevRef.current) {
      prevRef.current = label;
      ctx.setBreadcrumbLabel(label);
    }
    return () => {
      if (prevRef.current != null) {
        prevRef.current = null;
        ctx.clearBreadcrumbLabel();
      }
    };
  }, [label, ctx]);
}

export function useBreadcrumbContext() {
  return useContext(BreadcrumbContext);
}

export default BreadcrumbContext;
