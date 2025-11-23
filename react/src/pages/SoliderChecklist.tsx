import React, { useEffect, useState } from "react";

const ChecklistPage: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // כאן תביא את כל המשימות מהשרת (רעיונות אישיים, סטטוס חוברות, סטטוס מבחנים)
    // דוגמה:
    const token = localStorage.getItem("token");
    fetch("/api/my-checklist", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setTasks(data.tasks || []);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>טוען...</div>;

  return (
    <div style={{ padding: 32 }}>
      <button onClick={onClose} style={{ float: "left", marginBottom: 16 }}>סגור</button>
      <h2 style={{ textAlign: "center" }}>מעקב משימות אישי</h2>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {tasks.map((task, idx) => (
          <li key={idx} style={{ marginBottom: 18 }}>
            <span style={{
              fontWeight: 600,
              color: task.done ? "#27ae60" : "#e74c3c"
            }}>
              {task.title}
            </span>
            <span style={{ marginRight: 12 }}>
              {task.done ? "✔️" : "❌"}
            </span>
            {task.details && <div style={{ fontSize: "0.95em", color: "#555" }}>{task.details}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ChecklistPage;