"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";

export default function BuyerDisputePage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();

  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submitDispute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
        `${apiUrl}/orders/buyer/${orderId}/dispute`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dispute_reason: reason }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || data.error || "Unable to submit dispute.");
      }

      router.push(`/buyer/orders/${orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error submitting dispute.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="p-10">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">
        Submit a Dispute
      </h1>

      <form
        onSubmit={submitDispute}
        className="bg-white p-6 rounded-xl shadow-md max-w-lg space-y-6"
      >
        <div>
          <label className="block text-gray-700 font-medium mb-2">
            Dispute Reason
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full border rounded-lg p-3 h-32"
            placeholder="Explain the issue with your order..."
            required
          />
        </div>

        {error && <p className="text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-red-600 text-white px-4 py-2 rounded-lg w-full disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit Dispute"}
        </button>
      </form>
    </main>
  );
}
