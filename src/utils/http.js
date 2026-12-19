/**
 * Safari-safe AbortController timeout helper.
 * Avoids AbortSignal.timeout(), which throws on older iOS Safari versions.
 */
export function createTimeoutController(externalSignal = null, timeoutMs = 10000) {
  const ctrl = new AbortController();
  let timerId = null;

  const onExternalAbort = () => {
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

  const cleanup = () => {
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
