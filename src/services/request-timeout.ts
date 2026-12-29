const maxTimerDelay = 2_147_483_647

export async function withRequestTimeout<T>(
  timeout: number,
  request: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  // Keep the timer's behavior for older browsers and legacy stored timeout values.
  if (typeof AbortSignal.timeout === 'function' && Number.isInteger(timeout) && timeout >= 0 && timeout <= maxTimerDelay) {
    return request(AbortSignal.timeout(timeout))
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    return await request(controller.signal)
  } finally {
    clearTimeout(timer)
  }
}
