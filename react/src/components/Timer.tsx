/**
 * formatSeconds Utility Function
 * -----------------------------------------------------
 * Formats a number of seconds into a MM:SS string.
 * Pads minutes and seconds with leading zeros for consistent display.
 * Used for displaying countdown timers in a readable format.
 */
export function formatSeconds(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * Timer Component
 * -----------------------------------------------------
 * Displays the remaining time in MM:SS format.
 * Receives the number of seconds left as a prop.
 * Uses aria-live for accessibility to announce time updates.
 */
export default function Timer({ secondsLeft }: { secondsLeft: number }) {
  return <div aria-live="polite">{formatSeconds(secondsLeft)}</div>;
}