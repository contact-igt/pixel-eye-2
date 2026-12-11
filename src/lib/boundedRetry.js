/**
 * Bounded retry for transient upstream failures during static generation.
 * - Retries only timeouts, network failures and HTTP 408/425/429/5xx.
 * - Never retries other 4xx (404, 401, 403...) or malformed payloads.
 * - Attempts and total delay are capped; honours an AbortSignal.
 */
export class UpstreamHttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "UpstreamHttpError";
    this.status = status;
  }
}

const TRANSIENT_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export function isTransientError(err) {
  if (!err) return false;
  if (err.name === "TimeoutError" || err.name === "AbortError") return true;
  if (err instanceof UpstreamHttpError) return TRANSIENT_STATUSES.has(err.status);
  // undici/browser network failure ("fetch failed")
  return err instanceof TypeError;
}

const defaultSleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason ?? new Error("Aborted"));
      },
      { once: true },
    );
  });

export async function withBoundedRetry(
  task,
  { attempts = 3, baseDelayMs = 400, maxDelayMs = 2000, isRetryable = isTransientError, sleep = defaultSleep, signal } = {},
) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (signal?.aborted) throw signal.reason ?? new Error("Aborted");
    try {
      return await task(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= attempts || !isRetryable(err)) throw err;
      await sleep(Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs), signal);
    }
  }
  throw lastError;
}
