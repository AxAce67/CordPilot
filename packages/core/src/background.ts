const running = new Set<Promise<unknown>>();

export function inBackground(work: Promise<unknown>) {
  running.add(work);
  void work.finally(() => running.delete(work)).catch(() => {});
}

export async function backgroundSettled() {
  while (running.size) await Promise.allSettled(running);
}
