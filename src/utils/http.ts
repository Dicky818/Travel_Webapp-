export interface TimeoutController {
  signal: AbortSignal;
  cleanup: () => void;
}

/**
 * Safari-safe AbortController timeout helper.
 * Avoids AbortSignal.timeout(), which throws on older iOS Safari versions.
 */
export function createTimeoutController(
  externalSignal: AbortSignal | null | undefined = null,
  timeoutMs = 10000,
): TimeoutController {
  const ctrl = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const onExternalAbort = (): void => {
    ctrl.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      ctrl.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  timerId = setTimeout(() => {
    ctrl.abort(new Error('Request timeout'));
  }, timeoutMs);

  const cleanup = (): void => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  return { signal: ctrl.signal, cleanup };
}
