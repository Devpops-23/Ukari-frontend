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
          <div className="border-b border-slate-200 px-5 py-5 sm:px-7">
            <h2 className="text-xl font-bold text-slate-900">
              Create a shopping request
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete each step in order. You can go back to an earlier step
              to make changes before submitting.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              {steps.map((step) => {
                const isCurrent = activeStep === step.number;
                const isComplete = activeStep > step.number;

                return (
                  <button
                    key={step.number}
                    type="button"
                    disabled={step.number > activeStep || step.number === 4}
                    onClick={() => {
                      if (step.number < activeStep) {
                        setError("");
                        setActiveStep(step.number);
                      }
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-3 text-left text-sm ${
                      isCurrent
                        ? "border-blue-700 bg-blue-50 text-blue-800"
                        : isComplete
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isCurrent
                          ? "bg-blue-700 text-white"
                          : isComplete
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {isComplete ? "✓" : step.number}
                    </span>
                    <span className="font-semibold">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-5 py-6 sm:px-7 sm:py-7">
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {activeStep === 1 && (
              <div>
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Step 1: Choose your retailer and add items
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Select the U.S. retailer where you plan to shop, then list
                    the items you want the traveler to carry.
                  </p>
                </div>

                <label className="mb-3 block text-sm font-semibold text-slate-800">
                  Approved U.S. retailers
                </label>

                <div className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {RETAILERS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setRetailer(name)}
                      className={`rounded-xl border px-3 py-4 text-center text-sm font-bold ${
                        retailer === name
                          ? "border-blue-700 bg-blue-50 text-blue-800 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                      }`}
                    >
                      {name}
                      {retailer === name && (
                        <span className="mt-1 block text-xs font-medium">
                          Selected
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h4 className="font-bold text-slate-900">
                      Items from {retailer}
                    </h4>
                    <p className="text-sm text-slate-500">
                      Enter each item&apos;s weight and package dimensions.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={addItem}
                    className="w-fit rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    + Add another item
                  </button>
                </div>

                <div className="space-y-4">
                  {items.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <h5 className="font-semibold text-slate-900">
                          Item {index + 1}
                        </h5>

                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="text-sm font-semibold text-red-600 hover:text-red-800"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-sm font-medium text-slate-700">
                            Item name or description
                          </label>
                          <input
                            type="text"
                            value={item.item_name}
                            onChange={(event) =>
                              updateItem(index, "item_name", event.target.value)
                            }
                            placeholder="Example: Men's running shoes"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">
                            Weight (lb)
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.weight_lbs}
                            onChange={(event) =>
                              updateItem(index, "weight_lbs", event.target.value)
                            }
                            placeholder="e.g. 3"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">
                            Length (inches)
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.1"
                            value={item.length_in}
                            onChange={(event) =>
                              updateItem(index, "length_in", event.target.value)
                            }
                            placeholder="Maximum 16"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">
                            Width (inches)
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.1"
                            value={item.width_in}
                            onChange={(event) =>
                              updateItem(index, "width_in", event.target.value)
                            }
                            placeholder="Maximum 9"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">
                            Height (inches)
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.1"
                            value={item.height_in}
                            onChange={(event) =>
                              updateItem(index, "height_in", event.target.value)
                            }
                            placeholder="Maximum 22"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">
                    Combined item weight: {totalWeight.toFixed(2)} lb
                  </p>
                  <button
                    type="button"
                    onClick={continueToTravelerSearch}
                    className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Continue to traveler search
                  </button>
                </div>

                <p className="mt-4 text-xs leading-5 text-slate-500">
                  Each item must fit within 16 × 9 × 22 inches. The combined
                  weight of all items must fit within the traveler&apos;s
                  remaining trip capacity. Items are subject to U-KARI
                  screening and applicable restrictions.
                </p>
              </div>
            )}

            {activeStep === 2 && (
              <div>
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Step 2: Find and select a traveler
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Search by the destination city or country where your items
                    need to go.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="flex-1">
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Destination
                    </label>
                    <input
                      type="text"
                      value={destination}
                      onChange={(event) => {
                        setDestination(event.target.value);
                        setSelectedTraveler(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void searchTravelers();
                        }
                      }}
                      placeholder="Example: Accra, Ghana"
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div className="sm:self-end">
                    <button
                      type="button"
                      onClick={() => void searchTravelers()}
                      disabled={searching}
                      className="w-full rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                    >
                      {searching ? "Searching..." : "Search travelers"}
                    </button>
                  </div>
                </div>

                {searched && (
                  <div className="mt-7">
                    <h4 className="mb-3 font-bold text-slate-900">
                      Available traveler results
                    </h4>

                    {travelers.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                        No travelers were found for this destination. Try
                        another city or country.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {travelers.map((traveler) => {
                          const eligible = isSelectableTraveler(traveler);
                          const capacity = remainingCapacity(traveler);
                          const selected =
                            selectedTraveler?.traveler_id ===
                              traveler.traveler_id &&
                            selectedTraveler?.trip_id === traveler.trip_id;

                          return (
                            <div
                              key={`${traveler.traveler_id}-${traveler.trip_id}`}
                              className={`rounded-xl border p-4 ${
                                selected
                                  ? "border-blue-700 bg-blue-50 ring-2 ring-blue-100"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                <div>
                                  <h5 className="font-bold text-slate-900">
                                    {traveler.first_name}
                                  </h5>
                                  <p className="mt-1 text-sm text-slate-600">
                                    {traveler.origin} → {traveler.destination}
                                  </p>

                                  <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-slate-600 sm:grid-cols-2">
                                    <p>
                                      Departure:{" "}
                                      <span className="font-medium text-slate-800">
                                        {formatDate(traveler.departure_date)}
                                      </span>
                                    </p>
                                    <p>
                                      Estimated arrival:{" "}
                                      <span className="font-medium text-slate-800">
                                        {formatDate(traveler.arrival_date)}
                                      </span>
                                    </p>
                                    <p>
                                      Remaining capacity:{" "}
                                      <span className="font-medium text-slate-800">
                                        {capacity === null
                                          ? "Not provided"
                                          : `${capacity.toFixed(2)} lb`}
                                      </span>
                                    </p>
                                    <p>
                                      Trip status:{" "}
                                      <span className="font-medium text-slate-800">
                                        {traveler.trip_status || "Not provided"}
                                      </span>
                                    </p>
                                  </div>

                                  {traveler.estimated_delivery_timeframe && (
                                    <p className="mt-2 text-sm text-slate-600">
                                      Delivery timeframe:{" "}
                                      {traveler.estimated_delivery_timeframe}
                                    </p>
                                  )}

                                  {traveler.estimated_delivery_note && (
                                    <p className="mt-1 text-sm text-slate-500">
                                      {traveler.estimated_delivery_note}
                                    </p>
                                  )}
                                </div>

                                <div className="shrink-0">
                                  {eligible ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedTraveler(traveler);
                                        setError("");
                                      }}
                                      className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold sm:w-auto ${
                                        selected
                                          ? "bg-blue-800 text-white"
                                          : "border border-blue-700 text-blue-700 hover:bg-blue-50"
                                      }`}
                                    >
                                      {selected ? "Selected" : "Select traveler"}
                                    </button>
                                  ) : (
                                    <span className="inline-block rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
                                      Not accepting packages
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-7 flex flex-wrap justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setActiveStep(1);
                    }}
                    className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Back to items
                  </button>

                  <button
                    type="button"
                    onClick={continueToRecipient}
                    disabled={!selectedTraveler}
                    className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue to recipient
                  </button>
                </div>
              </div>
            )}

            {activeStep === 3 && (
              <div>
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Step 3: Enter recipient details
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Provide the recipient&apos;s name and international phone
                    number for this request.
                  </p>
                </div>

                {selectedTraveler && (
                  <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
                    <p className="text-sm font-semibold text-blue-900">
                      Selected traveler
                    </p>
                    <p className="mt-1 font-bold text-slate-900">
                      {selectedTraveler.first_name}
                    </p>
                    <p className="text-sm text-slate-700">
                      {selectedTraveler.origin} → {selectedTraveler.destination}
                    </p>
                  </div>
                )}

                <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h4 className="font-bold text-slate-900">Request summary</h4>
                  <p className="mt-2 text-sm text-slate-700">
                    Retailer: <strong>{retailer}</strong>
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    Number of items: <strong>{items.length}</strong>
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    Combined weight: <strong>{totalWeight.toFixed(2)} lb</strong>
                  </p>
                  <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-600">
                    {items.map((item, index) => (
                      <li key={index}>
                        {item.item_name || `Item ${index + 1}`}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Recipient&apos;s full name
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(event) => setRecipientName(event.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Recipient&apos;s phone number
                    </label>
                    <input
                      type="tel"
                      value={recipientPhone}
                      onChange={(event) => setRecipientPhone(event.target.value)}
                      placeholder="+233XXXXXXXXX"
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Include the plus sign and country code.
                    </p>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setActiveStep(2);
                    }}
                    disabled={submitting}
                    className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Back to traveler
                  </button>

                  <button
                    type="button"
                    onClick={() => void submitOrder()}
                    disabled={submitting}
                    className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? "Submitting request..." : "Submit shopping request"}
                  </button>
                </div>

                <p className="mt-5 text-xs leading-5 text-slate-500">
                  Submitting this request does not mean the traveler has
                  accepted it. Follow the request status for the next step.
                </p>
              </div>
            )}

            {activeStep === 4 && (
              <div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">
                      ✓
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-emerald-900">
                        Shopping request submitted
                      </h3>
                      <p className="mt-1 text-sm text-emerald-800">
                        {successMessage}
                      </p>
                      {newOrderId !== null && (
                        <p className="mt-2 text-sm font-semibold text-emerald-900">
                          Request number: #{newOrderId}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
                  <h4 className="font-bold text-slate-900">
                    What happens next?
                  </h4>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Your request is now available for the selected traveler to
                    review. Check its status in your order details. When the
                    traveler accepts, follow the instructions shown there to
                    continue. Any required U-KARI service-fee payment is handled
                    through the existing order page.
                  </p>

                  {newOrderId !== null && (
                    <Link
                      href={`/buyer/orders/${newOrderId}`}
                      className="mt-5 inline-flex rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
                    >
                      View request status and details
                    </Link>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={startAnotherRequest}
                    className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Create another request
                  </button>
                  <Link
                    href="/buyer/orders"
                    className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View all my orders
                  </Link>
                </div>
              </div>
            )}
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