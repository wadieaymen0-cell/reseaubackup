'use client';

import { useEffect, useState } from 'react';
import { getVersionInfo } from '@/lib/version';

interface VersionDisplayProps {
  className?: string;
  position?: 'fixed' | 'relative';
}

export function VersionDisplay({ 
  className = '', 
  position = 'fixed' 
}: VersionDisplayProps) {
  const [versionInfo, setVersionInfo] = useState<ReturnType<typeof getVersionInfo> | null>(null);

  useEffect(() => {
    // Only set version on client side to avoid hydration mismatch
    setVersionInfo(getVersionInfo());
  }, []);

  if (!versionInfo) {
    return null; // Don't render anything during SSR
  }

  const displayVersion = versionInfo.displayVersion;
  const isProduction = versionInfo.isProduction;

  const positionClasses = position === 'fixed' 
    ? 'fixed bottom-2 right-2 z-50' 
    : '';

  return (
    <div
      id="version-display"
      className={`version-display text-[10px] font-mono text-gray-400 dark:text-gray-600 select-none pointer-events-none ${positionClasses} ${className}`}
      title={`Environment: ${versionInfo.environment} | Version: ${versionInfo.version}`}
    >
      <span id="version-text" className={`version-text ${isProduction ? 'version-production opacity-40' : 'version-development opacity-60'}`}>
        {displayVersion}
      </span>
    </div>
  );
}

// Compact version for footer or bottom navigation
export function VersionDisplayCompact({ className = '' }: { className?: string }) {
  return <VersionDisplay className={className} position="relative" />;
}
