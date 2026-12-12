"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Dispute = {
  id: number;
  dispute_id: number;
  order_id: number;
  amount: number;
  currency: string;
  buyer_id: number;
  buyer_name: string;
  traveler_id: number | null;
  traveler_name: string;
  reason: string;
  dispute_reason: string;
  status: string;
  dispute_status: string;
  created_at: string | null;
  refund_status: string | null;
  payout_status: string | null;
  transfer_id: string | null;
};

export default function AdminDisputeDetailPage() {
  const params = useParams<{ disputeId: string }>();
  const router = useRouter();
  const disputeId = params.disputeId;

  const [dispute, setDispute] = useState<Dispute | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDispute = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    try {
      setError("");

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/admin/disputes/${disputeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || "Unable to load this dispute.");
      }

      setDispute(data.dispute || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load dispute.");
    } finally {
      setLoading(false);
    }
  }, [disputeId, router]);

  useEffect(() => {
    loadDispute();
  }, [loadDispute]);

  async function postAdminAction(
    action: "status" | "refund" | "resolve",
    body?: Record<string, unknown>
  ) {
    if (!dispute) return;

    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/admin/disputes/${dispute.order_id}/${action}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || data.message || "The action failed.");
      }

      setMessage(data.message || "Action completed successfully.");
      await loadDispute();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setActionLoading(false);
    }
  }

  function updateStatus(status: string) {
    if (!window.confirm(`Change this dispute status to "${status}"?`)) return;
    postAdminAction("status", { status });
  }

  function resolveForTraveler() {
    if (
      !window.confirm(
        "Resolve this dispute in the traveler's favor? This initiates the Stripe transfer for the traveler delivery fee only ($25 per item). It does not transfer the platform or weight fees."
      )
    ) return;

    postAdminAction("resolve");
  }

  function refundBuyer() {
    if (
      !window.confirm(
        "Refund the eligible U-KARI service payment to the buyer? This does not refund the merchandise purchase price. Continue only after reviewing the dispute and confirming the refund is appropriate."
      )
    ) return;

    postAdminAction("refund");
  }

  if (loading) {
    return (
      <main className="p-10">
        <p className="text-gray-600">Loading dispute...</p>
      </main>
    );
  }

  if (!dispute) {
    return (
      <main className="p-10 space-y-4">
        <h1 className="text-2xl font-bold">Dispute not available</h1>
        {error && <p className="text-red-700">{error}</p>}
        <button
          onClick={() => router.push("/admin/disputes")}
          className="rounded-lg bg-gray-800 px-4 py-2 text-white"
        >
          Back to Disputes
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 md:p-10">
      <button
        onClick={() => router.push("/admin/disputes")}
        className="text-sm font-semibold text-blue-700 hover:underline"
      >
        ← Back to Disputes
      </button>

      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Dispute #{dispute.dispute_id}
        </h1>
        <p className="mt-2 text-gray-600">
          Order #{dispute.order_id}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-300 bg-green-50 p-4 text-green-800">
          {message}
        </div>
      )}

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">Buyer Information</h2>
        <p><strong>Buyer:</strong> {dispute.buyer_name}</p>
        <p className="mt-2"><strong>Buyer ID:</strong> {dispute.buyer_id}</p>
        <p className="mt-2">
          <strong>Dispute reason:</strong> {dispute.reason || dispute.dispute_reason}
        </p>
        <p className="mt-2">
          <strong>Dispute opened:</strong>{" "}
          {dispute.created_at
            ? new Date(dispute.created_at).toLocaleString()
            : "Not available"}
        </p>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">Traveler Information</h2>
        <p><strong>Traveler:</strong> {dispute.traveler_name}</p>
        <p className="mt-2">
          <strong>Traveler ID:</strong> {dispute.traveler_id ?? "Unassigned"}
        </p>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">Order and Payment</h2>
        <p>
          <strong>U-KARI service amount:</strong>{" "}
          ${Number(dispute.amount || 0).toFixed(2)}
        </p>
        <p className="mt-2">
          <strong>Currency:</strong> {dispute.currency?.toUpperCase() || "USD"}
        </p>
        <p className="mt-2">
          <strong>Refund status:</strong> {dispute.refund_status || "None"}
        </p>
        <p className="mt-2">
          <strong>Traveler payout status:</strong> {dispute.payout_status || "None"}
        </p>
        <p className="mt-2 break-all">
          <strong>Stripe transfer ID:</strong> {dispute.transfer_id || "No transfer"}
        </p>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-xl font-semibold">Investigation Status</h2>
        <p className="mb-4">
          Current status: <strong>{dispute.status}</strong>
        </p>

        <div className="flex flex-wrap gap-3">
          {["pending", "under_review", "investigating"].map((status) => (
            <button
              key={status}
              disabled={actionLoading || dispute.status === status}
              onClick={() => updateStatus(status)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status.replaceAll("_", " ")}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-amber-300 bg-amber-50 p-6">
        <h2 className="mb-3 text-xl font-semibold">Financial Resolution</h2>

        <p className="mb-5 text-sm text-gray-700">
          Review the evidence and payment history before choosing an outcome.
          A buyer service refund does not include the merchandise purchase price.
          A traveler-favored resolution transfers only the traveler delivery fee.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            disabled={actionLoading || !!dispute.refund_status || !!dispute.transfer_id}
            onClick={resolveForTraveler}
            className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLoading ? "Processing..." : "Resolve for Traveler"}
          </button>

          <button
            disabled={actionLoading || !!dispute.refund_status || !!dispute.transfer_id}
            onClick={refundBuyer}
            className="rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLoading ? "Processing..." : "Refund Buyer"}
          </button>
        </div>

        {(dispute.refund_status || dispute.transfer_id) && (
          <p className="mt-4 text-sm font-medium text-gray-700">
            A refund or traveler transfer is already recorded. Further financial
            actions are disabled here to help prevent duplicate payments.
          </p>
        )}
      </section>

      {actionLoading && (
        <p className="text-sm text-gray-600">Please wait. Do not close this page.</p>
      )}
    </main>
  );
}
