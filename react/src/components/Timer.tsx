export function formatSeconds(s: number) {
  const mm = Math.floor(s / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function Timer({ secondsLeft }: { secondsLeft: number }) {
  return <div aria-live="polite">{formatSeconds(secondsLeft)}</div>;
}