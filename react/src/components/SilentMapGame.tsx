import { useEffect, useState } from "react";
import { shuffleArray } from "../utils/shuffle";

const cities = [
  "קרית שמונה", "צפת", "נהריה", "עפולה", "אילת", "עזה", "ערד", "קרית גת",
  "ירושלים", "מצפה רמון", "תל אביב", "קצרין", "טבריה", "חיפה", "באר שבע",
  "עין גדי", "חדרה", "נתניה", "דימונה", "בית שאן", "עכו", "אשדוד", "ירוחם", "זכרון יעקב", "אשקלון"
];

const dropZones = [
  { top: 6.8, left: 64.6 /*1*/ }, { top: 9.4, left: 57 /*2*/ }, { top: 14.8, left: 47 /*3*/ },
  { top: 24.4, left: 54 /*4*/ }, { top: 85.3, left: 41.3 /*5*/ }, { top: 50, left: 8.6 /*6*/ },
  { top: 54.8, left: 47.8 /*7*/ }, { top: 46.5, left: 33.8/*8*/ }, { top: 38, left: 55.6 /*9*/ },
  { top: 65.2, left: 37.5 /*10*/ }, { top: 32, left: 24.5 /*11*/ }, { top: 11.4, left: 77.8 /*12*/ },
  { top: 17.5, left: 58.3 /*13*/ }, { top: 19, left: 30.7 /*14*/ }, { top: 54.3, left: 27.5 /*15*/ },
  { top: 47.8, left: 49.8 /*16*/ }, { top: 24.4, left: 28.2 /*17*/ }, { top: 29, left: 27.5 /*18*/ },
  { top: 57.8, left: 35.600 /*19*/ }, { top: 24.3, left: 70 /*20*/ }, { top: 15.2, left: 35 /*21*/ },
  { top: 36.8, left: 19.4 /*22*/ }, { top: 61.3, left: 34 /*23*/ }, { top: 23, left: 41.6 /*24*/ },
  { top: 40.5, left: 13 /*25*/ }
];

