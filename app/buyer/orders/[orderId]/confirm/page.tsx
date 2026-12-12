"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function ConfirmDelivery() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const orderId = params.orderId;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function confirm() {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    if (
      !window.confirm(
        "Confirm that you received the correct package from the intended recipient? This confirmation may initiate the traveler's delivery-fee transfer."
      )
    ) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/orders/walmart/${orderId}/buyer-confirm`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ confirmation: true }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || data.message || "Delivery confirmation failed.");
      }

      if (data.status === "already_transferred_by_admin") {
        setMessage(
          "An administrator has already resolved this order and handled the traveler transfer. This page has not recorded a new buyer confirmation."
        );
        return;
      }

      setMessage(data.message || "Delivery confirmation recorded.");
      router.push(`/buyer/orders/${orderId}/rate`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to confirm delivery."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6 md:p-10">
      <h1 className="text-3xl font-bold text-gray-900">
        Confirm Delivery
      </h1>

      <p className="text-gray-700">
        Confirm only after verifying that the correct package was received by
        the intended recipient.
      </p>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-blue-300 bg-blue-50 p-4 text-blue-800">
          {message}
        </div>
      )}

      <button
        onClick={confirm}
        disabled={loading}
        className="rounded-lg bg-gray-900 px-6 py-3 font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Confirming..." : "Confirm Delivery"}
      </button>
    </main>
  );
}
