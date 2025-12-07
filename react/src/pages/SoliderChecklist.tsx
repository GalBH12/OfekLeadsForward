/**
 * SoliderChecklistPage Component
 * -----------------------------------------------------
 * Renders the personal checklist page for soldiers.
 * Fetches the user's checklist tasks from the API on mount.
 * Displays a loading indicator while fetching data.
 * Calculates and displays progress as a percentage of completed tasks.
 * Shows a vertical progress bar on the left side.
 * Lists all tasks, supporting both single tasks and grouped tasks.
 * Allows expanding groups to view sub-tasks and their completion status.
 * Provides a close button to exit the checklist view.
 * Displays a message if there are no tasks to show.
 */

import React, { useEffect, useState } from "react";
import type { Task } from "../types";

const SoliderChecklistPage: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [taskList, setTaskList] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openedGroupIndex, setOpenedGroupIndex] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch("/api/my-checklist", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setTaskList(data.tasks || []);
        setIsLoading(false);
      });
  }, []);

  // Calculates the total number of tasks (including sub-tasks in groups)
  const totalTasks = taskList.reduce((sum, task) => {
    if (task.type === "group" && Array.isArray(task.items)) {
      return sum + task.items.length;
    }
    return sum + 1;
  }, 0);

  // Calculates the number of completed tasks
  const completedTasks = taskList.reduce((sum, task) => {
    if (task.type === "group" && Array.isArray(task.items)) {
      return sum + task.items.filter((item: any) => item.done).length;
    }
    return sum + (task.done ? 1 : 0);
  }, 0);

  // Calculates the progress percentage
  const progressPercent = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  if (isLoading)
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(255,255,255,0.9)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          direction: "rtl"
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 20, marginBottom: 12 }}>טוען נתונים...</div>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              border: "4px solid #eee",
              borderTopColor: "#3498db",
              animation: "spin 1s linear infinite",
              margin: "0 auto"
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );

  /**
   * Renders the checklist UI, including progress bar, task list,
   * group expansion, and close button.
   */
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        background: "#f9f9f9",
        direction: "rtl",
        zIndex: 1000
      }}
    >
      <div
        style={{
          maxWidth: 600,
          margin: "48px auto",
          borderRadius: 16,
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          padding: 32,
          background: "#fff",
          position: "relative",
          display: "flex"
        }}
      >
        {/* Progress bar on the left side */}
        <div style={{
          order: 2,
          width: 48,
          minWidth: 48,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          marginRight: 24
        }}>
          <div style={{
            width: 24,
            height: 500,
            background: "#eee",
            borderRadius: 12,
            position: "relative",
            overflow: "hidden",
            border: "2px solid #4caf50"
          }}>
            <div style={{
              width: "100%",
              height: `${progressPercent}%`,
              background: "#4caf50",
              position: "absolute",
              top: 0,
              left: 0,
              transition: "height 0.3s",
              borderRadius: progressPercent > 95 ? "12px" : "0 0 12px 12px"
            }} />
          </div>
          <div style={{ marginTop: 12, fontSize: 14, color: "#4caf50", fontWeight: 600 }}>
            {progressPercent}%
          </div>
        </div>
        {/* Task list content */}
        <div style={{ flex: 1, order: 1 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginBottom: 8, marginTop: -16 }}>
            <h2 style={{ margin: 0, fontSize: 22, marginLeft: "auto" }}>מעקב משימות אישיות</h2>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                color: "#000000ff",
                border: "none",
                borderRadius: "50%",
                width: 32,
                height: 32,
                fontSize: 40,
                cursor: "pointer",
                marginRight: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
              aria-label="סגור"
            >
              ×
            </button>
          </div>
          <p style={{ textAlign: "center", color: "#555", marginBottom: 32 }}>
            כאן תוכל לראות את כל המשימות שעליך להשלים בדרך לקצונה.
          </p>
          <ul
            style={{
              listStyle: "none",
              padding: 0,
              maxHeight: 350,
              overflowY: "auto"
            }}
          >
            {taskList.length === 0 && (
              <li style={{ textAlign: "center", color: "#888" }}>אין משימות להצגה כרגע.</li>
            )}
            {taskList.map((task, idx) => (
              <div key={idx} style={{ marginBottom: 18 }}>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: 10,
                    boxShadow: "0 1px 6px rgba(0,0,0,0.04)",
                    padding: "16px 18px",
                    cursor: task.type === "group" ? "pointer" : "default",
                    textAlign: "right",
                    display: "flex",
                    alignItems: "center",
                    gap: 12
                  }}
                  onClick={() => task.type === "group" && setOpenedGroupIndex(idx)}
                >
                  <span style={{ fontSize: 22 }}>
                    {task.done ? "✅" : "⬜"}
                  </span>
                  <div>
                    <span style={{ fontWeight: 600 }}>{task.title}</span>
                    <div style={{ marginTop: 4, color: "#888", fontSize: 15 }}>{task.details}</div>
                  </div>
                </div>
                {/* Inner list for group tasks */}
                {task.type === "group" && openedGroupIndex === idx && (
                  <ul style={{ listStyle: "none", padding: "8px 0 0 0" }}>
                    {Array.isArray(task.items) &&
                      (task.items as unknown as Array<{ done: boolean; title: string; details: string }>).map((item, i) => (
                        <li key={i} style={{ display: "flex", alignItems: "flex-start", marginBottom: 6, textAlign: "right" }}>
                          <span style={{ fontSize: 18, marginRight: 8 }}>{item.done ? "✅" : "⬜"}</span>
                          <div>
                            <span style={{ fontWeight: 500 }}>{item.title}</span>
                            <div style={{ marginTop: 2, color: "#888", fontSize: 14 }}>{item.details}</div>
                          </div>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default SoliderChecklistPage;