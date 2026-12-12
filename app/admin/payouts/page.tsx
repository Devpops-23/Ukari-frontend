
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AdminPayoutOrder = {
  order_id: number | string;
  amount: number | string;
};

type AdminPayout = {
  payout_id: number | string;
  traveler_name: string;
  status: string;
  stripe_transfer_id?: string | null;
  amount: number | string;
  orders: AdminPayoutOrder[];
};

export default function AdminPayoutsPage() {
  const router = useRouter();
  const [payouts, setPayouts] = useState<AdminPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminPayout | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/login");
  }, [router]);

  useEffect(() => {
    async function loadPayouts() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/payouts`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setPayouts(data.payouts || []);
      } catch (err) {
        console.error("Admin payouts load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadPayouts();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <p className="text-[#40566A] text-lg">Loading payouts...</p>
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
            Admin Payouts
          </h1>
          <p className="text-[#40566A] mt-2">
            Review traveler payouts and their associated transfers.
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE6] rounded-2xl p-5 mb-6 shadow-sm">
          <p className="text-sm text-[#40566A]">Total payouts</p>
          <p className="text-3xl font-bold text-[#102C46] mt-1">
            {payouts.length}
          </p>
        </div>

        {payouts.length === 0 ? (
          <div className="bg-white border border-[#E5EAE6] rounded-2xl p-8 text-center">
            <p className="text-[#40566A]">No payouts found.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {payouts.map((p) => (
              <div
                key={p.payout_id}
                className="bg-white p-6 rounded-2xl shadow-sm border border-[#E5EAE6]"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#102C46]">
                      Payout #{p.payout_id}
                    </h3>
                    <p className="text-[#40566A] mt-2">
                      Traveler: {p.traveler_name}
                    </p>
                    <div className="mt-3">
                      <span
                        className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                          p.status.toLowerCase() === "paid" ||
                          p.status.toLowerCase() === "completed" ||
                          p.status.toLowerCase() === "transfer_created"
                            ? "bg-emerald-100 text-emerald-700"
                            : p.status.toLowerCase() === "on_hold" ||
                              p.status.toLowerCase() === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#E8EDF1] text-[#40566A]"
                        }`}
                      >
                        {p.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="text-sm text-[#40566A] mt-3 break-all">
                      Stripe Transfer ID: {p.stripe_transfer_id || "—"}
                    </p>
                  </div>

                  <p className="text-2xl font-bold text-[#102C46]">
                    ${Number(p.amount).toFixed(2)}
                  </p>
                </div>

                <div className="mt-5 pt-5 border-t border-[#E5EAE6]">
                  <button
                    onClick={() => setSelected(p)}
                    className="bg-[#102C46] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-[#102C46]/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xl max-w-lg w-full max-h-[85vh] overflow-y-auto">
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
              U-KARI Administration
            </p>
            <h2 className="text-2xl font-bold text-[#102C46] mt-2 mb-6">
              Payout Details
            </h2>

            <div className="space-y-3 text-[#40566A]">
              <p>
                <strong className="text-[#102C46]">Payout ID:</strong>{" "}
                {selected.payout_id}
              </p>
              <p>
                <strong className="text-[#102C46]">Traveler:</strong>{" "}
                {selected.traveler_name}
              </p>
              <p>
                <strong className="text-[#102C46]">Status:</strong>{" "}
                {selected.status.replaceAll("_", " ")}
              </p>
              <p className="break-all">
                <strong className="text-[#102C46]">Stripe Transfer ID:</strong>{" "}
                {selected.stripe_transfer_id || "—"}
              </p>
              <p>
                <strong className="text-[#102C46]">Amount:</strong>{" "}
                ${Number(selected.amount).toFixed(2)}
              </p>
            </div>

            <div className="border-t border-[#E5EAE6] mt-6 pt-5">
              <h3 className="text-lg font-bold text-[#102C46] mb-3">
                Orders Included
              </h3>
              {selected.orders.length === 0 ? (
                <p className="text-[#40566A]">No orders listed.</p>
              ) : (
                <ul className="space-y-2 text-[#40566A]">
                  {selected.orders.map((o) => (
                    <li
                      key={o.order_id}
                      className="bg-[#F5F7F5] rounded-lg p-3"
                    >
                      Order #{o.order_id} — ${Number(o.amount).toFixed(2)}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              onClick={() => setSelected(null)}
              className="mt-7 w-full py-3 bg-[#102C46] hover:bg-emerald-700 text-white rounded-lg font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
