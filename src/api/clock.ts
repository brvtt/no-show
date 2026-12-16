import { toEpochMinutes } from "../domain/time.ts";

export type Clock = {
  now(): string;
  set(at: string): void;
};

export function createClock(start: string): Clock {
  toEpochMinutes(start);
  let current = start;
  return {
    now() {
      return current;
    },
    set(at: string) {
      toEpochMinutes(at);
      current = at;
    },
  };
}
