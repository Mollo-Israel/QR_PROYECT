import { describe, expect, it } from 'vitest';

import { createThrottle } from './throttle.js';

function fakeClock() {
  let time = 0;
  const sleeps: number[] = [];
  return {
    sleeps,
    now: () => time,
    sleep: (ms: number) => {
      sleeps.push(ms);
      time += ms;
      return Promise.resolve();
    },
  };
}

describe('createThrottle', () => {
  it('separa el inicio de tareas consecutivas por el intervalo minimo', async () => {
    const clock = fakeClock();
    const throttle = createThrottle(1000, clock);
    const starts: number[] = [];

    await Promise.all(
      [1, 2, 3].map(() =>
        throttle(() => {
          starts.push(clock.now());
          return Promise.resolve();
        }),
      ),
    );

    expect(starts).toEqual([0, 1000, 2000]);
  });

  it('no bloquea la cola si una tarea falla', async () => {
    const throttle = createThrottle(10, fakeClock());

    await expect(throttle(() => Promise.reject(new Error('fallo')))).rejects.toThrow('fallo');
    await expect(throttle(() => Promise.resolve('ok'))).resolves.toBe('ok');
  });
});
