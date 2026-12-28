"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type OrderItem = {
  item_name: string;
  weight_lbs: string;
  length_in: string;
  width_in: string;
  height_in: string;
};

type Traveler = {
  traveler_id: number;
  trip_id: number;
  first_name: string;
  origin: string;
  destination: string;
  departure_date?: string | null;
  arrival_date?: string | null;
  estimated_delivery_timeframe?: string | null;
  estimated_delivery_note?: string | null;
  max_weight_lbs?: number | null;
  reserved_weight_lbs?: number | null;
  remaining_capacity_lbs?: number | null;
  can_accept_packages: boolean;
  package_acceptance_status: string;
  trip_status: string;
};

type BuyerOrder = {
  id?: number | string;
  order_id?: number | string;
  item_name?: string;
  product_title?: string;
  title?: string;
  store_name?: string;
  retailer?: string;
  status?: string;
  created_at?: string;
};

type DashboardMetrics = {
  total_orders: number;
  active_orders: number;
  delivered_orders: number;
};

type StepNumber = 1 | 2 | 3 | 4;

const RETAILERS = ["Amazon", "Walmart", "Target", "Macy's", "Costco"];

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

function emptyItem(): OrderItem {
  return {
    item_name: "",
    weight_lbs: "",
    length_in: "",
    width_in: "",
    height_in: "",
  };
}

function formatDate(value?: string | null): string {
  if (!value) return "Not provided";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not provided";

  return date.toLocaleDateString();
}

function remainingCapacity(traveler: Traveler): number | null {
  if (
    typeof traveler.remaining_capacity_lbs === "number" &&
    Number.isFinite(traveler.remaining_capacity_lbs)
  ) {
    return Math.max(0, traveler.remaining_capacity_lbs);
  }

  if (
    typeof traveler.max_weight_lbs === "number" &&
    typeof traveler.reserved_weight_lbs === "number"
  ) {
    return Math.max(
      0,
      traveler.max_weight_lbs - traveler.reserved_weight_lbs
    );
  }

  return null;
}

function isSelectableTraveler(traveler: Traveler): boolean {
  return (
    traveler.can_accept_packages === true &&
    String(traveler.trip_status || "").toLowerCase() === "active"
  );
}

function orderTitle(order: BuyerOrder): string {
  return (
    order.item_name ||
    order.product_title ||
    order.title ||
    `Shopping Request #${order.order_id ?? order.id ?? ""}`
  );
}

