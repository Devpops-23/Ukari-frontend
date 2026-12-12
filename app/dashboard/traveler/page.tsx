
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type TravelerTrip = {
  id: number;
  trip_id: number;
  origin?: string | null;
  destination?: string | null;
  departure_date?: string | null;
  arrival_date?: string | null;
  status?: string | null;
  max_weight_lbs?: number | null;
  reserved_weight_lbs?: number | null;
  remaining_capacity_lbs?: number | null;
  capacity_status?: string | null;
};

type TravelerOrder = {
  id: number;
  order_id: number;
  item_name?: string | null;
  item_count?: number | null;
  delivery_location?: string | null;
  pickup_location?: string | null;
  status?: string | null;
  amount_earned?: number | null;
  traveler_fee?: number | null;
  delivery_deadline?: string | null;
  delivered_at?: string | null;
  created_at?: string | null;
  dispute_id?: number | null;
  dispute_reason?: string | null;
  dispute_status?: string | null;
  investigation_status?: string | null;
  traveler_response?: string | null;
  traveler_response_at?: string | null;
  investigation_outcome?: string | null;
  investigation_resolution_reason?: string | null;
  investigation_completed_at?: string | null;
  payout_status?: string | null;
  payout_hold_reason?: string | null;
  stripe_transfer_created?: boolean;
  stripe_transfer_reversed?: boolean;
  can_submit_dispute_response?: boolean;
};

type TravelerDashboard = {
  status?: string;
  name?: string | null;
  traveler_id?: number | string | null;
  active_trips?: number;
  delivered_orders?: number;
  total_earned?: number;
  payout_summary?: {
    on_hold_amount?: number;
    transfer_created_amount?: number;
    reversed_amount?: number;
    currency?: string;
    transfer_note?: string;
  };
  trips?: TravelerTrip[];
  orders?: TravelerOrder[];
};

function formatDate(value?: string | null) {
  if (!value) return "Not provided";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatMoney(value?: number | null) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value || 0));
}

