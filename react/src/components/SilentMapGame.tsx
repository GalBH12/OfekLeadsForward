import { useEffect, useState } from "react";
import { shuffleArray } from "../utils/shuffle";
import "../styles/SilentMapGame.css";

const cities = [
  "קרית שמונה", "צפת", "נהריה", "עפולה", "אילת", "עזה", "ערד", "קרית גת",
  "ירושלים", "מצפה רמון", "תל אביב", "קצרין", "טבריה", "חיפה", "באר שבע",
  "עין גדי", "חדרה", "נתניה", "דימונה", "בית שאן", "עכו", "אשדוד", "ירוחם", "זכרון יעקב", "אשקלון"
];

const dropZones = [
  { top: 6.8, left: 64.6 }, { top: 9.4, left: 57 }, { top: 14.8, left: 47 },
  { top: 24.4, left: 54 }, { top: 85.3, left: 41.3 }, { top: 50, left: 8.6 },
  { top: 54.8, left: 47.8 }, { top: 46.5, left: 33.8 }, { top: 38, left: 55.6 },
  { top: 65.2, left: 37.5 }, { top: 32, left: 24.5 }, { top: 11.4, left: 77.8 },
  { top: 17.5, left: 58.3 }, { top: 19, left: 30.7 }, { top: 54.3, left: 27.5 },
  { top: 47.8, left: 49.8 }, { top: 24.4, left: 28.2 }, { top: 29, left: 27.5 },
  { top: 57.8, left: 35.6 }, { top: 24.3, left: 70 }, { top: 15.2, left: 35 },
  { top: 36.8, left: 19.4 }, { top: 61.3, left: 34 }, { top: 23, left: 41.6 },
  { top: 40.5, left: 13 }
];

interface Zone {
  top: number;
  left: number;
  zoneIndex: number;
  label: string;
  correct: boolean | null;
  cityName: string;
}

interface CityItem {
  name: string;
  cityIndex: number;
}

export default function SilentMapGame({ onClose }: { onClose: () => void }) {
  const [zones, setZones] = useState<Zone[]>(
    dropZones.map((position, zoneIdx) => ({
      ...position,
      zoneIndex: zoneIdx + 1,
      label: cities[zoneIdx],
      correct: null,
      cityName: cities[zoneIdx]
    }))
  );
  const [cityList, setCityList] = useState<CityItem[]>([]);
  const [selectedCityName, setSelectedCityName] = useState<string | null>(null);
  const [answersChecked, setAnswersChecked] = useState(false);
  const [activeZoneIndex, setActiveZoneIndex] = useState<number | null>(null);
  const [showCheckButton, setShowCheckButton] = useState(false);

  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
    };
  }, []);

  const handleCityClick = (cityName: string) => {
    setSelectedCityName(cityName === selectedCityName ? null : cityName);
  };

  const handleZoneClick = (zoneIndex: number) => {
    setActiveZoneIndex(zoneIndex);
    if (!selectedCityName) return;

    setZones(previousZones => {
      const currentZone = previousZones.find(zone => zone.zoneIndex === zoneIndex);
      let previousCityName: string | null = null;
      if (currentZone && currentZone.label !== currentZone.zoneIndex.toString()) {
        previousCityName = currentZone.label;
      }
      const updatedZones = previousZones.map(zone =>
        zone.zoneIndex === zoneIndex
          ? { ...zone, label: selectedCityName }
          : zone
      );
      setCityList(cityList => {
        let updatedList = cityList.filter(city => city.name !== selectedCityName);
        if (previousCityName) {
          updatedList = [
            ...updatedList,
            {
              name: previousCityName,
              cityIndex: cities.findIndex(city => city === previousCityName) + 1
            }
          ];
        }
        return updatedList;
      });
      setSelectedCityName(null);
      setAnswersChecked(false);
      return updatedZones;
    });
  };

  const handleCheckAnswers = () => {
    setZones(previousZones =>
      previousZones.map(zone => {
        if (cities[zone.zoneIndex - 1] === zone.label) {
          return { ...zone, correct: true };
        } else if (zone.label !== zone.zoneIndex.toString()) {
          return { ...zone, correct: false };
        } else {
          return { ...zone, correct: null };
        }
      })
    );
    setAnswersChecked(true);
  };

  const handleReturnCity = (zone: Zone) => {
    setCityList(cityList => [
      ...cityList,
      {
        name: zone.label,
        cityIndex: cities.findIndex(city => city === zone.label) + 1
      }
    ]);
    setZones(previousZones =>
      previousZones.map(zoneItem =>
        zoneItem.zoneIndex === zone.zoneIndex
          ? { ...zoneItem, label: zoneItem.zoneIndex.toString(), correct: null }
          : zoneItem
      )
    );
    setAnswersChecked(false);
  };

  const handleShuffleCities = () => {
    setZones(previousZones =>
      previousZones.map((zone, zoneIdx) => ({
        ...zone,
        label: (zoneIdx + 1).toString(),
        correct: null
      }))
    );
    const shuffledCities = shuffleArray(
      cities.map((name, cityIdx) => ({ name, cityIndex: cityIdx + 1 }))
    );
    setCityList(shuffledCities);
    setAnswersChecked(false);
    setSelectedCityName(null);
    setShowCheckButton(true);
  };

  return (
    <div
      className="silentMapGameOverlay"
      onClick={() => setActiveZoneIndex(null)}
    >
      <div
        className="silentMapGameContainer"
        onClick={e => e.stopPropagation()}
      >
        <div className="silentMapGameMapArea">
          {zones.map(zone =>
            <div
              key={zone.zoneIndex}
              className={
                "silentMapGameZone" +
                (answersChecked && zone.label !== zone.zoneIndex.toString()
                  ? zone.correct === true
                    ? " correct"
                    : zone.correct === false
                    ? " wrong"
                    : ""
                  : "") +
                (activeZoneIndex === zone.zoneIndex ? " active" : "")
              }
              style={{
                top: `${zone.top}%`,
                left: `${zone.left}%`,
                zIndex: activeZoneIndex === zone.zoneIndex ? 10001 : 1
              }}
              onClick={() => handleZoneClick(zone.zoneIndex)}
            >
              {zone.label !== zone.zoneIndex.toString() ? zone.label : ""}
              {zone.label !== zone.zoneIndex.toString() && (
                <button
                  className="silentMapGameReturnBtn"
                  onClick={e => {
                    e.stopPropagation();
                    handleReturnCity(zone);
                  }}
                  title="החזר לעיר"
                >↩</button>
              )}
            </div>
          )}
        </div>
      </div>
      {/* רשימת ערים בתחתית */}
      <div className="silentMapGameCityBar">
        <div className="silentMapGameCityList">
          {cityList.map(cityItem => (
            <div
              key={cityItem.cityIndex}
              className={
                "silentMapGameCityItem" +
                (selectedCityName === cityItem.name ? " selected" : "")
              }
              onClick={() => handleCityClick(cityItem.name)}
            >
              {cityItem.name}
            </div>
          ))}
        </div>
      </div>
      <div className="silentMapGameButtons">
        <button
          className="silentMapGameBtn"
          onClick={onClose}
        >
          סגור
        </button>
        {showCheckButton && (
          <button
            className="silentMapGameBtn check"
            onClick={handleCheckAnswers}
          >
            בדוק
          </button>
        )}
        <button
          className="silentMapGameBtn shuffle"
          onClick={handleShuffleCities}
        >
          בלגן
        </button>
      </div>
    </div>
  );
}