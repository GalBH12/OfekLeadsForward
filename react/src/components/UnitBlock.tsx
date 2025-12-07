/**
 * UnitBlock Component
 * -----------------------------------------------------
 * Displays a block for a unit, including the commander and a grid of soldiers.
 * Shows the commander at the top with avatar and title.
 * Renders SoldierCard components for all soldiers except the commander.
 * Supports selecting a soldier via the onSelect callback.
 */

import type { Soldier } from "../types";
import SoldierCard from "./SoldierCard";

export default function UnitBlock({
  unitName,
  soldiers,
  commander,
  onSelect
}: {
  unitName: string;
  soldiers: Soldier[];
  commander?: Soldier;
  onSelect: (soldier: Soldier) => void;
}) {
  // Filters out the commander from the soldiers list
  const soldiersWithoutCommander = soldiers.filter(soldier => soldier.role !== "commander");

  /**
   * Renders the unit block UI, including commander info and soldier grid.
   */
  return (
    <div style={{ marginBottom: 32 }}>
      <h3 style={{ margin: "16px 0 8px 0", color: "#3498db" }}>{unitName}</h3>
      {commander && (
        <div style={{ display: "flex", alignItems: "center", gap: 16, background: "#f3f8ff", borderRadius: 12, padding: 12, marginBottom: 12 }}>
          <img src={`/api/profile/avatar/${commander._id}`} style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover" }} />
          <div>
            <div style={{ fontWeight: "bold" }}>{commander.displayName}</div>
            <div style={{ color: "#3498db", fontWeight: "bold" }}>מפקד/ת מסגרת</div>
          </div>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
        {soldiersWithoutCommander.map(soldier => <SoldierCard key={soldier._id} soldier={soldier} onClick={onSelect} />)}
      </div>
    </div>
  );
}