import { useEffect, useRef, useState } from "react";

export default function useTimer(initialSeconds: number, onExpire?: () => void) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const runningRef = useRef(true);

  useEffect(() => {
    runningRef.current = true;
    const id = setInterval(() => {
      setSecondsLeft(s => {
        if (!runningRef.current) return s;
        if (s <= 1) {
          clearInterval(id);
          if (onExpire) onExpire();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      runningRef.current = false;
      clearInterval(id);
    };
  }, [initialSeconds, onExpire]);

  const reset = (newSeconds?: number) => {
    setSecondsLeft(newSeconds ?? initialSeconds);
  };

  return { secondsLeft, reset };
}