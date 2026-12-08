import { useEffect, useState } from 'react';

import { now } from './time';

/** The current time, re-rendering every `everyMs` so countdowns stay true. */
export function useNow(everyMs = 30_000): Date {
  const [value, setValue] = useState(now);
  useEffect(() => {
    const id = setInterval(() => setValue(now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return value;
}
