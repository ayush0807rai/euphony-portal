export function getDevicePerfProfile() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isLowEnd: false, isCoarsePointer: false, prefersReducedMotion: false };
  }
  const cores = Number(navigator.hardwareConcurrency) || 8;
  const memory = Number(navigator.deviceMemory) || 8;
  const saveData = Boolean(navigator.connection?.saveData);
  const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const prefersReducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const isSmallScreen = window.innerWidth < 768;

  const isLowEnd =
    saveData ||
    cores <= 4 ||
    memory <= 4 ||
    (isCoarsePointer && isSmallScreen && cores <= 6);

  return { isLowEnd, isCoarsePointer, prefersReducedMotion };
}
