import { createSubscriber } from 'svelte/reactivity';

const everySecond = createSubscriber((update) => {
  const timer = setInterval(update, 1000);
  return () => clearInterval(timer);
});

/** The time in milliseconds, read again every second by whatever shows it; it stops ticking when nothing does. */
export const clock = {
  get now() {
    everySecond();
    return Date.now();
  },
};
