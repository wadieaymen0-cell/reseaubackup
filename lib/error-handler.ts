'use client';

export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface ErrorLog {
  datetime: string;
  userid: string | null;
  file: string;
  severity: ErrorSeverity;
  error_message: string;
  stack?: string;
  url?: string;
  user_agent?: string;
  additional_data?: Record<string, any>;
}

class ErrorHandler {
  private errorQueue: ErrorLog[] = [];
  private processing = false;
  private batchSize = 10;
  private flushInterval = 5000; // 5 seconds

  constructor() {
    if (typeof window !== 'undefined') {
      // Flush errors periodically
      setInterval(() => this.flush(), this.flushInterval);
      
      // Flush on page unload
      window.addEventListener('beforeunload', () => {
        this.flush(true);
      });
    }
  }

  async logError(
    error: Error | string,
    severity: ErrorSeverity = 'medium',
    file?: string,
    additionalData?: Record<string, any>
  ): Promise<void> {
    const errorMessage = typeof error === 'string' ? error : error.message;
    const stack = typeof error === 'string' ? undefined : error.stack;

    // Get file name from stack trace if not provided
    if (!file && stack) {
      const stackLines = stack.split('\n');
      const fileLine = stackLines.find((line) => line.includes('at ') && !line.includes('node_modules'));
      if (fileLine) {
        const match = fileLine.match(/\((.+?):\d+:\d+\)/);
        if (match) {
          file = match[1].split('/').pop() || 'unknown';
        }
      }
    }

    const errorLog: ErrorLog = {
      datetime: new Date().toISOString(),
      userid: this.getUserId(),
      file: file || 'unknown',
      severity,
      error_message: errorMessage,
      stack,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      user_agent: typeof window !== 'undefined' ? navigator.userAgent : undefined,
      additional_data: additionalData,
    };

    this.errorQueue.push(errorLog);

    // Flush immediately for critical errors
    if (severity === 'critical') {
      await this.flush(true);
    } else if (this.errorQueue.length >= this.batchSize) {
      await this.flush();
    }

    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error(`[${severity.toUpperCase()}]`, errorLog);
    }
  }

  private getUserId(): string | null {
    try {
      // Try to get user ID from auth context or localStorage
      if (typeof window !== 'undefined') {
        const authData = localStorage.getItem('sb-auth-token');
        if (authData) {
          try {
            const parsed = JSON.parse(authData);
            return parsed.user?.id || null;
          } catch {
            // Ignore parse errors
          }
        }
      }
    } catch {
      // Ignore errors
    }
    return null;
  }

  private async flush(sync = false): Promise<void> {
    if (this.processing || this.errorQueue.length === 0) return;

    this.processing = true;
    const errorsToSend = [...this.errorQueue];
    this.errorQueue = [];

    try {
      if (sync) {
        // Use sendBeacon for synchronous sends (page unload)
        if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify({ errors: errorsToSend })], {
            type: 'application/json',
          });
          navigator.sendBeacon('/api/errors/log', blob);
        } else {
          // Fallback to fetch with keepalive
          await fetch('/api/errors/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ errors: errorsToSend }),
            keepalive: true,
          });
        }
      } else {
        // Normal async flush
        await fetch('/api/errors/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ errors: errorsToSend }),
        });
      }
    } catch (error) {
      // If flush fails, put errors back in queue (except for sync)
      if (!sync) {
        this.errorQueue.unshift(...errorsToSend);
      }
      console.error('Failed to log errors:', error);
    } finally {
      this.processing = false;
    }
  }

  // Manual flush
  async flushNow(): Promise<void> {
    await this.flush(true);
  }
}

// Singleton instance
export const errorHandler = new ErrorHandler();

// Global error handlers
if (typeof window !== 'undefined') {
  // Unhandled errors
  window.addEventListener('error', (event) => {
    errorHandler.logError(
      event.error || event.message,
      'high',
      event.filename,
      {
        lineno: event.lineno,
        colno: event.colno,
      }
    );
  });

  // Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    errorHandler.logError(
      event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
      'high',
      undefined,
      { type: 'unhandledrejection' }
    );
  });
}

// React Error Boundary helper
export function logReactError(
  error: Error,
  errorInfo: { componentStack?: string }
): void {
  errorHandler.logError(error, 'high', undefined, {
    componentStack: errorInfo.componentStack,
    type: 'react-error-boundary',
  });
}

