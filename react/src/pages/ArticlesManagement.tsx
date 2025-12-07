/**
 * ArticlesManagement Component
 * -----------------------------------------------------
 * Admin interface for managing articles by unit.
 * Loads the list of units from the API and allows selection of a unit.
 * Displays the AlternatingArticles component for the selected unit and slot.
 * Supports editing and managing articles for each unit.
 */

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
    // Loads all units from the API and sets the unit list
    fetch("/api/all-units", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
      .then(response => response.json())
      .then(data => {
        const uniqueUnits: Unit[] = [
          { unitId: "0", name: "General - Slot 0" },
          { unitId: "1", name: "General - Slot 1" },
          ...data.map((unit: any) => ({
            unitId: unit.unitId,
            name: unit.unitName || unit.unitId
          }))
        ];
        setUnitList(uniqueUnits);
      });
  }, []);

  /**
   * Renders the articles management UI, including unit selection dropdown
   * and the AlternatingArticles component for the selected unit.
   */
  return (
    <div style={{ padding: 20 }}>
      <h1>Articles Management - Admin</h1>
      
      <div style={{ marginBottom: 20 }}>
        <label>Select Unit: </label>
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