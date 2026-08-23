/**
 * SportTest Component
 * -----------------------------------------------------
 * Renders the sport test interface for users to record and track their physical test results.
 * Supports automatic GPS-based distance tracking for a 2km run, including timer and distance calculation.
 * Allows users to input the number of push-ups performed.
 * Determines pass/fail status based on gender, distance, and run time.
 * Saves test results locally and sends them to the backend API.
 * Displays a list of previous test results, both from local storage and the server.
 * Handles errors related to GPS, network, and input validation.
 * Provides controls to start, stop, and reset the run, as well as to view past results.
 * Cleans up timers and GPS watchers on component unmount.
 */

import React, { useState, useRef, useEffect } from "react";
import "../styles/SportTest.css";

interface SportTestProps {
  gender: "זכר" | "נקבה";
  onSave?: (result: TestResult[]) => void;
  onClose?: () => void;
}

interface TestResult {
  distance: number;
  time: string;
  pushUps: number;
  date: string;
  passed?: boolean;
}

const PASS_TIME_MALE = "16:44";
const PASS_TIME_FEMALE = "21:00";

// Formats seconds as mm:ss string
function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes < 10 ? "0" : ""}${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
}

// Calculates distance between two GPS points using the Haversine formula
function calcDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const earthRadiusKm = 6371; // kilometers
  const deltaLat = (lat2 - lat1) * Math.PI / 180;
  const deltaLon = (lon2 - lon1) * Math.PI / 180;
  const haversineA =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1 * Math.PI / 180) *
      Math.cos(lat2 * Math.PI / 180) *
      Math.sin(deltaLon / 2) *
      Math.sin(deltaLon / 2);
  const angularDistance = 2 * Math.atan2(Math.sqrt(haversineA), Math.sqrt(1 - haversineA));
  return earthRadiusKm * angularDistance;
}

// Determines if the test is passed based on gender, distance, and time
function didPassTest(gender: "זכר" | "נקבה", distance: number, time: string) {
  // Must run at least 2km
  if (distance < 2) return false;
  // Compare time (format mm:ss)
  const [minutes, seconds] = time.split(":").map(Number);
  const totalSeconds = minutes * 60 + seconds;
  const passSeconds = gender === "זכר"
    ? 16 * 60 + 44
    : 21 * 60 + 0;
  return totalSeconds <= passSeconds;
}

