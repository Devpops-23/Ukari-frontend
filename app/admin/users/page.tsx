
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AdminUser = {
  user_id: number;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  stripe_onboarded?: boolean;
  verified?: boolean;
  banned: boolean;
};

export default function AdminUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/admin/login");
  }, [router]);

  useEffect(() => {
    async function loadUsers() {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/admin/users`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        setUsers(data.users || []);
      } catch (err) {
        console.error("Admin users load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadUsers();
  }, []);

  async function toggleBan(userId: number, currentStatus: boolean) {
    try {
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/admin/users/${userId}/ban`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ banned: !currentStatus }),
        }
      );

      const data = await res.json();

      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === userId ? { ...u, banned: !currentStatus } : u
          )
        );
      } else {
        alert(data.error || "Unable to update user status");
      }
    } catch {
      alert("Error updating user status");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F5F7F5] p-6 md:p-10">
        <p className="text-[#40566A] text-lg">Loading users...</p>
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
            All Users
          </h1>
          <p className="text-[#40566A] mt-2">
            Manage user accounts, verification, and account access.
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE6] rounded-2xl p-5 mb-6 shadow-sm">
          <p className="text-sm text-[#40566A]">Total users</p>
          <p className="text-3xl font-bold text-[#102C46] mt-1">
            {users.length}
          </p>
        </div>

        {users.length === 0 ? (
          <div className="bg-white border border-[#E5EAE6] rounded-2xl p-8 text-center">
            <p className="text-[#40566A]">No users found.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {users.map((user) => (
              <div
                key={user.user_id}
                className="bg-white p-6 rounded-2xl shadow-sm border border-[#E5EAE6]"
              >
                <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#102C46]">
                      {user.name || "Unnamed user"}
                    </h3>

                    <p className="text-[#40566A] mt-2 break-all">
                      {user.email || "No email available"}
                    </p>

                    <p className="text-[#40566A] mt-2">
                      Role:{" "}
                      <span className="font-semibold capitalize text-[#102C46]">
                        {user.role || "Unknown"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold ${
                        user.banned
                          ? "bg-red-100 text-red-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {user.banned ? "Banned" : "Active"}
                    </span>

                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold ${
                        user.verified
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {user.verified ? "Verified" : "Not Verified"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 border-t border-[#E5EAE6] pt-5">
                  <div className="bg-[#F5F7F5] rounded-xl p-4">
                    <p className="text-sm text-[#40566A]">Stripe Status</p>
                    <p
                      className={`font-semibold mt-1 ${
                        user.stripe_onboarded
                          ? "text-emerald-700"
                          : "text-amber-700"
                      }`}
                    >
                      {user.stripe_onboarded ? "Completed" : "Pending"}
                    </p>
                  </div>

                  <div className="bg-[#F5F7F5] rounded-xl p-4">
                    <p className="text-sm text-[#40566A]">Account Verification</p>
                    <p
                      className={`font-semibold mt-1 ${
                        user.verified
                          ? "text-emerald-700"
                          : "text-amber-700"
                      }`}
                    >
                      {user.verified ? "Verified" : "Not Verified"}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      router.push(`/admin/users/${user.user_id}`)
                    }
                    className="bg-[#102C46] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
                  >
                    View User
                  </button>

                  <button
                    onClick={() => toggleBan(user.user_id, user.banned)}
                    className={`px-5 py-2.5 rounded-lg font-semibold transition-colors ${
                      user.banned
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-red-600 hover:bg-red-700 text-white"
                    }`}
                  >
                    {user.banned ? "Unban User" : "Ban User"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
