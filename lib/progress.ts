/**
 * Progress reporting for AI requests. The provider APIs are called without
 * streaming, so there is no real completion figure while the model is working:
 * the background reports the actual stages (preparing / waiting / parsing) and
 * the wait itself is estimated from how long previous requests to the same
 * model took.
 */

/**
 * A progress update sent from the background worker to the overlay.
 */
export interface ProgressUpdate {
  /** Short status line shown in the overlay (e.g. "Waiting for Claude Haiku…"). */
  status: string;
  /** Completion percentage (0–100) reached at this stage. */
  percent: number;
  /**
   * Present only for the waiting stage: how long the request is expected to
   * take, so the overlay can keep advancing the bar until the reply arrives.
   */
  expectedMs?: number;
}

/** Expected request duration used until a real one has been measured. */
export const DEFAULT_EXPECTED_MS = 6000;

/** Highest percentage the estimate may show while the request is still pending. */
export const MAX_WAITING_PERCENT = 95;

/**
 * Estimates how far along a pending request is, as a fraction in [0, 1).
 * Advances linearly to 80% at the expected duration, then creeps towards (but
 * never reaches) 100% so a slow request keeps moving without ever claiming to
 * be finished.
 */
export function estimateFraction(elapsedMs: number, expectedMs: number): number {
  if (elapsedMs <= 0) return 0;
  const t = elapsedMs / Math.max(expectedMs, 1);
  if (t < 1) return 0.8 * t;
  return 0.8 + 0.2 * (1 - Math.exp(-(t - 1)));
}

/**
 * Percentage to display during the waiting stage: starts at `fromPercent` and
 * approaches {@link MAX_WAITING_PERCENT} following {@link estimateFraction}.
 */
export function waitingPercent(fromPercent: number, elapsedMs: number, expectedMs: number): number {
  const span = MAX_WAITING_PERCENT - fromPercent;
  return Math.floor(fromPercent + span * estimateFraction(elapsedMs, expectedMs));
}

/**
 * Blends a newly measured duration into the stored average (exponential moving
 * average weighted towards recent requests).
 */
export function updateExpectedMs(previousMs: number | undefined, measuredMs: number): number {
  if (!previousMs) return Math.round(measuredMs);
  return Math.round(previousMs * 0.5 + measuredMs * 0.5);
}
