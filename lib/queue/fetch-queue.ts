'use client';

interface QueueItem {
  id: string;
  url: string;
  options?: RequestInit;
  priority: number;
  resolve: (value: Response) => void;
  reject: (error: Error) => void;
  retries: number;
  maxRetries: number;
}

interface QueueConfig {
  maxConcurrent: number;
  retryDelay: number;
  maxRetries: number;
  timeout: number;
}

const DEFAULT_CONFIG: QueueConfig = {
  maxConcurrent: 5,
  retryDelay: 1000,
  maxRetries: 3,
  timeout: 30000,
};

class FetchQueue {
  private queue: QueueItem[] = [];
  private active: Set<string> = new Set();
  private config: QueueConfig;
  private processing = false;

  constructor(config: Partial<QueueConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async enqueue(
    url: string,
    options?: RequestInit,
    priority: number = 0
  ): Promise<Response> {
    return new Promise((resolve, reject) => {
      const id = `${Date.now()}-${Math.random()}`;
      const item: QueueItem = {
        id,
        url,
        options,
        priority,
        resolve,
        reject,
        retries: 0,
        maxRetries: this.config.maxRetries,
      };

      // Insert by priority (higher priority first)
      const insertIndex = this.queue.findIndex((q) => q.priority < priority);
      if (insertIndex === -1) {
        this.queue.push(item);
      } else {
        this.queue.splice(insertIndex, 0, item);
      }

      this.process();
    });
  }

  private async process(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0 && this.active.size < this.config.maxConcurrent) {
      const item = this.queue.shift();
      if (!item) break;

      this.active.add(item.id);
      this.execute(item).finally(() => {
        this.active.delete(item.id);
      });
    }

    this.processing = false;

    // Continue processing if there are more items
    if (this.queue.length > 0 && this.active.size < this.config.maxConcurrent) {
      setTimeout(() => this.process(), 0);
    }
  }

  private async execute(item: QueueItem): Promise<void> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(item.url, {
        ...item.options,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok && item.retries < item.maxRetries) {
        // Retry on failure
        item.retries++;
        await this.delay(this.config.retryDelay * item.retries);
        this.queue.unshift(item); // Add back to front of queue
        return;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      item.resolve(response);
    } catch (error) {
      if (item.retries < item.maxRetries && !(error instanceof DOMException && error.name === 'AbortError')) {
        // Retry on network errors
        item.retries++;
        await this.delay(this.config.retryDelay * item.retries);
        this.queue.unshift(item);
        return;
      }

      item.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  clear(): void {
    this.queue.forEach((item) => {
      item.reject(new Error('Queue cleared'));
    });
    this.queue = [];
  }

  getQueueSize(): number {
    return this.queue.length;
  }

  getActiveCount(): number {
    return this.active.size;
  }
}

// Singleton instance
export const fetchQueue = new FetchQueue();

// Convenience function
export async function queuedFetch(
  url: string,
  options?: RequestInit,
  priority: number = 0
): Promise<Response> {
  return fetchQueue.enqueue(url, options, priority);
}

