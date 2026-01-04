'use client';

import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';

interface TimeAgoProps {
  date: string | Date;
  addSuffix?: boolean;
  className?: string;
}

export function TimeAgo({ date, addSuffix = true, className = '' }: TimeAgoProps) {
  const [mounted, setMounted] = useState(false);
  const [timeAgo, setTimeAgo] = useState('');

  useEffect(() => {
    setMounted(true);
    setTimeAgo(formatDistanceToNow(new Date(date), { addSuffix }));
  }, [date, addSuffix]);

  return (
    <span className={className} suppressHydrationWarning>
      {mounted ? timeAgo : ''}
    </span>
  );
}