function displayStatus(value?: string | null) {
  if (!value) return "Not available";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StatusLabel({ value }: { value?: string | null }) {
  const status = (value || "").toLowerCase();

  let color = "bg-gray-100 text-gray-700";

  if (
    status.includes("active") ||
    status.includes("delivered") ||
    status.includes("completed") ||
    status.includes("created")
  ) {
    color = "bg-green-100 text-green-800";
  } else if (
    status.includes("hold") ||
    status.includes("pending") ||
    status.includes("investigation")
  ) {
    color = "bg-yellow-100 text-yellow-800";
  } else if (
    status.includes("reversed") ||
    status.includes("cancelled") ||
    status.includes("rejected") ||
    status.includes("failed")
  ) {
    color = "bg-red-100 text-red-800";
  }

  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${color}`}
    >
      {displayStatus(value)}
    </span>
  );
}

export default function TravelerDashboardPage() {
  const router = useRouter();

  const [traveler, setTraveler] = useState<TravelerDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [responseTexts, setResponseTexts] = useState<Record<number, string>>(
    {}
  );
  const [submittingOrderId, setSubmittingOrderId] = useState<number | null>(
    null
  );
  const [responseMessages, setResponseMessages] = useState<
    Record<number, string>
  >({});
  const [responseErrors, setResponseErrors] = useState<
    Record<number, string>
  >({});

  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:8000"
  ).replace(/\/+$/, "");

  const loadTraveler = useCallback(async () => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    const res = await fetch(`${apiBase}/traveler/dashboard`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      router.replace("/login");
      return;
    }

    if (!res.ok) {
      throw new Error("Unable to load your traveler dashboard.");
    }

    const data: TravelerDashboard = await res.json();
    setTraveler(data);
    setError("");
  }, [apiBase, router]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        await loadTraveler();
      } catch (err: unknown) {
        console.error("Traveler dashboard load error:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading your dashboard."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [loadTraveler]);

  async function submitDisputeResponse(orderId: number) {
    const response = (responseTexts[orderId] || "").trim();

    if (!response) {
      setResponseErrors((previous) => ({
        ...previous,
        [orderId]: "Please enter your response before submitting.",
      }));
      return;
    }

    if (response.length > 5000) {
      setResponseErrors((previous) => ({
        ...previous,
        [orderId]: "Your response cannot exceed 5,000 characters.",
      }));
      return;
    }

    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setSubmittingOrderId(orderId);

    setResponseErrors((previous) => ({
      ...previous,
      [orderId]: "",
    }));

    setResponseMessages((previous) => ({
      ...previous,
      [orderId]: "",
    }));

    try {
      const res = await fetch(
        `${apiBase}/traveler/orders/${orderId}/dispute-response`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ response }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const detail =
          typeof data.detail === "string"
            ? data.detail
            : "Unable to submit your dispute response.";

        throw new Error(detail);
      }

      setResponseMessages((previous) => ({
        ...previous,
        [orderId]:
          data.message ||
          "Your dispute response has been submitted successfully.",
      }));

      setResponseTexts((previous) => ({
        ...previous,
        [orderId]: "",
      }));

      await loadTraveler();
    } catch (err: unknown) {
      setResponseErrors((previous) => ({
        ...previous,
        [orderId]:
          err instanceof Error
            ? err.message
            : "An error occurred while submitting your response.",
      }));
    } finally {
      setSubmittingOrderId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6 md:p-10">
        <p className="text-lg text-gray-600">
          Loading traveler dashboard...
        </p>
      </main>
    );
  }

  if (error || !traveler) {
    return (
      <main className="min-h-screen bg-gray-50 p-6 md:p-10">
        <h1 className="mb-4 text-3xl font-bold text-gray-800">
          Traveler Dashboard
        </h1>

        <div className="rounded-xl border border-red-200 bg-white p-6">
          <p className="text-red-700">
            {error || "Your dashboard could not be loaded."}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-gray-900 px-5 py-2 text-white hover:bg-gray-700"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const trips = traveler.trips || [];
  const orders = traveler.orders || [];
  const disputes = orders.filter(
    (order) =>
      order.dispute_id ||
      order.status === "disputed" ||
      order.dispute_status
  );

  const payouts = traveler.payout_summary || {};

  return (
    <main className="min-h-screen bg-gray-50 p-5 md:p-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Traveler Dashboard
          </h1>

          <p className="mt-2 text-gray-600">
            Welcome, {traveler.name || "Traveler"}. Manage your trips,
            deliveries, earnings, and disputes here.
          </p>
        </div>

        <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-800">
            Account Information
          </h2>

          <p className="mt-3 text-gray-600">
            Traveler ID: {traveler.traveler_id ?? "Not available"}
          </p>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            Dashboard Summary
          </h2>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <DashboardCard
              title="Active Trips"
              amount={traveler.active_trips}
            />

            <DashboardCard
              title="Delivered Orders"
              amount={traveler.delivered_orders}
            />

            <DashboardCard
              title="Total Traveler Fees"
              amount={formatMoney(traveler.total_earned)}
            />
          </div>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            Payout Tracking
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <DashboardCard
              title="Transfers Created"
              amount={formatMoney(payouts.transfer_created_amount)}
            />

            <DashboardCard
              title="Payouts On Hold"
              amount={formatMoney(payouts.on_hold_amount)}
            />

            <DashboardCard
              title="Transfers Reversed"
              amount={formatMoney(payouts.reversed_amount)}
            />
          </div>

          <p className="mt-4 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
            {payouts.transfer_note ||
              "A transfer being created does not confirm that the money has reached your bank account."}
          </p>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            My Trips
          </h2>

          {trips.length === 0 ? (
            <EmptyState message="You have no trips registered yet." />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className="rounded-xl bg-white p-6 shadow-sm"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {trip.origin || "Origin not provided"} →{" "}
                      {trip.destination || "Destination not provided"}
                    </h3>

                    <StatusLabel value={trip.status} />
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-sm text-gray-600 sm:grid-cols-2">
                    <InfoItem
                      label="Departure"
                      value={formatDate(trip.departure_date)}
                    />

                    <InfoItem
                      label="Arrival"
                      value={formatDate(trip.arrival_date)}
                    />

                    <InfoItem
                      label="Maximum luggage"
                      value={
                        trip.max_weight_lbs != null
                          ? `${trip.max_weight_lbs} lbs`
                          : "Not declared"
                      }
                    />

                    <InfoItem
                      label="Reserved weight"
                      value={`${trip.reserved_weight_lbs ?? 0} lbs`}
                    />

                    <InfoItem
                      label="Remaining capacity"
                      value={
                        trip.remaining_capacity_lbs != null
                          ? `${trip.remaining_capacity_lbs} lbs`
                          : "Not available"
                      }
                    />

                    <InfoItem
                      label="Capacity status"
                      value={displayStatus(trip.capacity_status)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mb-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            My Orders
          </h2>

          {orders.length === 0 ? (
            <EmptyState message="You have no assigned orders yet." />
          ) : (
            <div className="space-y-5">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl bg-white p-6 shadow-sm"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {order.item_name || "Order"}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        Order #{order.order_id}
                      </p>
                    </div>

                    <StatusLabel value={order.status} />
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <InfoItem
                      label="Traveler fee"
                      value={formatMoney(
                        order.amount_earned ?? order.traveler_fee
                      )}
                    />

                    <InfoItem
                      label="Delivery deadline"
                      value={formatDate(order.delivery_deadline)}
                    />

                    <InfoItem
                      label="Delivered"
                      value={formatDate(order.delivered_at)}
                    />

                    <InfoItem
                      label="Pickup location"
                      value={order.pickup_location || "Not provided"}
                    />

                    <InfoItem
                      label="Delivery location"
                      value={order.delivery_location || "Not provided"}
                    />

                    <InfoItem
                      label="Payout status"
                      value={displayStatus(order.payout_status)}
                    />
                  </div>

                  {order.payout_hold_reason && (
                    <p className="mt-4 rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                      Payout hold information: {order.payout_hold_reason}
                    </p>
                  )}

                  {order.stripe_transfer_created && (
                    <p className="mt-3 text-sm text-green-700">
                      A Stripe transfer has been created for this order.
                    </p>
                  )}

                  {order.stripe_transfer_reversed && (
                    <p className="mt-3 text-sm text-red-700">
                      The Stripe transfer for this order has been reversed.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mb-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            Disputes and Investigations
          </h2>

          {disputes.length === 0 ? (
            <EmptyState message="You currently have no recorded disputes." />
          ) : (
            <div className="space-y-5">
              {disputes.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-yellow-200 bg-white p-6 shadow-sm"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-gray-900">
                      Dispute for Order #{order.order_id}
                    </h3>

                    <StatusLabel
                      value={
                        order.investigation_status ||
                        order.dispute_status ||
                        order.status
                      }
                    />
                  </div>

                  <div className="space-y-3 text-sm text-gray-700">
                    <InfoItem
                      label="Dispute reason"
                      value={order.dispute_reason || "Not provided"}
                    />

                    <InfoItem
                      label="Investigation status"
                      value={displayStatus(order.investigation_status)}
                    />

                    <InfoItem
                      label="Your response"
                      value={
                        order.traveler_response ||
                        "No response submitted"
                      }
                    />

                    <InfoItem
                      label="Response submitted"
                      value={formatDate(order.traveler_response_at)}
                    />

                    <InfoItem
                      label="Investigation outcome"
                      value={displayStatus(order.investigation_outcome)}
                    />

                    <InfoItem
                      label="Resolution explanation"
                      value={
                        order.investigation_resolution_reason ||
                        "No resolution explanation provided yet."
                      }
                    />

                    <InfoItem
                      label="Investigation completed"
                      value={formatDate(order.investigation_completed_at)}
                    />
                  </div>

                  {order.can_submit_dispute_response && (
                    <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-4">
                      <h4 className="font-semibold text-blue-900">
                        Submit Your Dispute Response
                      </h4>

                      <p className="mt-2 text-sm text-blue-800">
                        Explain what happened and provide any relevant
                        information. You can submit one response for this
                        dispute, up to 5,000 characters.
                      </p>

                      <textarea
                        value={responseTexts[order.order_id] || ""}
                        onChange={(event) =>
                          setResponseTexts((previous) => ({
                            ...previous,
                            [order.order_id]: event.target.value.slice(
                              0,
                              5000
                            ),
                          }))
                        }
                        maxLength={5000}
                        rows={5}
                        disabled={
                          submittingOrderId === order.order_id
                        }
                        placeholder="Write your explanation here..."
                        className="mt-3 w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                      />

                      <p className="mt-1 text-right text-xs text-gray-500">
                        {(responseTexts[order.order_id] || "").length}
                        /5000 characters
                      </p>

                      {responseErrors[order.order_id] && (
                        <p className="mt-2 text-sm text-red-700">
                          {responseErrors[order.order_id]}
                        </p>
                      )}

                      {responseMessages[order.order_id] && (
                        <p className="mt-2 text-sm text-green-700">
                          {responseMessages[order.order_id]}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={
                          submittingOrderId === order.order_id ||
                          !(responseTexts[order.order_id] || "").trim()
                        }
                        onClick={() =>
                          submitDisputeResponse(order.order_id)
                        }
                        className="mt-3 rounded-lg bg-blue-700 px-5 py-2 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submittingOrderId === order.order_id
                          ? "Submitting..."
                          : "Submit Dispute Response"}
                      </button>

                      <p className="mt-3 text-xs text-gray-600">
                        Once submitted, your response is recorded and
                        cannot be submitted again for this dispute.
                      </p>
                    </div>
                  )}

                  {!order.can_submit_dispute_response &&
                    order.traveler_response && (
                      <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
                        Your response has been recorded.
                      </p>
                    )}

                  {!order.can_submit_dispute_response &&
                    !order.traveler_response &&
                    order.investigation_completed_at && (
                      <p className="mt-4 rounded-lg bg-gray-100 p-3 text-sm text-gray-700">
                        This investigation has been completed. New
                        responses are no longer accepted.
                      </p>
                    )}
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="mt-10 border-t border-gray-200 pt-5 text-sm text-gray-500">
          U-KARI displays traveler service fees separately from merchandise
          purchase prices. Transfer creation is not confirmation of bank
          settlement.
        </p>
      </div>
    </main>
  );
}

function DashboardCard({
  title,
  amount,
}: {
  title: string;
  amount: number | string | null | undefined;
}) {
  return (
    <div className="rounded-xl bg-white p-6 shadow-sm">
      <h3 className="text-base font-semibold text-gray-600">{title}</h3>

      <p className="mt-3 text-3xl font-bold text-emerald-700">
        {typeof amount === "number"
          ? amount.toLocaleString()
          : amount ?? "0"}
      </p>
    </div>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <p className="font-medium text-gray-500">{label}</p>
      <p className="mt-1 break-words text-gray-900">{value}</p>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl bg-white p-6 text-gray-500 shadow-sm">
      {message}
    </div>
  );
}
