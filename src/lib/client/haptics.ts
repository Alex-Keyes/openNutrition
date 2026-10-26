// A short buzz where the device can (Android; iOS Safari has no navigator.vibrate and stays quiet).
// Kept to acknowledgements: a swipe crossing its commit point, a back swipe landing, a pull to refresh.
export function haptic(ms = 10) {
  try {
    if (typeof navigator !== 'undefined') navigator.vibrate?.(ms)
  } catch {
    // a browser that refuses: nothing to feel, nothing broken
  }
}
