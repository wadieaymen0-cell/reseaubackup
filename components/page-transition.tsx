"use client";

import { useEffect, useState, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useLoading } from '@/lib/loading-context';

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const { stopLoading } = useLoading();
  const stopLoadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const maxTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Clear any existing timeouts
    if (stopLoadingTimeoutRef.current) {
      clearTimeout(stopLoadingTimeoutRef.current);
    }
    if (maxTimeoutRef.current) {
      clearTimeout(maxTimeoutRef.current);
    }

    setIsTransitioning(true);
    
    // Stop loading after a short delay (page should be ready)
    stopLoadingTimeoutRef.current = setTimeout(() => {
      setIsTransitioning(false);
      stopLoading();
    }, 300); // Increased slightly for smoother transition
    
    // Force stop loading after maximum 3 seconds (safety net)
    maxTimeoutRef.current = setTimeout(() => {
      console.warn('[PageTransition] Force stopping loading after 3 seconds');
      stopLoading();
    }, 3000);

    return () => {
      if (stopLoadingTimeoutRef.current) {
        clearTimeout(stopLoadingTimeoutRef.current);
      }
      if (maxTimeoutRef.current) {
        clearTimeout(maxTimeoutRef.current);
      }
      // Always stop loading on unmount
      stopLoading();
    };
  }, [pathname, stopLoading]);

  return (
    <div
      className={`transition-opacity duration-150 ${
        isTransitioning ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {children}
    </div>
  );
}
