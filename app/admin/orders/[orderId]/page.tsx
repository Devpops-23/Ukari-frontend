"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";

interface AdminOrder {
  order_id: string | number;
  item_name?: string | null;
  delivery_location?: string | null;
  status: string;
  buyer_id?: string | number | null;
  buyer_name?: string | null;
  traveler_id?: string | number | null;
  traveler_name?: string | null;
  delivery_proof_url?: string | null;
  dispute_id?: string | number | null;
}

export default function AdminOrderDetailPage() {
  const router = useRouter();
  const { orderId } = useParams<{ orderId: string }>();

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusReason, setStatusReason] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/admin/login");
  }, [router]);

  useEffect(() => {
    async function loadOrder() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/orders/${orderId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setOrder(data.order || null);
      } catch (err) {
        console.error("Admin order detail load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [orderId]);

  async function updateStatus(newStatus: string) {
    const reason = statusReason.trim();

    if (!reason) {
      alert("Enter a reason before marking this order in transit.");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/admin/orders/${orderId}/status`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: newStatus, reason }),
        }
      );

      const data = await res.json();

      if (res.ok) {
        setOrder((prev) =>
          prev ? { ...prev, status: newStatus } : prev
        );
        setStatusReason("");
        alert(
          "Order marked in transit. The traveler remains responsible for marking delivery and submitting proof."
        );
      } else {
        alert(data.detail || data.error || "Unable to update status");
      }
    } catch {
      alert("Error updating status");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-[#E5EAE6] p-8">
          <p className="text-[#40566A] text-lg">
            Loading order details...
          </p>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-[#E5EAE6] p-8">
          <h1 className="text-2xl font-bold text-[#102C46]">
            Order Not Found
          </h1>
          <p className="text-[#40566A] mt-2">
            The requested order details could not be loaded.
          </p>
          <button
            onClick={() => router.push("/admin/orders")}
            className="mt-6 bg-[#102C46] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
          >
            Back to Orders
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F5F7F5] px-4 py-8 md:px-8 md:py-10">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => router.push("/admin/orders")}
          className="text-emerald-700 hover:text-emerald-800 font-semibold mb-6 transition-colors"
        >
          ← Back to Orders
        </button>

        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            U-KARI Administration
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-[#102C46] mt-2">
            Order #{order.order_id}
          </h1>
          <p className="text-[#40566A] mt-2">
            Review order information and manage administrative actions.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-[#E5EAE6] p-5 md:p-8 space-y-8">
          <section>
            <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
              Item Details
            </h2>

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-sm text-[#647789]">Item</p>
                <p className="font-semibold text-[#102C46]">
                  {order.item_name || "Not provided"}
                </p>
              </div>

              <div>
                <p className="text-sm text-[#647789]">
                  Delivery Location
                </p>
                <p className="font-semibold text-[#102C46]">
                  {order.delivery_location || "Not provided"}
                </p>
              </div>

              <div>
                <p className="text-sm text-[#647789]">Order Status</p>
                <span className="inline-block mt-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full text-sm font-semibold capitalize">
                  {order.status.replaceAll("_", " ")}
                </span>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
              Buyer
            </h2>
            {order.buyer_id ? (
              <a
                href={`/admin/users/${order.buyer_id}`}
                className="inline-block mt-4 text-emerald-700 hover:text-emerald-800 font-semibold underline underline-offset-4"
              >
                {order.buyer_name || `Buyer #${order.buyer_id}`}
              </a>
            ) : (
              <p className="mt-4 text-[#647789]">Buyer information unavailable</p>
            )}
          </section>

          <section>
            <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
              Traveler
            </h2>

            {order.traveler_id ? (
              <a
                href={`/admin/users/${order.traveler_id}`}
                className="inline-block mt-4 text-emerald-700 hover:text-emerald-800 font-semibold underline underline-offset-4"
              >
                {order.traveler_name || `Traveler #${order.traveler_id}`}
              </a>
            ) : (
              <>
                <p className="mt-4 text-amber-700 font-medium">
                  No traveler assigned
                </p>
                <button
                  onClick={() =>
                    router.push(`/admin/orders/${order.order_id}/assign`)
                  }
                  className="mt-3 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
                >
                  Assign Traveler
                </button>
              </>
            )}
          </section>

          {order.delivery_proof_url && (
            <section>
              <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
                Delivery Proof
              </h2>
              <a
                href={order.delivery_proof_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-4 bg-amber-400 hover:bg-amber-500 text-[#102C46] px-5 py-2.5 rounded-lg font-semibold transition-colors"
              >
                View Delivery Proof
              </a>
            </section>
          )}

          {order.dispute_id && (
            <section>
              <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
                Dispute
              </h2>
              <a
                href={`/admin/disputes/${order.dispute_id}`}
                className="inline-block mt-4 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
              >
                View Dispute
              </a>
            </section>
          )}

          <section>
            <h2 className="text-xl font-bold text-[#102C46] border-b border-[#E5EAE6] pb-3">
              Admin Actions
            </h2>

            {order.status === "accepted" ? (
              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="admin-status-reason"
                    className="block text-sm font-semibold text-[#102C46] mb-2"
                  >
                    Reason for marking this order in transit (required)
                  </label>
                  <textarea
                    id="admin-status-reason"
                    value={statusReason}
                    onChange={(event) =>
                      setStatusReason(event.target.value)
                    }
                    rows={4}
                    required
                    className="w-full border border-[#D5DED8] rounded-xl p-3 text-[#102C46] bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    placeholder="Explain why the order is being marked in transit."
                  />
                </div>

                <button
                  onClick={() => updateStatus("in_transit")}
                  disabled={!statusReason.trim()}
                  className="bg-[#102C46] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Mark In Transit
                </button>

                <p className="text-sm text-[#647789] leading-relaxed">
                  The traveler must mark the order delivered and submit
                  delivery proof. Admins cannot mark an order delivered.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#647789]">
                No administrative status action is available for the
                current order status.
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}