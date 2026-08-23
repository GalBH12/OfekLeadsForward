/**
 * useTimer Hook
 * -----------------------------------------------------
 * Provides a countdown timer with reset and expiration callback support.
 * Manages timer state and interval cleanup.
 * Calls onExpire when the timer reaches zero.
 */

import { useEffect, useRef, useState } from "react";

export default function useTimer(initialSeconds: number, onExpire?: () => void) {
  // State for remaining seconds in the countdown
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  // Ref to track if the timer is running
  const isRunningRef = useRef(true);
  const onExpireRef = useRef(onExpire);
  const [timerVersion, setTimerVersion] = useState(0);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    isRunningRef.current = true;
    const intervalId = setInterval(() => {
      setRemainingSeconds(currentSeconds => {
        if (!isRunningRef.current) return currentSeconds;
        if (currentSeconds <= 1) {
          clearInterval(intervalId);
          onExpireRef.current?.();
          return 0;
        }
        return currentSeconds - 1;
      });
    }, 1000);
    return () => {
      isRunningRef.current = false;
      clearInterval(intervalId);
    };
  }, [timerVersion]);

  // Resets the timer to the initial or specified number of seconds
  const resetTimer = (newSeconds?: number) => {
    setRemainingSeconds(newSeconds ?? initialSeconds);
    setTimerVersion((version) => version + 1);
  };

  // Returns timer state and reset function
  return { remainingSeconds, resetTimer };
}
