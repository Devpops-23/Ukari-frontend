
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface AdminSummary {
  total_users?: number;
  total_travelers?: number;
  total_buyers?: number;
  total_orders?: number;
  total_revenue?: number;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  useEffect(() => {
    async function loadSummary() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/summary`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setSummary(data);
      } catch (err) {
        console.error("Admin dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadSummary();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <div className="max-w-7xl mx-auto">
          <p className="text-[#40566A] text-lg">
            Loading admin dashboard...
          </p>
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
            Admin Dashboard
          </h1>
          <p className="text-[#40566A] mt-2">
            Overview of users, marketplace activity, and revenue.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
          <DashboardCard
            title="Total Users"
            amount={summary?.total_users}
          />
          <DashboardCard
            title="Total Travelers"
            amount={summary?.total_travelers}
          />
          <DashboardCard
            title="Total Buyers"
            amount={summary?.total_buyers}
          />
          <DashboardCard
            title="Total Orders"
            amount={summary?.total_orders}
          />
          <DashboardCard
            title="Total Revenue"
            amount={summary?.total_revenue}
            accent="amber"
          />
        </div>
      </div>
    </main>
  );
}

function DashboardCard({
  title,
  amount,
  accent = "emerald",
}: {
  title: string;
  amount: number | string | null | undefined;
  accent?: "emerald" | "amber";
}) {
  const safeAmount = Number(amount || 0);

  return (
    <div className="bg-white p-6 md:p-7 rounded-2xl shadow-sm border border-[#E5EAE6] hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base md:text-lg font-semibold text-[#40566A]">
          {title}
        </h3>
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            accent === "amber" ? "bg-amber-400" : "bg-emerald-600"
          }`}
        />
      </div>
      <p
        className={`text-3xl md:text-4xl font-bold mt-4 ${
          accent === "amber" ? "text-amber-600" : "text-emerald-700"
        }`}
      >
        {safeAmount.toLocaleString()}
      </p>
    </div>
  );
}
