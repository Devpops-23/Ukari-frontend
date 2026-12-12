
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

type TrackedOrder = {
  id?: number | string | null;
  status: string;
  traveler_id?: number | string | null;
  delivered_at?: string | null;
};

type TrackingResponse = {
  order?: TrackedOrder | null;
  detail?: string;
};

export default function TrackOrder() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTracking() {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          router.push("/login");
          return;
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
        if (!apiUrl) throw new Error("API URL is not configured.");

        const res = await fetch(
          `${apiUrl}/buyer/orders/${orderId}/track`,
          {
            cache: "no-store",
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const data: TrackingResponse = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || "Failed to load tracking.");
        }

        setOrder(data.order ?? null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load tracking."
        );
      } finally {
        setLoading(false);
      }
    }

    if (orderId) loadTracking();
  }, [orderId, router]);

  if (loading) {
    return <div style={{ padding: 20 }}>Loading tracking...</div>;
  }

  if (error) {
    return <div style={{ padding: 20, color: "red" }}>{error}</div>;
  }

  if (!order) {
    return <div style={{ padding: 20 }}>Order not found.</div>;
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Track Order</h1>

      <div style={card}>
        <p><strong>Status:</strong> {order.status}</p>
        <p>
          <strong>Traveler:</strong>{" "}
          {order.traveler_id || "Not assigned"}
        </p>

        {order.delivered_at && (
          <p>
            <strong>Delivered At:</strong>{" "}
            {new Date(order.delivered_at).toLocaleString()}
          </p>
        )}
      </div>

      {order.status === "delivered" && (
        <Link
          href={`/buyer/orders/${order.id || orderId}/confirm`}
          style={button}
        >
          Confirm Delivery
        </Link>
      )}
    </div>
  );
}

const card = {
  border: "1px solid #ccc",
  padding: 16,
  borderRadius: 8,
  marginBottom: 20,
};

const button = {
  display: "inline-block",
  padding: "12px 20px",
  background: "black",
  color: "white",
  borderRadius: 6,
  textDecoration: "none",
};
