"use client";

import { FormEvent, useEffect, useState } from "react";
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

const RETAILERS = [
  "Amazon",
  "Walmart",
  "Target",
  "Macy's",
  "Costco",
];

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

const emptyItem = (): OrderItem => ({
  item_name: "",
  weight_lbs: "",
  length_in: "",
  width_in: "",
  height_in: "",
});

function displayDate(value?: string | null) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not provided"
    : date.toLocaleDateString();
}

export default function NewBuyerOrderPage() {
  const router = useRouter();

  const [retailer, setRetailer] = useState("Amazon");
  const [destination, setDestination] = useState("");
  const [travelers, setTravelers] = useState<Traveler[]>([]);
  const [selectedTraveler, setSelectedTraveler] =
    useState<Traveler | null>(null);

  const [items, setItems] = useState<OrderItem[]>([emptyItem()]);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");

  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) router.push("/login");
  }, [router]);

  function updateItem(
    index: number,
    field: keyof OrderItem,
    value: string
  ) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  function addItem() {
    setItems((current) => [...current, emptyItem()]);
  }

  function removeItem(index: number) {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function searchTravelers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSelectedTraveler(null);
    setTravelers([]);
    setSearched(false);

    if (destination.trim().length < 2) {
      setError("Enter a destination city or country.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    setSearching(true);

    try {
      const response = await fetch(
        `${API_BASE}/travelers/available?destination=${encodeURIComponent(destination.trim())}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to search for available travelers."
        );
      }

      setTravelers(
        Array.isArray(data.travelers) ? data.travelers : []
      );
      setSearched(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to search for travelers."
      );
    } finally {
      setSearching(false);
    }
  }

  function validateItems(): string | null {
    if (items.length === 0) return "Add at least one item.";

    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const numberFields = [
        item.weight_lbs,
        item.length_in,
        item.width_in,
        item.height_in,
      ];

      if (!item.item_name.trim()) {
        return `Enter a name for item ${index + 1}.`;
      }

      if (
        numberFields.some(
          (value) => value.trim() === "" || !Number.isFinite(Number(value))
        )
      ) {
        return `Enter valid weight and dimensions for item ${index + 1}.`;
      }

      if (
        Number(item.weight_lbs) <= 0 ||
        Number(item.length_in) <= 0 ||
        Number(item.width_in) <= 0 ||
        Number(item.height_in) <= 0
      ) {
        return `Weight and dimensions for item ${index + 1} must be greater than zero.`;
      }

      if (
        Number(item.length_in) > 16 ||
        Number(item.width_in) > 9 ||
        Number(item.height_in) > 22
      ) {
        return `Item ${index + 1} exceeds the maximum dimensions of 16 × 9 × 22 inches (L × W × H).`;
      }

    }

    return null;
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedTraveler) {
      setError("Search for and select an available traveler first.");
      return;
    }

    const itemError = validateItems();
    if (itemError) {
      setError(itemError);
      return;
    }

    if (!recipientName.trim()) {
      setError("Enter the recipient's full name.");
      return;
    }

    if (!/^\+[1-9]\d{7,14}$/.test(recipientPhone.trim())) {
      setError("Enter the recipient's phone in international format, such as +2348012345678.");
      return;
    }

    const totalWeight = items.reduce(
      (sum, item) => sum + Number(item.weight_lbs),
      0
    );

    if (
      selectedTraveler.remaining_capacity_lbs !== null &&
      selectedTraveler.remaining_capacity_lbs !== undefined &&
      totalWeight > selectedTraveler.remaining_capacity_lbs
    ) {
      setError(
        `These items total ${totalWeight.toFixed(2)} lbs, but this trip currently shows ${selectedTraveler.remaining_capacity_lbs.toFixed(2)} lbs remaining. Please select another traveler or adjust the items.`
      );
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    const payload = {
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
    };

    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/orders/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Your order request could not be submitted."
        );
      }

      setSuccess(
        `Your ${retailer} request was submitted successfully. Order #${data.order_id}.`
      );

      router.push(`/buyer/orders/${data.order_id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your order request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <button
          type="button"
          onClick={() => router.push("/buyer/home")}
          className="mb-5 text-sm font-semibold text-blue-700 hover:underline"
        >
          ← Back to Buyer Dashboard
        </button>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Create a Shopping Request
          </h1>
          <p className="mt-2 text-gray-600">
            Choose a supported U.S. retailer, find a traveler, and submit
            your package request.
          </p>
        </div>

        <div className="mb-7 rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-bold text-blue-950">
            How U-KARI works
          </h2>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-blue-900">
            <li>Choose a retailer and describe the items you want.</li>
            <li>Select a traveler heading to your destination.</li>
            <li>The traveler reviews and accepts or declines your request.</li>
            <li>After acceptance, you purchase the merchandise directly from the retailer.</li>
            <li>U-KARI collects its applicable service fees through checkout.</li>
          </ol>
          <p className="mt-3 text-sm font-medium text-blue-900">
            U-KARI does not purchase merchandise on your behalf.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {success}
          </div>
        )}

        <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-gray-900">
            Go to any of these 5 approved retailers, select the item you want delivered, copy URL and paste for verification on U-KARI.
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            U-KARI currently supports these five retailers.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {RETAILERS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setRetailer(name)}
                className={`rounded-lg border px-3 py-4 text-sm font-semibold ${
                  retailer === name
                    ? "border-blue-700 bg-blue-50 text-blue-800 ring-2 ring-blue-200"
                    : "border-gray-200 bg-white text-gray-700 hover:border-blue-300"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </section>

        <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-gray-900">
            2. Find your traveler
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Search by the destination city or country where the package
            will be delivered.
          </p>

          <form
            onSubmit={searchTravelers}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <input
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              placeholder="For example: Lagos or Nigeria"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-3 text-gray-900"
              minLength={2}
              required
            />
            <button
              type="submit"
              disabled={searching}
              className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {searching ? "Searching..." : "Search Travelers"}
            </button>
          </form>

          {searched && (
            <div className="mt-5">
              {travelers.length === 0 ? (
                <p className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-800">
                  No active traveler trips were found for that destination.
                  Try another city or country.
                </p>
              ) : (
                <>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Available trip results ({travelers.length})
                  </h3>
                  <div className="space-y-3">
                    {travelers.map((traveler) => {
                      const selectable =
                        traveler.can_accept_packages &&
                        traveler.trip_status === "active";

                      const isSelected =
                        selectedTraveler?.trip_id === traveler.trip_id;

                      return (
                        <div
                          key={traveler.trip_id}
                          className={`rounded-lg border p-4 ${
                            isSelected
                              ? "border-blue-700 bg-blue-50"
                              : "border-gray-200"
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row">
                            <div>
                              <h4 className="font-bold text-gray-900">
                                Traveler: {traveler.first_name}
                              </h4>
                              <p className="mt-1 text-sm text-gray-700">
                                {traveler.origin} → {traveler.destination}
                              </p>
                              <p className="mt-2 text-sm text-gray-600">
                                Departure: {displayDate(traveler.departure_date)}
                              </p>
                              <p className="text-sm text-gray-600">
                                Estimated arrival:{" "}
                                {displayDate(
                                  traveler.estimated_delivery_timeframe ||
                                  traveler.arrival_date
                                )}
                              </p>
                              <p className="mt-2 text-sm text-gray-700">
                                Remaining luggage capacity:{" "}
                                <strong>
                                  {traveler.remaining_capacity_lbs === null ||
                                  traveler.remaining_capacity_lbs === undefined
                                    ? "Not declared"
                                    : `${traveler.remaining_capacity_lbs} lbs`}
                                </strong>
                              </p>
                              {traveler.estimated_delivery_note && (
                                <p className="mt-1 text-xs text-gray-500">
                                  {traveler.estimated_delivery_note}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-col items-start gap-2 sm:items-end">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  selectable
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {selectable
                                  ? "Accepting packages"
                                  : "Not accepting packages"}
                              </span>
                              <button
                                type="button"
                                disabled={!selectable}
                                onClick={() => setSelectedTraveler(traveler)}
                                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {isSelected ? "Selected" : "Select Traveler"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {selectedTraveler && (
            <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm font-medium text-green-800">
              Selected traveler: {selectedTraveler.first_name} —{" "}
              {selectedTraveler.destination}
            </p>
          )}
        </section>

        <form onSubmit={submitOrder}>
          <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold text-gray-900">
              3. Enter your merchandise
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              U-KARI does not collect merchandise prices. Enter each item&apos;s
              weight in pounds and dimensions in inches.
            </p>

            <div className="mt-4 space-y-5">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-bold text-gray-900">
                      Item {index + 1}
                    </h3>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="text-sm font-semibold text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Item name or description
                  </label>
                  <input
                    value={item.item_name}
                    onChange={(event) =>
                      updateItem(index, "item_name", event.target.value)
                    }
                    placeholder="Example: Laptop, shoes, clothing"
                    maxLength={255}
                    required
                    className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Item weight (lbs)
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.weight_lbs}
                        onChange={(event) =>
                          updateItem(index, "weight_lbs", event.target.value)
                        }
                        placeholder="Weight in pounds"
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                      />
                    </div>
                  </div>

                  <p className="mb-2 mt-4 text-sm font-semibold text-gray-700">
                    Item dimensions (inches)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      ["length_in", "Length", "16"],
                      ["width_in", "Width", "9"],
                      ["height_in", "Height", "22"],
                    ] as const).map(([field, label, maximum]) => (
                      <div key={field}>
                        <label className="mb-1 block text-xs text-gray-600">
                          {label} (max {maximum}")
                        </label>
                        <input
                          type="number"
                          min="0.01"
                          max={maximum}
                          step="0.01"
                          value={item[field]}
                          onChange={(event) =>
                            updateItem(index, field, event.target.value)
                          }
                          placeholder={label}
                          required
                          className="w-full rounded-lg border border-gray-300 px-2 py-3 text-gray-900"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addItem}
              className="mt-4 rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              + Add Another Item
            </button>

            <div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
              <p className="font-semibold">
                Package size and trip capacity rules
              </p>
              <p className="mt-1">
                Each item must be no larger than 16 × 9 × 22 inches
                (length × width × height).
              </p>
              <p className="mt-1">
                Weight is checked against the selected traveler's remaining
                total trip capacity. There is no separate 20-lb per-item
                limit.
              </p>
            </div>
          </section>

          <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold text-gray-900">
              4. Recipient information
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Enter the full name and international phone number of the
              person receiving the package.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Recipient full name
                </label>
                <input
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  minLength={2}
                  maxLength={120}
                  required
                  placeholder="Full name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Recipient phone number
                </label>
                <input
                  type="tel"
                  value={recipientPhone}
                  onChange={(event) => setRecipientPhone(event.target.value)}
                  required
                  placeholder="+2348012345678"
                  className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Include the country code, beginning with +. Example:
                  +2348012345678.
                </p>
              </div>
            </div>
          </section>

          <section className="mb-7 rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="font-bold text-amber-950">
              Important: merchandise purchase and payment
            </h2>
            <p className="mt-2 text-sm text-amber-900">
              Submitting this request does not purchase merchandise or
              charge you for U-KARI service fees. The traveler must first
              accept your request. You then purchase the merchandise
              directly from the selected retailer and complete the
              applicable U-KARI service-fee payment process.
            </p>
          </section>

          <button
            type="submit"
            disabled={submitting || !selectedTraveler}
            className="w-full rounded-xl bg-blue-700 px-6 py-4 text-lg font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {submitting ? "Submitting Request..." : "Submit Shopping Request"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-500">
          By continuing, you acknowledge that merchandise purchases are
          made directly with the retailer, not through U-KARI.
        </p>
      </div>
    </main>
  );
}