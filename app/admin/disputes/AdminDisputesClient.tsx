
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface AdminDispute {
  dispute_id: string | number;
  order_id: string | number;
  dispute_reason?: string | null;
  status: string;
}

export default function AdminDisputesPage() {
  const router = useRouter();
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/login");
  }, [router]);

  useEffect(() => {
    async function loadDisputes() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/disputes`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setDisputes(data.disputes || []);
      } catch (err) {
        console.error("Admin disputes load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadDisputes();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <div className="max-w-7xl mx-auto">
          <p className="text-[#40566A] text-lg">Loading disputes...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F5F7F5] px-4 py-8 md:px-8 md:py-10">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            U-KARI Administration
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-[#102C46] mt-2">
            Dispute Center
          </h1>
          <p className="text-[#40566A] mt-2">
            Review and monitor buyer disputes across the marketplace.
          </p>
        </div>

        {disputes.length === 0 ? (
          <div className="bg-white border border-[#E5EAE6] rounded-2xl p-8 shadow-sm">
            <h2 className="text-xl font-bold text-[#102C46]">
              No disputes found
            </h2>
            <p className="text-[#647789] mt-2">
              There are currently no disputes requiring review.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {disputes.map((d) => (
              <div
                key={d.dispute_id}
                className="bg-white p-6 md:p-7 rounded-2xl shadow-sm border border-[#E5EAE6] hover:shadow-md transition-shadow"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-bold text-[#102C46]">
                    Dispute #{d.dispute_id}
                  </h3>
                  <span className="inline-block bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full text-sm font-semibold capitalize">
                    {d.status.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  <div>
                    <p className="text-sm text-[#647789]">Order ID</p>
                    <p className="font-semibold text-[#102C46]">
                      {d.order_id}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-[#647789]">Buyer Reason</p>
                    <p className="text-[#40566A] mt-1 leading-relaxed">
                      {d.dispute_reason || "No reason provided."}
                    </p>
                  </div>
                </div>

                <Link
                  href={`/admin/disputes/${d.dispute_id}`}
                  className="inline-block mt-6 bg-[#102C46] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-emerald-700 transition-colors"
                >
                  Review Dispute
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
