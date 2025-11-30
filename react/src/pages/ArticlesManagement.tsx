import { useState, useEffect } from "react";
import AlternatingArticles from "./AlternatingArticles";

interface Unit {
  unitId: string;
  name: string;
}

export default function ArticlesManagement() {
  const [unitList, setUnitList] = useState<Unit[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("0");

  useEffect(() => {
    // טען את כל היחידות
    fetch("/api/all-units", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
      .then(response => response.json())
      .then(data => {
        const uniqueUnits: Unit[] = [
          { unitId: "0", name: "כללי - Slot 0" },
          { unitId: "1", name: "כללי - Slot 1" },
          ...data.map((unit: any) => ({
            unitId: unit.unitId,
            name: unit.unitName || unit.unitId
          }))
        ];
        setUnitList(uniqueUnits);
      });
  }, []);

  return (
    <div style={{ padding: 20 }}>
      <h1>ניהול כתבות - Admin</h1>
      
      <div style={{ marginBottom: 20 }}>
        <label>בחר יחידה: </label>
        <select value={selectedUnitId} onChange={event => setSelectedUnitId(event.target.value)}>
          {unitList.map(unit => (
            <option key={unit.unitId} value={unit.unitId}>
              {unit.name}
            </option>
          ))}
        </select>
      </div>

      <AlternatingArticles isAdmin={true} slot={selectedUnitId} />
    </div>
  );
}