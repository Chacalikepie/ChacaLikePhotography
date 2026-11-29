// Tiny in-process job queue. Work is identified by an id whose state lives in the database,
// so nothing is lost on restart: unfinished rows are re-queued at startup.
// Swap this for a real queue (e.g. a separate worker) without touching callers.

type QueueState = { queue: string[]; queued: Set<string>; running: number };

const g = globalThis as unknown as { __jobQueues?: Map<string, QueueState> };
const queues = (g.__jobQueues ??= new Map());

export function createQueue(name: string, concurrency: number, worker: (id: string) => Promise<void>) {
  const state: QueueState = queues.get(name) ?? { queue: [], queued: new Set(), running: 0 };
  queues.set(name, state);

  function pump() {
    while (state.running < concurrency && state.queue.length) {
      const id = state.queue.shift()!;
      state.running++;
      worker(id)
        .catch((err) => console.error(`[${name}] job ${id} crashed`, err))
        .finally(() => {
          state.running--;
          state.queued.delete(id);
          pump();
        });
    }
  }

  return {
    enqueue(id: string) {
      if (state.queued.has(id)) return;
      state.queued.add(id);
      state.queue.push(id);
      pump();
    },
  };
}
