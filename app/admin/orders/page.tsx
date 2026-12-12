
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AdminOrder = {
  order_id: number | string;
  status: string;
  buyer_id?: number | string | null;
  traveler_id?: number | string | null;
  dispute_id?: number | string | null;
  delivery_proof_url?: string | null;
};

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/admin/login");
  }, [router]);

  useEffect(() => {
    async function loadOrders() {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/orders`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setOrders(data.orders || []);
      } catch (err) {
        console.error("Admin orders load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadOrders();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <p className="text-[#40566A] text-lg">Loading orders...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            U-KARI Administration
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-[#102C46] mt-2">
            Admin Orders
          </h1>
          <p className="text-[#40566A] mt-2">
            Review orders, manage delivery, and handle traveler assignments.
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE6] rounded-2xl p-5 mb-6 shadow-sm">
          <p className="text-sm text-[#40566A]">Total orders</p>
          <p className="text-3xl font-bold text-[#102C46] mt-1">
            {orders.length}
          </p>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white border border-[#E5EAE6] rounded-2xl p-8 text-center">
            <p className="text-[#40566A]">No orders found.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <div
                key={order.order_id}
                className="bg-white p-6 rounded-2xl shadow-sm border border-[#E5EAE6]"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#102C46]">
                      Order #{order.order_id}
                    </h3>
                    <p className="text-[#40566A] mt-2">
                      Buyer ID: {order.buyer_id ?? "Not assigned"}
                    </p>
                    <p className="text-[#40566A] mt-1">
                      Traveler ID: {order.traveler_id ?? "Not assigned"}
                    </p>
                  </div>

                  <span className="inline-flex w-fit px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-700 capitalize">
                    {order.status.replaceAll("_", " ")}
                  </span>
                </div>

                {order.dispute_id && (
                  <div className="mt-4">
                    <a
                      href={`/admin/disputes/${order.dispute_id}`}
                      className="inline-block bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors"
                    >
                      View Dispute
                    </a>
                  </div>
                )}

                {order.delivery_proof_url && (
                  <div className="mt-4">
                    <a
                      href={order.delivery_proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block bg-amber-500 hover:bg-amber-600 text-[#102C46] px-4 py-2 rounded-lg font-semibold transition-colors"
                    >
                      View Delivery Proof
                    </a>
                  </div>
                )}

                <div className="mt-5 pt-5 border-t border-[#E5EAE6] flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      router.push(`/admin/orders/${order.order_id}`)
                    }
                    className="bg-[#102C46] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
                  >
                    Manage Order
                  </button>

                  {!order.traveler_id && (
                    <button
                      onClick={() =>
                        router.push(`/admin/orders/${order.order_id}/assign`)
                      }
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
                    >
                      Assign Traveler
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