export default function SilentMapGame({ onClose }: { onClose: () => void }) {
  // בהתחלה - כל הערים במקומות הנכונים
  const [zones, setZones] = useState(
    dropZones.map((pos, i) => ({
      ...pos,
      idx: i + 1,
      label: cities[i],
      correct: null as boolean | null,
      cityName: cities[i]
    }))
  );
  const [cityList, setCityList] = useState<{ name: string; idx: number }[]>([]);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [closed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [activeZoneIdx, setActiveZoneIdx] = useState<number | null>(null);
  const [showCheck, setShowCheck] = useState(false); // <-- add this

  // Prevent background scroll when the game is open
  useEffect(() => {
    const origBody = document.body.style.overflow;
    const origHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = origBody;
      document.documentElement.style.overflow = origHtml;
    };
  }, []);

  // When a city is clicked, select it
  const handleCityClick = (name: string) => {
    setSelectedCity(name === selectedCity ? null : name);
  };

  // When a circle is clicked, attach the selected city if correct
  const handleZoneClick = (zoneIdx: number) => {
    setActiveZoneIdx(zoneIdx);
    if (!selectedCity) return;

    setZones(zs => {
      const z = zs.find(z => z.idx === zoneIdx);
      let prevCity: string | null = null;
      if (z && z.label !== z.idx.toString()) {
        prevCity = z.label;
      }
      // עדכון העיגול
      const newZones = zs.map(z =>
        z.idx === zoneIdx
          ? { ...z, label: selectedCity }
          : z
      );
      // עדכון רשימת הערים
      setCityList(list => {
        let updated = list.filter(c => c.name !== selectedCity);
        if (prevCity) {
          updated = [...updated, { name: prevCity, idx: cities.findIndex(c => c === prevCity) + 1 }];
        }
        return updated;
      });
      setSelectedCity(null);
      setChecked(false); // reset check state on change
      return newZones;
    });
  };

  // Check answers
  const handleCheck = () => {
    setZones(zs =>
      zs.map(z => {
        if (cities[z.idx - 1] === z.label) {
          return { ...z, correct: true };
        } else if (z.label !== z.idx.toString()) {
          return { ...z, correct: false };
        } else {
          return { ...z, correct: null };
        }
      })
    );
    setChecked(true);
  };

  // Reset check state when returning a city
  const handleReturn = (z: any) => {
    setCityList(list => [
      ...list,
      { name: z.label, idx: cities.findIndex(c => c === z.label) + 1 }
    ]);
    setZones(zs =>
      zs.map(zz =>
        zz.idx === z.idx
          ? { ...zz, label: zz.idx.toString(), correct: null }
          : zz
      )
    );
    setChecked(false);
  };

  // Put all cities in the correct position
  const handleAutoFill = () => {
    setZones(zs =>
      zs.map((z, i) => ({
        ...z,
        label: (i + 1).toString(),
        correct: null
      }))
    );
    const shuffled = shuffleArray(cities.map((name, i) => ({ name, idx: i + 1 })));
    setCityList(shuffled);
    setChecked(false);
    setSelectedCity(null);
    setShowCheck(true); // <-- show בדוק after בלגן
  };

  // Color logic
  const getCircleStyle = (z: any): React.CSSProperties => {
    let borderColor = "#2980b9"; // blue default
    let color = "#2980b9";
    let background = "rgba(255,255,255,0.7)";
    if (checked && z.label !== z.idx.toString()) {
      if (z.correct === true) {
        borderColor = "#2ecc40"; // green
        color = "#2ecc40";
        background = "#eaffea";
      } else if (z.correct === false) {
        borderColor = "#c00"; // red
        color = "#c00";
        background = "#ffeaea";
      }
    }
    return {
      position: "absolute",
      top: `${z.top}%`,
      left: `${z.left}%`,
      minWidth: 38,
      minHeight: 38,
      padding: "0 6px",
      border: `2px dashed ${borderColor}`,
      borderRadius: "50%",
      textAlign: "center",
      fontWeight: "bold",
      color,
      background,
      cursor: selectedCity ? "pointer" : "default",
      fontSize: "0.95em",
      userSelect: "none",
      transition: "background 0.2s, color 0.2s, border 0.2s",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      whiteSpace: "nowrap"
    };
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center"
      }}
      onClick={() => setActiveZoneIdx(null)}
    >
      <div
        style={{
          width: "100vw", height: "100vh", display: "flex", flexDirection: "row", position: "relative"
        }}
        onClick={e => e.stopPropagation()}
      >
        <div
          style={{
            flex: 1, position: "relative", background: "#ffffffff url('/miktzohi_book/מבחן מפת ישראל.png') center center/contain no-repeat"
          }}
        >
          {zones.map(z =>
            <div
              key={z.idx}
              onClick={() => handleZoneClick(z.idx)}
              style={{
                ...getCircleStyle(z),
                zIndex: activeZoneIdx === z.idx ? 10001 : 1,
                boxShadow: activeZoneIdx === z.idx ? "0 0 16px 4px #2980b9" : undefined,
                transform: activeZoneIdx === z.idx ? "scale(1.12)" : undefined,
                transition: "all 0.2s"
              }}
            >
              {z.label !== z.idx.toString() ? z.label : ""}
              {z.label !== z.idx.toString() && (
                <button
                  onClick={e => {
                    e.stopPropagation();
                    handleReturn(z);
                  }}
                  style={{
                    background: "none",
                    color: "#1565c0", // כחול כהה ובולט
                    border: "none",
                    width: 24,
                    height: 24,
                    fontSize: 22,
                    fontWeight: "bold",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: "22px",
                    position: "absolute",
                    top: -10,
                    right: -12,
                    zIndex: 2,
                    textShadow: "0 2px 6px #fff, 0 0 2px #1565c0"
                  }}
                  title="החזר לעיר"
                >↩</button>
              )}
            </div>
          )}
        </div>
      </div>
      {/* רשימת ערים בתחתית */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          background: "#222",
          color: "#fff",
          borderTop: "1px solid #444",
          padding: "8px 0",
          overflowX: "auto",
          boxShadow: "0 -2px 16px #111",
          display: closed ? "none" : "block",
          boxSizing: "border-box",
          zIndex: 10001,
          whiteSpace: "nowrap"
        }}
      >
        <div
          style={{
            display: "inline-flex",
            flexDirection: "row",
            gap: 6,
            alignItems: "center",
            minWidth: "max-content"
          }}
        >
          {cityList.map(city => (
            <div
              key={city.idx}
              onClick={() => handleCityClick(city.name)}
              style={{
                padding: "6px 8px",
                background: selectedCity === city.name ? "#2980b9" : "#444",
                border: selectedCity === city.name ? "2px solid #fff" : "1px solid #88a",
                borderRadius: 5,
                cursor: "pointer",
                textAlign: "center",
                fontSize: "0.95em",
                color: "#fff",
                margin: 0,
                userSelect: "none",
                minWidth: 48,
                height: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: selectedCity === city.name ? "bold" : "normal"
              }}
            >
              {city.name}
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          position: "fixed",
          top: 24,
          left: 24,
          display: "flex",
          flexDirection: "column",
          gap: 12,
          zIndex: 10000,
        }}
      >
        <button
          onClick={onClose}
          style={{
            background: "#2980b9",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "8px 16px",
            fontSize: "1.1em",
            cursor: "pointer",
            margin: 0,
          }}
        >
          סגור
        </button>
        {showCheck && (
          <button
            onClick={handleCheck}
            style={{
              background: "#27ae60",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "8px 16px",
              fontSize: "1.1em",
              cursor: "pointer",
              margin: 0,
            }}
          >
            בדוק
          </button>
        )}
        <button
          onClick={handleAutoFill}
          style={{
            background: "#f39c12",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "8px 16px",
            fontSize: "1.1em",
            cursor: "pointer",
            margin: 0,
          }}
        >
          בלגן
        </button>
      </div>
    </div>
  );
}