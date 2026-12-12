"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function RateTraveler() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();

  const [rating, setRating] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submitRating() {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        router.push("/login");
        return;
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!apiUrl) throw new Error("API URL is not configured.");

      const res = await fetch(
        `${apiUrl}/buyer/orders/${orderId}/rate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ rating }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || data.error || "Unable to submit rating.");
      }

      router.push("/buyer/history");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit rating.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Rate Traveler</h1>

      <select
        value={rating}
        onChange={(e) => setRating(Number(e.target.value))}
        style={{ padding: 12, marginBottom: 20 }}
      >
        {[5, 4, 3, 2, 1].map((r) => (
          <option key={r} value={r}>{r} Stars</option>
        ))}
      </select>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <button
        onClick={submitRating}
        disabled={loading}
        style={{
          padding: "12px 20px",
          background: "black",
          color: "white",
          borderRadius: 6,
          border: "none",
          cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.5 : 1,
        }}
      >
        {loading ? "Submitting..." : "Submit Rating"}
      </button>
    </div>
  );
}
