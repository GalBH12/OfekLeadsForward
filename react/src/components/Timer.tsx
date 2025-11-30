export function formatSeconds(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function Timer({ secondsLeft }: { secondsLeft: number }) {
  return <div aria-live="polite">{formatSeconds(secondsLeft)}</div>;
}