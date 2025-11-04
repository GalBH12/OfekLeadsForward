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

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes < 10 ? "0" : ""}${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
}

// Calculate distance between two GPS points (Haversine formula)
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

  // GPS tracking
  const [tracking, setTracking] = useState(false);
  const [, setPositions] = useState<{ lat: number; lon: number }[]>([]);
  const watchIdRef = useRef<number | null>(null);

  // Results
  const [runResult, setRunResult] = useState<string>("");
  const [distance, setDistance] = useState<number>(0);
  // keep pushUps as string so the input can be emptied while editing
  const [pushUps, setPushUps] = useState<string>("");

  // Saved tests
  const [results, setResults] = useState<TestResult[]>([]);
  const [showResults, setShowResults] = useState(false);

  // Error state
  const [error, setError] = useState<string>("");

  // Timer functions
  const startTimer = () => {
    setRunning(true);
    intervalRef.current = window.setInterval(() => setTimer(previousTime => previousTime + 1), 1000);
  };
  const stopTimer = () => {
    setRunning(false);
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setRunResult(formatTime(timer));
  };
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

  // GPS tracking functions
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

  const stopTracking = () => {
    setTracking(false);
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    stopTimer();
  };

  // Save results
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

    // Save locally (optional)
    const updatedResults = [newResult, ...results];
    setResults(updatedResults);
    localStorage.setItem("sportTestResults", JSON.stringify(updatedResults));

    // Save to DB
    try {
      const token = localStorage.getItem("token");
      await fetch("/api/sport-tests", {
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
          passed // <-- send to backend
        })
      });
    } catch (e) {
      setError("שמירת תוצאה לבסיס הנתונים נכשלה.");
    }

    // reset UI
    setRunResult("");
    setPushUps("");
    setTimer(0);
    setDistance(0);
    setPositions([]);
    setError("");
    if (onSave) onSave(updatedResults);
    if (onClose) onClose();
  };

  // Load saved results on mount
  useEffect(() => {
    const saved = localStorage.getItem("sportTestResults");
    if (saved) {
      setResults(JSON.parse(saved));
    }
    // Cleanup on unmount
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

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