// SoliderChecklistPage Component

import React, { useEffect, useState } from "react";
import type { Task } from "../types";

const SoliderChecklistPage: React.FC<{ onClose: () => void }> = ({
  onClose
}) => {
  const [taskList, setTaskList] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openedGroupIndex, setOpenedGroupIndex] = useState<number | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadChecklist = async () => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const token = localStorage.getItem("token");

        console.log("=================================");
        console.log("CHECKLIST PAGE LOADING");
        console.log("TOKEN EXISTS:", !!token);
        console.log("=================================");

        if (!token) {
          throw new Error("לא נמצא token של משתמש מחובר");
        }

        const response = await fetch("/api/my-checklist", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json"
          }
        });

        console.log("CHECKLIST STATUS:", response.status);
        console.log("CHECKLIST OK:", response.ok);
        console.log(
          "CHECKLIST CONTENT-TYPE:",
          response.headers.get("content-type")
        );

        const rawResponse = await response.text();

        console.log("CHECKLIST RAW RESPONSE:");
        console.log(rawResponse);

        if (!response.ok) {
          throw new Error(
            `השרת החזיר שגיאה ${response.status}: ${rawResponse}`
          );
        }

        let data: any;

        try {
          data = rawResponse ? JSON.parse(rawResponse) : null;
        } catch (jsonError) {
          console.error("JSON PARSE ERROR:", jsonError);

          throw new Error(
            `השרת לא החזיר JSON תקין. התגובה הייתה: ${rawResponse}`
          );
        }

        console.log("CHECKLIST PARSED DATA:");
        console.log(data);

        let tasks: Task[] = [];

        if (Array.isArray(data)) {
          tasks = data;
        } else if (Array.isArray(data?.tasks)) {
          tasks = data.tasks;
        }

        console.log("TASKS FOUND:", tasks.length);
        console.log("TASKS:", tasks);

        setTaskList(tasks);

        if (tasks.length === 0) {
          console.warn(
            "Checklist API succeeded, but no tasks were returned."
          );
        }
      } catch (error: any) {
        console.error("=================================");
        console.error("CHECKLIST FAILED");
        console.error(error);
        console.error("=================================");

        setTaskList([]);

        setErrorMessage(
          error?.message || "אירעה שגיאה בטעינת המשימות"
        );
      } finally {
        setIsLoading(false);
      }
    };

    loadChecklist();
  }, []);

  // =====================================================
  // Total number of tasks
  // =====================================================

  const totalTasks = taskList.reduce((sum, task) => {
    if (task.type === "group" && Array.isArray(task.items)) {
      return sum + task.items.length;
    }

    return sum + 1;
  }, 0);

  // =====================================================
  // Completed tasks
  // =====================================================

  const completedTasks = taskList.reduce((sum, task) => {
    if (task.type === "group" && Array.isArray(task.items)) {
      return (
        sum +
        task.items.filter((item: any) => Boolean(item.done)).length
      );
    }

    return sum + (task.done ? 1 : 0);
  }, 0);

  // =====================================================
  // Progress percentage
  // =====================================================

  const progressPercent =
    totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0;

  // =====================================================
  // Loading
  // =====================================================

  if (isLoading) {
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
          <div
            style={{
              fontSize: 20,
              marginBottom: 12
            }}
          >
            טוען נתונים...
          </div>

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

          <style>
            {`
              @keyframes spin {
                to {
                  transform: rotate(360deg);
                }
              }
            `}
          </style>
        </div>
      </div>
    );
  }

  // =====================================================
  // Main UI
  // =====================================================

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
        {/* ================================================= */}
        {/* Progress bar */}
        {/* ================================================= */}

        <div
          style={{
            order: 2,
            width: 48,
            minWidth: 48,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 24
          }}
        >
          <div
            style={{
              width: 24,
              height: 400,
              background: "#eee",
              borderRadius: 12,
              position: "relative",
              overflow: "hidden",
              border: "2px solid #4caf50"
            }}
          >
            <div
              style={{
                width: "100%",
                height: `${progressPercent}%`,
                background: "#4caf50",
                position: "absolute",
                bottom: 0,
                left: 0,
                transition: "height 0.3s",
                borderRadius:
                  progressPercent > 95
                    ? "12px"
                    : "0 0 12px 12px"
              }}
            />
          </div>

          <div
            style={{
              marginTop: 12,
              fontSize: 14,
              color: "#4caf50",
              fontWeight: 600
            }}
          >
            {progressPercent}%
          </div>
        </div>

        {/* ================================================= */}
        {/* Tasks */}
        {/* ================================================= */}

        <div
          style={{
            flex: 1,
            order: 1
          }}
        >
          {/* Header */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              marginBottom: 8,
              marginTop: -16
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: 22,
                marginLeft: "auto"
              }}
            >
              מעקב משימות אישיות
            </h2>

            <button
              onClick={onClose}
              style={{
                background: "transparent",
                color: "#000",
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

          <p
            style={{
              textAlign: "center",
              color: "#555",
              marginBottom: 24
            }}
          >
            כאן תוכל לראות את כל המשימות שעליך להשלים בדרך
            לקצונה.
          </p>

          {/* ================================================= */}
          {/* Error */}
          {/* ================================================= */}

          {errorMessage && (
            <div
              style={{
                background: "#fff3f3",
                border: "1px solid #e57373",
                borderRadius: 8,
                padding: 12,
                marginBottom: 20,
                color: "#b71c1c",
                fontSize: 14,
                wordBreak: "break-word"
              }}
            >
              <strong>שגיאה בטעינת הצ׳קליסט:</strong>

              <div
                style={{
                  marginTop: 6
                }}
              >
                {errorMessage}
              </div>
            </div>
          )}

          {/* ================================================= */}
          {/* Debug info */}
          {/* ================================================= */}

          <div
            style={{
              fontSize: 13,
              color: "#777",
              marginBottom: 12,
              textAlign: "right"
            }}
          >
            נמצאו {taskList.length} קבוצות/משימות
          </div>

          {/* ================================================= */}
          {/* Task list */}
          {/* ================================================= */}

          <ul
            style={{
              listStyle: "none",
              padding: 0,
              maxHeight: 350,
              overflowY: "auto"
            }}
          >
            {!errorMessage && taskList.length === 0 && (
              <li
                style={{
                  textAlign: "center",
                  color: "#888"
                }}
              >
                השרת החזיר תשובה תקינה אך לא נמצאו משימות.
              </li>
            )}

            {taskList.map((task, idx) => (
              <li
                key={`${task.title}-${idx}`}
                style={{
                  marginBottom: 18
                }}
              >
                {/* Main task */}

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 10,
                    boxShadow:
                      "0 1px 6px rgba(0,0,0,0.04)",
                    padding: "16px 18px",

                    cursor:
                      task.type === "group"
                        ? "pointer"
                        : "default",

                    textAlign: "right",

                    display: "flex",
                    alignItems: "center",
                    gap: 12
                  }}
                  onClick={() => {
                    if (task.type !== "group") {
                      return;
                    }

                    setOpenedGroupIndex(
                      openedGroupIndex === idx
                        ? null
                        : idx
                    );
                  }}
                >
                  <span
                    style={{
                      fontSize: 22
                    }}
                  >
                    {task.done ? "✅" : "⬜"}
                  </span>

                  <div>
                    <span
                      style={{
                        fontWeight: 600
                      }}
                    >
                      {task.title}
                    </span>

                    <div
                      style={{
                        marginTop: 4,
                        color: "#888",
                        fontSize: 15
                      }}
                    >
                      {task.details}
                    </div>
                  </div>
                </div>

                {/* ================================================= */}
                {/* Group items */}
                {/* ================================================= */}

                {task.type === "group" &&
                  openedGroupIndex === idx && (
                    <ul
                      style={{
                        listStyle: "none",
                        padding: "8px 16px 0 0",
                        borderRight: "2px solid #eee",
                        marginTop: 4
                      }}
                    >
                      {Array.isArray(task.items) &&
                        task.items.map(
                          (item: any, itemIndex: number) => (
                            <li
                              key={`${item.title}-${itemIndex}`}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                marginBottom: 8,
                                textAlign: "right",
                                gap: 10
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 18
                                }}
                              >
                                {item.done ? "✅" : "⬜"}
                              </span>

                              <div>
                                <span
                                  style={{
                                    fontWeight: 500
                                  }}
                                >
                                  {item.title}
                                </span>

                                <div
                                  style={{
                                    marginTop: 2,
                                    color: "#888",
                                    fontSize: 14
                                  }}
                                >
                                  {item.details}
                                </div>
                              </div>
                            </li>
                          )
                        )}
                    </ul>
                  )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default SoliderChecklistPage;