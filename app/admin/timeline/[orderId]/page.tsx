"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type TimelineEvent = {
  event?: string;
  timestamp?: string | number;
  details?: unknown;
};

type OrderTimeline = Record<string, TimelineEvent[]>;

export default function AdminOrderTimeline() {
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;

  const [timeline, setTimeline] = useState<OrderTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchTimeline() {
      setLoading(true);
      setError("");

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          setError("Admin login is required.");
          return;
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL;

        if (!apiUrl) {
          setError("API URL is not configured.");
          return;
        }

        const res = await fetch(
          `${apiUrl}/admin/orders/${orderId}/timeline`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || "Unable to load order timeline.");
        }

        setTimeline(data.timeline || null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load order timeline."
        );
      } finally {
        setLoading(false);
      }
    }

    if (orderId) {
      fetchTimeline();
    }
  }, [orderId]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading timeline...</div>;
  }

  if (error) {
    return <div style={{ padding: 20, color: "red" }}>{error}</div>;
  }

  if (!timeline) {
    return <div style={{ padding: 20 }}>No timeline found.</div>;
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Order Timeline #{orderId}</h1>

      {Object.entries(timeline).map(([section, events]) => (
        <div key={section} style={card}>
          <h2 style={{ marginBottom: 10 }}>{formatTitle(section)}</h2>

          {(!Array.isArray(events) || events.length === 0) && (
            <p>No events recorded.</p>
          )}

          {Array.isArray(events) &&
            events.map((event: TimelineEvent, index: number) => (
              <div key={index} style={eventRow}>
                <p><strong>{event.event}</strong></p>
                <p>
                  {event.timestamp
                    ? new Date(event.timestamp).toLocaleString()
                    : "Time unavailable"}
                </p>

                {event.details !== undefined && event.details !== null && (
                  <pre style={detailsBox}>
                    {JSON.stringify(event.details, null, 2)}
                  </pre>
                )}
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

function formatTitle(str: string) {
  return str
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const card = {
  border: "1px solid #ccc",
  padding: 20,
  borderRadius: 8,
  marginBottom: 30,
};

const eventRow = {
  padding: "10px 0",
  borderBottom: "1px solid #eee",
};

const detailsBox = {
  background: "#f7f7f7",
  padding: 10,
  borderRadius: 6,
  marginTop: 6,
  fontSize: 13,
};