const SportTest: React.FC<SportTestProps> = ({ gender, onSave, onClose }) => {
  // Timer state
  const [timer, setTimer] = useState(0);
  const [, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);

  // GPS tracking state
  const [tracking, setTracking] = useState(false);
  const [, setPositions] = useState<{ lat: number; lon: number }[]>([]);
  const watchIdRef = useRef<number | null>(null);

  // Run result and distance state
  const [runResult, setRunResult] = useState<string>("");
  const [distance, setDistance] = useState<number>(0);
  // Push-ups input state (string for editable input)
  const [pushUps, setPushUps] = useState<string>("");

  // Saved test results
  const [results, setResults] = useState<TestResult[]>([]);
  const [showResults, setShowResults] = useState(false);

  // Error message state
  const [error, setError] = useState<string>("");

  // Starts the timer for the run
  const startTimer = () => {
    setRunning(true);
    intervalRef.current = window.setInterval(() => setTimer(previousTime => previousTime + 1), 1000);
  };
  // Stops the timer and records the run result
  const stopTimer = () => {
    setRunning(false);
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setRunResult(formatTime(timer));
  };
  // Resets the timer, distance, and tracking state
  const resetTimer = () => {
    setRunning(false);
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setTimer(0);
    setRunResult("");
    setDistance(0);
    setPositions([]);
    setTracking(false);
    setError("");
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  // Starts GPS tracking for the run
  const startTracking = () => {
    setError("");
    setTracking(true);
    setPositions([]);
    setDistance(0);
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        pos => {
          const { latitude, longitude } = pos.coords;
          setPositions(previousPositions => {
            if (previousPositions.length > 0) {
              const last = previousPositions[previousPositions.length - 1];
              const increment = calcDistance(last.lat, last.lon, latitude, longitude);
              setDistance(dist => dist + increment);
            }
            return [...previousPositions, { lat: latitude, lon: longitude }];
          });
        },
        err => {
          setError("שגיאה בקבלת מיקום: " + err.message);
          setTracking(false);
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
      );
      startTimer();
    } else {
      setError("המכשיר שלך לא תומך במיקום GPS");
    }
  };

  // Stops GPS tracking and timer
  const stopTracking = () => {
    setTracking(false);
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    stopTimer();
  };

  // Handles saving the test result locally and to the backend
  const handleSave = async () => {
    if (distance < 0.01) {
      setError("לא נמדד מרחק ריצה תקין.");
      return;
    }
    const passed = didPassTest(gender, distance, runResult);
    const pushUpsNum = pushUps === "" ? 0 : Number(pushUps);

    const newResult: TestResult = {
      distance: Number(distance.toFixed(2)),
      time: runResult,
      pushUps: pushUpsNum,
      date: new Date().toLocaleString("he-IL"),
      passed
    };

    // Save locally
    const updatedResults = [newResult, ...results];
    setResults(updatedResults);
    localStorage.setItem("sportTestResults", JSON.stringify(updatedResults));

    // Save to backend API
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("/api/sport-tests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        credentials: "include",
        body: JSON.stringify({
          gender,
          distance: newResult.distance,
          time: newResult.time,
          pushUps: pushUpsNum,
          passed
        })
      });
      if (!response.ok) throw new Error(`Save failed: ${response.status}`);
    } catch (e) {
      setError("שמירת תוצאה לבסיס הנתונים נכשלה.");
    }

    // Reset UI after saving
    setRunResult("");
    setPushUps("");
    setTimer(0);
    setDistance(0);
    setPositions([]);
    setError("");
    if (onSave) onSave(updatedResults);
    if (onClose) onClose();
  };

  // Loads saved results from localStorage on mount and cleans up on unmount
  useEffect(() => {
    const saved = localStorage.getItem("sportTestResults");
    if (saved) {
      setResults(JSON.parse(saved));
    }
    // Cleanup timers and GPS watchers on unmount
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Fetches test results from the backend API
  const fetchResultsFromDB = async () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const response = await fetch("/api/sport-tests/me", {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include"
        });
        if (response.ok) {
          const serverResults = await response.json();
          const mapped: TestResult[] = serverResults.map((record: any) => ({
            distance: record.distance,
            time: record.time,
            pushUps: record.pushUps ?? 0,
            date: new Date(record.date ?? record.createdAt).toLocaleString("he-IL")
          }));
          setResults(mapped);
        }
      } catch {
        setError("שגיאה בטעינת תוצאות מהשרת.");
      }
    }
  };

  /**
   * Renders the sport test UI, including run tracking, push-up input,
   * save and results buttons, error messages, and previous results list.
   */
  return (
    <div className="sport-test-card">
      <h3 className="sport-test-title">מבחן ספורט</h3>
      <div className="sport-test-section">
        <strong>ריצה (מעקב אוטומטי)</strong>
        <div>
          ציון עובר ל-2 ק״מ ({gender === "זכר" ? "זכר" : "נקבה"}):{" "}
          <b>{gender === "זכר" ? PASS_TIME_MALE : PASS_TIME_FEMALE}</b>
        </div>
        <div className="sport-test-timer">{formatTime(timer)}</div>
        <div className="sport-test-distance">מרחק נמדד: <b>{distance.toFixed(2)} ק״מ</b></div>
        {!tracking ? (
          <button onClick={startTracking} className="sport-test-btn">התחל ריצה</button>
        ) : (
          <button onClick={stopTracking} className="sport-test-btn">עצור ריצה</button>
        )}
        <button onClick={resetTimer} className="sport-test-btn reset">אפס</button>
        {runResult && <div>הזמן שלך: <b>{runResult}</b></div>}
        {error && <div className="sport-test-error">{error}</div>}
      </div>
      <div className="sport-test-section">
        <strong>כמות שכיבות סמיכה</strong>
        <input
          type="number"
          min={0}
          value={pushUps}
          onChange={e => setPushUps(e.target.value)}
          className="sport-test-input"
        />
      </div>
      <button
        onClick={handleSave}
        className="sport-test-btn"
        disabled={!runResult && pushUps === ""}
      >
        שמור תוצאות
      </button>
      <button
        onClick={() => {
          fetchResultsFromDB();
          setShowResults(r => !r);
        }}
        className="sport-test-btn secondary"
      >
        תוצאות מבחנים
      </button>
      {showResults && (
        <div className="sport-test-results">
          <h4 style={{ margin: "8px 0" }}>תוצאות אחרונות:</h4>
          {results.length === 0 && <div>אין תוצאות שמורות.</div>}
          <ul className="sport-test-result-list">
            {results.slice(0).reverse().map((resultItem, idx) => (
              <li key={idx} className="sport-test-result-item">
                <div>
                  <strong>מבחן {idx + 1} ({resultItem.date}):</strong>
                </div>
                <div>מרחק: {resultItem.distance} ק״מ</div>
                <div>זמן: {resultItem.time}</div>
                <div>שכיבות סמיכה: {resultItem.pushUps}</div>
                <div>
                  תוצאה:{" "}
                  {didPassTest(gender, resultItem.distance, resultItem.time)
                    ? <span style={{ color: "green" }}>עברת</span>
                    : <span style={{ color: "red" }}>לא עברת</span>
                  }
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SportTest;