function orderStatusLabel(status?: string): string {
  const value = String(status || "submitted").toLowerCase();

  const labels: Record<string, string> = {
    pending: "Waiting for traveler",
    pending_traveler_acceptance: "Waiting for traveler",
    awaiting_traveler_acceptance: "Waiting for traveler",
    accepted: "Traveler accepted",
    awaiting_payment: "Traveler accepted — payment step available",
    paid: "Payment confirmed",
    in_transit: "In transit",
    delivered: "Delivered",
    declined: "Declined",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    payment_review: "Payment under review",
  };

  return (
    labels[value] ||
    value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

async function fetchBuyerOrders(authToken: string): Promise<BuyerOrder[]> {
  const response = await fetch(`${API_BASE}/buyer/orders`, {
    headers: {
      Authorization: `Bearer ${authToken}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Unable to load your shopping requests."
    );
  }

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.orders)) return data.orders;

  return [];
}

export default function BuyerDashboardPage() {
  const router = useRouter();

  const [token, setToken] = useState("");
  const [buyerName, setBuyerName] = useState("Buyer");
  const [loading, setLoading] = useState(true);

  const [metrics, setMetrics] = useState<DashboardMetrics>({
    total_orders: 0,
    active_orders: 0,
    delivered_orders: 0,
  });

  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [ordersError, setOrdersError] = useState("");

  const [activeStep, setActiveStep] = useState<StepNumber>(1);
  const [retailer, setRetailer] = useState("Amazon");
  const [items, setItems] = useState<OrderItem[]>([emptyItem()]);

  const [destination, setDestination] = useState("");
  const [travelers, setTravelers] = useState<Traveler[]>([]);
  const [selectedTraveler, setSelectedTraveler] =
    useState<Traveler | null>(null);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [newOrderId, setNewOrderId] = useState<number | string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const authToken = window.localStorage.getItem("token");

    if (!authToken) {
      router.replace("/login");
      return;
    }

    const validAuthToken = authToken as string;
    setToken(validAuthToken);

    try {
      const storedUser = window.localStorage.getItem("user");

      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        const name =
          parsedUser?.full_name ||
          parsedUser?.name ||
          parsedUser?.email?.split("@")[0];

        if (name) setBuyerName(String(name));
      }
    } catch {
      // The dashboard can still load if the stored profile is unavailable.
    }

    async function loadDashboard() {
      try {
        const [metricsResponse, buyerOrders] = await Promise.all([
          fetch(`${API_BASE}/buyer/dashboard`, {
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          }),
          fetchBuyerOrders(validAuthToken),
        ]);

        const metricsData = await metricsResponse.json().catch(() => ({}));

        if (cancelled) return;

        if (metricsResponse.ok) {
          setMetrics({
            total_orders: Number(metricsData?.total_orders || 0),
            active_orders: Number(metricsData?.active_orders || 0),
            delivered_orders: Number(metricsData?.delivered_orders || 0),
          });
        }

        setOrders(buyerOrders);
        setOrdersError("");
      } catch (loadError) {
        if (!cancelled) {
          setOrdersError(
            loadError instanceof Error
              ? loadError.message
              : "Some dashboard information could not be loaded."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [router]);

  function updateItem(
    index: number,
    field: keyof OrderItem,
    value: string
  ) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((current) => [...current, emptyItem()]);
  }

  function removeItem(index: number) {
    setItems((current) =>
      current.length <= 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  function validateItems(): string | null {
    if (items.length === 0) {
      return "Add at least one item to your shopping request.";
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const itemNumber = index + 1;

      if (!item.item_name.trim()) {
        return `Enter a name for item ${itemNumber}.`;
      }

      const weight = Number(item.weight_lbs);
      const length = Number(item.length_in);
      const width = Number(item.width_in);
      const height = Number(item.height_in);

      if (
        !Number.isFinite(weight) ||
        !Number.isFinite(length) ||
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        weight <= 0 ||
        length <= 0 ||
        width <= 0 ||
        height <= 0
      ) {
        return `Enter a valid weight and all three dimensions for item ${itemNumber}.`;
      }

      if (length > 16 || width > 9 || height > 22) {
        return `Item ${itemNumber} exceeds the maximum size of 16 × 9 × 22 inches (length × width × height).`;
      }
    }

    return null;
  }

  function continueToTravelerSearch() {
    const validationError = validateItems();

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setActiveStep(2);
  }

  async function searchTravelers() {
    if (!destination.trim()) {
      setError("Enter the destination country or city first.");
      return;
    }

    if (!token) {
      router.replace("/login");
      return;
    }

    setSearching(true);
    setSearched(false);
    setError("");
    setSelectedTraveler(null);
    setTravelers([]);

    try {
      const response = await fetch(
        `${API_BASE}/travelers/available?destination=${encodeURIComponent(
          destination.trim()
        )}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Unable to search for travelers. Please try again."
        );
      }

      setTravelers(Array.isArray(data?.travelers) ? data.travelers : []);
      setSearched(true);
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Traveler search failed. Please try again."
      );
    } finally {
      setSearching(false);
    }
  }

  function continueToRecipient() {
    if (!selectedTraveler) {
      setError("Select an available traveler before continuing.");
      return;
    }

    if (!isSelectableTraveler(selectedTraveler)) {
      setError("This traveler is no longer accepting packages.");
      return;
    }

    setError("");
    setActiveStep(3);
  }

  async function submitOrder() {
    if (!token) {
      router.replace("/login");
      return;
    }

    if (!selectedTraveler) {
      setError("Select a traveler before submitting your request.");
      setActiveStep(2);
      return;
    }

    const itemError = validateItems();

    if (itemError) {
      setError(itemError);
      setActiveStep(1);
      return;
    }

    if (!recipientName.trim()) {
      setError("Enter the recipient's full name.");
      return;
    }

    if (!/^\+[1-9]\d{7,14}$/.test(recipientPhone.trim())) {
      setError(
        "Enter a valid international phone number, including the country code, such as +233XXXXXXXXX."
      );
      return;
    }

    const totalWeight = items.reduce(
      (total, item) => total + Number(item.weight_lbs),
      0
    );

    const capacity = remainingCapacity(selectedTraveler);

    if (capacity !== null && totalWeight > capacity) {
      setError(
        `Your items weigh ${totalWeight.toFixed(
          2
        )} lb, but this traveler has ${capacity.toFixed(
          2
        )} lb of remaining capacity.`
      );
      setActiveStep(2);
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(`${API_BASE}/orders/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          retailer,
          items: items.map((item) => ({
            item_name: item.item_name.trim(),
            weight_lbs: Number(item.weight_lbs),
            length_in: Number(item.length_in),
            width_in: Number(item.width_in),
            height_in: Number(item.height_in),
          })),
          traveler_id: selectedTraveler.traveler_id,
          trip_id: selectedTraveler.trip_id,
          restricted_item: false,
          recipient_name: recipientName.trim(),
          recipient_phone: recipientPhone.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Your shopping request could not be submitted."
        );
      }

      const returnedOrderId =
        data?.order_id ??
        data?.order?.order_id ??
        data?.id ??
        data?.order?.id;

      if (
        returnedOrderId === undefined ||
        returnedOrderId === null ||
        returnedOrderId === ""
      ) {
        throw new Error(
          "The server did not return an order number. Check My Orders before submitting the request again."
        );
      }

      setNewOrderId(returnedOrderId);
      setSuccessMessage(
        `Your ${retailer} shopping request was submitted successfully.`
      );
      setActiveStep(4);

      try {
        const refreshedOrders = await fetchBuyerOrders(token);
        setOrders(refreshedOrders);
        setOrdersError("");
      } catch {
        setOrdersError(
          "Your request was submitted, but the recent-orders list could not be refreshed."
        );
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Your shopping request could not be submitted."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startAnotherRequest() {
    setActiveStep(1);
    setRetailer("Amazon");
    setItems([emptyItem()]);
    setDestination("");
    setTravelers([]);
    setSelectedTraveler(null);
    setSearched(false);
    setRecipientName("");
    setRecipientPhone("");
    setError("");
    setSuccessMessage("");
    setNewOrderId(null);
  }

  const totalWeight = items.reduce(
    (total, item) => total + (Number(item.weight_lbs) || 0),
    0
  );

  const steps: { number: StepNumber; label: string }[] = [
    { number: 1, label: "Retailer & items" },
    { number: 2, label: "Choose traveler" },
    { number: 3, label: "Recipient" },
    { number: 4, label: "Request status" },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              U-KARI Buyer Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Welcome, {buyerName}
            </h1>
            <p className="mt-2 text-slate-600">
              Find a traveler. Shop U.S. retailers.
            </p>
          </div>

          <Link
            href="/buyer/orders"
            className="inline-flex w-fit items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-100"
          >
            My Orders
          </Link>
        </div>

        <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total requests</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {metrics.total_orders}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Active requests</p>
            <p className="mt-2 text-3xl font-bold text-blue-700">
              {metrics.active_orders}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Delivered</p>
            <p className="mt-2 text-3xl font-bold text-emerald-700">
              {metrics.delivered_orders}
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
  <div className="px-5 py-7 sm:px-7">
    <h2 className="text-xl font-bold text-slate-900">
      Create a shopping request
    </h2>

    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
      Find a traveler and shop approved U.S. retailers. Paste your product
      URLs and U-KARI will retrieve product details and packaged measurements.
      You do not need to enter product weight or dimensions. Products with
      incomplete retailer information are sent for manual review.
    </p>

    <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
      <p className="text-sm font-semibold text-blue-900">How it works</p>
      <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-blue-900">
        <li>Choose an approved U.S. retailer and paste product URLs.</li>
        <li>U-KARI verifies product information and eligibility.</li>
        <li>Search for a traveler and submit your request.</li>
        <li>Purchase merchandise directly after the traveler accepts.</li>
      </ol>
    </div>

    <Link
      href="/buyer/orders/new"
      className="mt-6 inline-flex rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
    >
      Start a shopping request
    </Link>
  </div>
</section>
         <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recent shopping requests
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review the progress of requests you have already submitted.
              </p>
            </div>

            <Link
              href="/buyer/orders"
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              View all orders
            </Link>
          </div>

          {ordersError && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {ordersError}
            </p>
          )}

          {loading ? (
            <p className="py-5 text-sm text-slate-500">
              Loading your requests...
            </p>
          ) : orders.length === 0 ? (
            <div className="rounded-xl bg-slate-50 px-4 py-6 text-center">
              <p className="font-semibold text-slate-800">
                No shopping requests yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Your submitted requests will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {orders.slice(0, 5).map((order, index) => {
                const id = order.order_id ?? order.id;
                const status = orderStatusLabel(order.status);

                return (
                  <div
                    key={String(id ?? index)}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {orderTitle(order)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {order.store_name || order.retailer || "Retailer"}{" "}
                        {order.created_at
                          ? `· ${formatDate(order.created_at)}`
                          : ""}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {status}
                      </p>
                    </div>

                    {id !== undefined && id !== null && (
                      <Link
                        href={`/buyer/orders/${id}`}
                        className="text-sm font-semibold text-blue-700 hover:text-blue-900"
                      >
                        Open request
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          U-KARI connects buyers with travelers. Travelers must accept a
          request before the next order steps become available.
        </p>
      </div>
    </main>
  );
}