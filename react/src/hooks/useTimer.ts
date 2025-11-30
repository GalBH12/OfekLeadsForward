import { useEffect, useRef, useState } from "react";

export default function useTimer(initialSeconds: number, onExpire?: () => void) {
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const isRunningRef = useRef(true);

  useEffect(() => {
    isRunningRef.current = true;
    const intervalId = setInterval(() => {
      setRemainingSeconds(currentSeconds => {
        if (!isRunningRef.current) return currentSeconds;
        if (currentSeconds <= 1) {
          clearInterval(intervalId);
          if (onExpire) onExpire();
          return 0;
        }
        return currentSeconds - 1;
      });
    }, 1000);
    return () => {
      isRunningRef.current = false;
      clearInterval(intervalId);
    };
  }, []);

  const resetTimer = (newSeconds?: number) => {
    setRemainingSeconds(newSeconds ?? initialSeconds);
  };

  return { remainingSeconds, resetTimer };
}