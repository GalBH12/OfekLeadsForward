import { useState, useEffect } from "react";
import AlternatingArticles from "./AlternatingArticles";

interface Unit {
  unitId: string;
  name: string;
}

export default function ArticlesManagement() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<string>("0");

  useEffect(() => {
    // טען את כל היחידות
    fetch("/api/all-units", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
      .then(res => res.json())
      .then(data => {
        const uniqueUnits = [
          { unitId: "0", name: "כללי - Slot 0" },
          { unitId: "1", name: "כללי - Slot 1" },
          ...data.map((u: any) => ({ unitId: u.unitId, name: u.unitName || u.unitId }))
        ];
        setUnits(uniqueUnits);
      });
  }, []);

  return (
    <div style={{ padding: 20 }}>
      <h1>ניהול כתבות - Admin</h1>
      
      <div style={{ marginBottom: 20 }}>
        <label>בחר יחידה: </label>
        <select value={selectedUnit} onChange={e => setSelectedUnit(e.target.value)}>
          {units.map(u => (
            <option key={u.unitId} value={u.unitId}>
              {u.name}
            </option>
          ))}
        </select>
      </div>

      <AlternatingArticles isAdmin={true} slot={selectedUnit} />
    </div>
  );
}