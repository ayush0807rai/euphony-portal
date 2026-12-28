import { useEffect, useState } from 'react';

export function useAnimatedPresence(isOpen, durationMs = 200) {
  const [rendered, setRendered] = useState(Boolean(isOpen));
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      setRendered(true);
      return undefined;
    }
    if (!rendered) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (prefersReduced || durationMs <= 0) {
      setRendered(false);
      setIsClosing(false);
      return undefined;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setIsClosing(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, rendered, durationMs]);

  return { rendered, isClosing };
}
