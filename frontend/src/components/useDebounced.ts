import { useEffect, useState } from 'react';

// Returns the value only after the user has stopped typing for a moment,
// so a search box does not call the server on every key press.
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
