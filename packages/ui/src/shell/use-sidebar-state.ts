'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'vm-sidebar-collapsed';
const MOBILE_QUERY = '(max-width: 1023px)';

export function useSidebarState() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'true') setCollapsed(true);
    } catch {
      /* ignore */
    }

    const mq = window.matchMedia(MOBILE_QUERY);
    const syncMobile = () => {
      const mobile = mq.matches;
      setIsMobile(mobile);
      if (mobile) setCollapsed(false);
    };
    syncMobile();
    mq.addEventListener('change', syncMobile);
    return () => mq.removeEventListener('change', syncMobile);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const openMobile = useCallback(() => setMobileOpen(true), []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const effectiveCollapsed = isMobile ? false : collapsed;

  return {
    collapsed: mounted ? effectiveCollapsed : false,
    isMobile,
    mobileOpen,
    toggleCollapsed,
    openMobile,
    closeMobile,
    mounted,
  };
}
