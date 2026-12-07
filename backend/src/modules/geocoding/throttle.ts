export type Throttle = <T>(task: () => Promise<T>) => Promise<T>;

interface ThrottleClock {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const realClock: ThrottleClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Garantiza una separacion minima entre el inicio de tareas consecutivas.
 * Se usa para respetar el limite de Nominatim (maximo 1 peticion por segundo).
 */
export function createThrottle(minIntervalMs: number, clock: ThrottleClock = realClock): Throttle {
  let queue: Promise<void> = Promise.resolve();
  let lastStart = Number.NEGATIVE_INFINITY;

  return <T>(task: () => Promise<T>): Promise<T> => {
    const slot = queue.then(async () => {
      const wait = lastStart + minIntervalMs - clock.now();
      if (wait > 0) await clock.sleep(wait);
      lastStart = clock.now();
    });
    queue = slot;
    return slot.then(task);
  };
}
