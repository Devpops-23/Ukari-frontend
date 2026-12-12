"use client";

import { useEffect, useState } from "react";

interface EnforcementLog {
  order_id?: string | number;
  traveler_id?: string | number;
  action?: string;
  timestamp?: string;
  details?: unknown;
}

export default function AdminEnforcementLogs() {
  const [logs, setLogs] = useState<EnforcementLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadLogs() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/enforcement/logs`,
          {
            headers: {
              Authorization: `Bearer ${token || ""}`,
            },
          }
        );

        if (!res.ok) {
          throw new Error("Unable to load enforcement logs");
        }

        const data: { logs?: EnforcementLog[] } = await res.json();

        if (active) {
          setLogs(data.logs || []);
        }
      } catch (error) {
        console.error("Enforcement logs error:", error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadLogs();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading enforcement logs...</div>;
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Enforcement Logs</h1>

      {logs.length === 0 && <p>No enforcement actions recorded.</p>}

      {logs.map((log, idx) => (
        <div key={`${log.order_id ?? "log"}-${idx}`} style={card}>
          <p><strong>Order ID:</strong> {log.order_id ?? "—"}</p>
          <p><strong>Traveler ID:</strong> {log.traveler_id ?? "—"}</p>
          <p><strong>Action:</strong> {log.action ?? "—"}</p>
          <p>
            <strong>Timestamp:</strong>{" "}
            {log.timestamp
              ? new Date(log.timestamp).toLocaleString()
              : "—"}
          </p>

          {log.details != null && (
            <pre style={detailsBox}>
              {JSON.stringify(log.details, null, 2)}
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}

const card = {
  border: "1px solid #ccc",
  padding: 20,
  borderRadius: 8,
  marginBottom: 20,
};

const detailsBox = {
  background: "#f7f7f7",
  padding: 10,
  borderRadius: 6,
  marginTop: 6,
  fontSize: 13,
};
