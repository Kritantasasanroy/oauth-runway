import type { RunEvent } from "./events";

type Emit = (event: RunEvent) => void;

class Broadcast {
  private readonly history: Uint8Array[] = [];
  private readonly listeners = new Set<ReadableStreamDefaultController<Uint8Array>>();
  private finished = false;

  publish(event: RunEvent): void {
    const line = new TextEncoder().encode(`${JSON.stringify(event)}\n`);
    this.history.push(line);
    this.listeners.forEach((listener) => listener.enqueue(line));
  }

  finish(): void {
    this.finished = true;
    this.listeners.forEach((listener) => listener.close());
    this.listeners.clear();
  }

  subscribe(): ReadableStream<Uint8Array> {
    let subscriber: ReadableStreamDefaultController<Uint8Array>;
    return new ReadableStream({
      start: (controller) => {
        subscriber = controller;
        this.history.forEach((line) => controller.enqueue(line));
        if (this.finished) {
          controller.close();
        } else {
          this.listeners.add(controller);
        }
      },
      cancel: () => {
        this.listeners.delete(subscriber);
      },
    });
  }
}

export class SharedRuns {
  private readonly running = new Map<string, Broadcast>();

  isRunning(key: string): boolean {
    return this.running.has(key);
  }

  join(key: string, start: (emit: Emit) => Promise<void>): ReadableStream<Uint8Array> {
    const existing = this.running.get(key);
    if (existing !== undefined) {
      return existing.subscribe();
    }
    const broadcast = new Broadcast();
    this.running.set(key, broadcast);
    const stream = broadcast.subscribe();
    void start((event) => broadcast.publish(event)).finally(() => {
      this.running.delete(key);
      broadcast.finish();
    });
    return stream;
  }
}
