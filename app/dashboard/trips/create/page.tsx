"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type CurrentUser = {
  role?: string | null;
  email?: string | null;
};

type ValidationDetail = {
  msg?: string;
};

type CreateTripResponse = {
  detail?: string | ValidationDetail[];
  error?: string;
};

function getErrorMessage(
  detail: string | ValidationDetail[] | undefined
): string | undefined {
  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => item.msg || JSON.stringify(item))
      .filter(Boolean);

    return messages.join(", ");
  }

  return undefined;
}

export default function CreateTripPage() {
  const router = useRouter();

  const [originCity, setOriginCity] = useState("");
  const [destinationCity, setDestinationCity] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [maxWeight, setMaxWeight] = useState("60");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [travelerPolicyRequired, setTravelerPolicyRequired] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      router.push("/login");
      return;
    }

    const saved = localStorage.getItem("user");

    if (saved) {
      try {
        setCurrentUser(JSON.parse(saved));
      } catch {
        setCurrentUser(null);
      }
    }
  }, [router]);

  async function handleCreateTrip(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      setError("You are not logged in. Redirecting to login...");
      setTimeout(() => router.push("/login"), 1000);
      setLoading(false);
      return;
    }

    const apiBase =
      process.env.NEXT_PUBLIC_API_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "http://localhost:8000";

    try {
      const res = await fetch(`${apiBase}/trips/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          origin: originCity.trim(),
          destination: destinationCity.trim(),
          travel_date: departureDate,
          origin_city: originCity.trim(),
          destination_city: destinationCity.trim(),
          departure_date: departureDate,
          max_weight: parseFloat(maxWeight),
        }),
      });

      const data: CreateTripResponse = await res.json().catch(() => ({}));

      if (res.ok) {
        router.push("/dashboard/trips");
        return;
      }

      const detailMessage = getErrorMessage(data.detail);

      if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("access_token");
        localStorage.removeItem("user");

        setError(
          detailMessage ||
            "Your session has expired. Redirecting to login..."
        );

        setTimeout(() => {
          router.push("/login?expired=true");
        }, 1200);

        return;
      }

      if (res.status === 403) {
        setError(
          detailMessage ||
            "Only travelers can create trips. Switch to a traveler account to continue."
        );
        return;
      }

      setError(
        detailMessage ||
          data.error ||
          "Unable to create trip. Please try again."
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error connecting to server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const isBuyer = currentUser?.role === "buyer";

  return (
    <main className="p-6 md:p-10 max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/dashboard/trips"
          className="text-gray-500 hover:text-gray-700 text-sm flex items-center gap-1"
        >
          â† Back to Trips
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
          Create a New Trip
        </h1>
        <p className="text-gray-600 mt-1">
          Post your upcoming travel details to accept delivery requests and earn.
        </p>
      </div>

      <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100 max-w-xl">
        {isBuyer && (
          <div className="mb-6 p-4 bg-sky-50 border border-sky-100 rounded-xl text-slate-800 text-sm">
            <div className="flex items-start gap-2.5">
              <span className="text-base mt-0.5">â„¹ï¸</span>
              <div className="flex-1">
                <p className="font-semibold text-slate-900">
                  Buyer Account Active
                </p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  You are currently signed in as a Buyer (
                  {currentUser?.email || ""}). Trip creation is reserved for
                  registered Travelers.
                </p>
                <div className="mt-2.5">
                  <Link
                    href="/buyer/orders"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 transition"
                  >
                    <span>View Buyer Orders</span>
                    <span>â†’</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-start gap-3">
            <span className="text-lg">âš ï¸</span>
            <div className="flex-1">
              <div>{error}</div>
              {travelerPolicyRequired && (
                <Link
                  href="/traveler/policy"
                  className="inline-block mt-2 font-semibold underline text-red-800 hover:text-red-900"
                >
                  Review and accept the current Traveler Policy
                </Link>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleCreateTrip} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              U.S. Departure City and State
            </label>
            <input
              type="text"
              value={originCity}
              onChange={(e) => setOriginCity(e.target.value)}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
              placeholder="e.g. Houston, TX"
              required
            />
            <p className="text-xs text-gray-500 mt-1.5">
              Trips must depart from one of the 50 U.S. states or Washington, D.C.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Destination City and Country
            </label>
            <input
              type="text"
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
              placeholder="e.g. Lagos, Nigeria"
              required
            />
            <p className="text-xs text-gray-500 mt-1.5">
              Destinations are worldwide, subject to applicable travel and delivery restrictions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Departure Date & Time
              </label>
              <input
                type="datetime-local"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Total Available Luggage Capacity (lbs)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                step="0.5"
                value={maxWeight}
                onChange={(e) => setMaxWeight(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
                placeholder="60"
                required
              />
              <p className="text-xs text-gray-500 mt-1.5">
                Total weight available for all accepted packages on this trip.
                Default: 60 lbs.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading || isBuyer}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md shadow-emerald-600/20 transition active:scale-98 disabled:opacity-50 text-sm flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  <span>Creating Trip...</span>
                </>
              ) : (
                "Create Trip"
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}