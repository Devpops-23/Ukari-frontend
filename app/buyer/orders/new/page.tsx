
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type ProductInspection = {
  product_url: string;
  retailer: string;
  product_name?: string | null;
  description?: string | null;
  status: string;
  measurements_complete?: boolean;
  measurement_review_required?: boolean;
  screening_status?: string;
  screening_notes?: string;
};

type OrderItem = {
  product_url: string;
  inspection: ProductInspection | null;
  inspecting: boolean;
  error: string;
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

const RETAILERS = ["Amazon", "Walmart", "Target", "Macy's", "Costco"];

function retailerFromProductUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl.trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    ) {
      return null;
    }

    const allowed: Record<string, string> = {
      "amazon.com": "Amazon",
      "www.amazon.com": "Amazon",
      "walmart.com": "Walmart",
      "www.walmart.com": "Walmart",
      "target.com": "Target",
      "www.target.com": "Target",
      "macys.com": "Macy's",
      "www.macys.com": "Macy's",
      "costco.com": "Costco",
      "www.costco.com": "Costco",
    };

    return allowed[url.hostname.toLowerCase()] || null;
  } catch {
    return null;
  }
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

const emptyItem = (): OrderItem => ({
  product_url: "",
  inspection: null,
  inspecting: false,
  error: "",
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

    if (!token) {
      router.push("/login");
    }
  }, [router]);

  function updateItem(index: number, value: string) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              product_url: value,
              inspection: null,
              inspecting: false,
              error: "",
            }
          : item
      )
    );
  }

  async function inspectItem(index: number) {
    const item = items[index];
    const productUrl = item.product_url.trim();
    const detectedRetailer = retailerFromProductUrl(productUrl);

    if (!detectedRetailer) {
      setItems((current) =>
        current.map((entry, itemIndex) =>
          itemIndex === index
            ? {
                ...entry,
                inspection: null,
                error:
                  "Enter a valid HTTPS product URL from Amazon, Walmart, Target, Macy's, or Costco.",
              }
            : entry
        )
      );
      return;
    }

    const mixedRetailer = items.some(
      (entry, itemIndex) =>
        itemIndex !== index &&
        entry.product_url.trim() &&
        retailerFromProductUrl(entry.product_url) !== detectedRetailer
    );

    if (mixedRetailer) {
      setItems((current) =>
        current.map((entry, itemIndex) =>
          itemIndex === index
            ? {
                ...entry,
                inspection: null,
                error:
                  "Create separate requests for products from different retailers.",
              }
            : entry
        )
      );
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    setError("");

    setItems((current) =>
      current.map((entry, itemIndex) =>
        itemIndex === index
          ? {
              ...entry,
              inspecting: true,
              inspection: null,
              error: "",
            }
          : entry
      )
    );

    try {
      const response = await fetch(
        `${API_BASE}/orders/inspect-product`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            retailer: detectedRetailer,
            product_url: productUrl,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "U-KARI could not verify this product URL."
        );
      }

      // Measurements must be explicitly confirmed by the backend.
      // Missing or incomplete measurements require manual review.
      const measurementsVerified =
        data.measurements_complete === true &&
        data.measurement_review_required !== true;

      const inspection: ProductInspection = {
        ...data,
        product_url: productUrl,
        retailer: data.retailer || detectedRetailer,
        status:
          data.status === "rejected"
            ? "rejected"
            : measurementsVerified
              ? data.status || "manual_review"
              : "manual_review",
      };

      setItems((current) =>
        current.map((entry, itemIndex) =>
          itemIndex === index &&
          entry.product_url.trim() === productUrl
            ? {
                ...entry,
                inspecting: false,
                inspection,
                error: "",
              }
            : entry
        )
      );
    } catch (err) {
      setItems((current) =>
        current.map((entry, itemIndex) =>
          itemIndex === index &&
          entry.product_url.trim() === productUrl
            ? {
                ...entry,
                inspecting: false,
                inspection: null,
                error:
                  err instanceof Error
                    ? err.message
                    : "Product verification failed.",
              }
            : entry
        )
      );
    }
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

  async function searchTravelers(
    event: FormEvent<HTMLFormElement>
  ) {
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
          data.detail ||
            "Unable to search for available travelers."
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
    if (items.length === 0) {
      return "Add at least one product URL.";
    }

    if (items.some((item) => !item.product_url.trim())) {
      return "Enter a product URL for every item.";
    }

    const retailerNames = items.map((item) =>
      retailerFromProductUrl(item.product_url)
    );

    if (retailerNames.some((name) => !name)) {
      return "Use a valid HTTPS product URL from one of the five approved retailers.";
    }

    if (retailerNames.some((name) => name !== retailerNames[0])) {
      return "Create separate requests for products from different retailers.";
    }

    for (let index = 0; index < items.length; index++) {
      const item = items[index];

      if (item.inspecting) {
        return `Wait for product ${index + 1} verification to finish.`;
      }

      if (
        !item.inspection ||
        item.inspection.product_url !== item.product_url.trim()
      ) {
        return `Verify product URL ${index + 1} before submitting.`;
      }

      if (item.inspection.status === "rejected") {
        return `Product ${index + 1} was rejected and cannot be submitted.`;
      }

      if (
        !["pass", "manual_review"].includes(
          item.inspection.status
        )
      ) {
        return `Product ${index + 1} must be verified before submitting.`;
      }
    }

    return null;
  }

  async function submitOrder(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedTraveler) {
      setError(
        "Search for and select an available traveler first."
      );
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
      setError(
        "Enter the recipient's phone in international format, such as +2348012345678."
      );
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const payload = {
      retailer: items[0].inspection!.retailer,
      items: items.map((item) => ({
        product_url: item.product_url.trim(),
      })),
      traveler_id: selectedTraveler.traveler_id,
      trip_id: selectedTraveler.trip_id,
      restricted_item: false,
      recipient_name: recipientName.trim(),
      recipient_phone: recipientPhone.trim(),
    };

    setSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE}/orders/create-order`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Your order request could not be submitted."
        );
      }

      setSuccess(
        `Your ${items[0].inspection!.retailer} request was submitted successfully. Order #${data.order_id}.`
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
            Shop at an approved U.S. retailer, paste the product URL
            for U-KARI verification, and find a traveler.
          </p>
        </div>

        <div className="mb-7 rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-bold text-blue-950">
            How U-KARI works
          </h2>

          <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-blue-900">
            <li>
              Shop at an approved retailer and paste each product
              URL for U-KARI verification.
            </li>
            <li>Select a traveler heading to your destination.</li>
            <li>
              The traveler reviews and accepts or declines your
              request.
            </li>
            <li>
              After acceptance, you purchase the merchandise
              directly from the retailer.
            </li>
            <li>
              After acceptance and your direct retailer purchase,
              complete the applicable U-KARI service-fee payment
              process.
            </li>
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
            Shop only at our five approved U.S. retailers.
          </h2>

          <p className="mt-1 text-sm text-gray-600">
            Visit Amazon, Walmart, Target, Macy’s, or Costco, find
            the product you want, copy its product URL, and paste
            the URL below for U-KARI verification.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {RETAILERS.map((name) => (
              <span
                key={name}
                className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700"
              >
                {name}
              </span>
            ))}
          </div>
        </section>

        <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-gray-900">
            2. Find your traveler
          </h2>

          <p className="mt-1 text-sm text-gray-600">
            Search by the destination city or country where the
            package will be delivered.
          </p>

          <form
            onSubmit={searchTravelers}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <input
              value={destination}
              onChange={(event) =>
                setDestination(event.target.value)
              }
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
                  No active traveler trips were found for that
                  destination. Try another city or country.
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
                        selectedTraveler?.trip_id ===
                        traveler.trip_id;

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
                                {traveler.origin} →{" "}
                                {traveler.destination}
                              </p>

                              <p className="mt-2 text-sm text-gray-600">
                                Departure:{" "}
                                {displayDate(
                                  traveler.departure_date
                                )}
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
                                  {traveler.remaining_capacity_lbs ===
                                    null ||
                                  traveler.remaining_capacity_lbs ===
                                    undefined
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
                                onClick={() =>
                                  setSelectedTraveler(traveler)
                                }
                                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {isSelected
                                  ? "Selected"
                                  : "Select Traveler"}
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
              3. Add your product URLs
            </h2>

            <p className="mt-1 text-sm text-gray-600">
              Paste each product URL. U-KARI retrieves product
              details and packaged measurements from the retailer.
              You do not need to enter product names, weight, or
              dimensions. Products with incomplete retailer data
              are sent for manual review.
            </p>

            <div className="mt-4 space-y-4">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-bold text-gray-900">
                      Product {index + 1}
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
                    Product URL
                  </label>

                  <input
                    type="url"
                    value={item.product_url}
                    onChange={(event) =>
                      updateItem(index, event.target.value)
                    }
                    placeholder="https://www.amazon.com/..."
                    required
                    className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                  />

                  <button
                    type="button"
                    onClick={() => inspectItem(index)}
                    disabled={
                      !item.product_url.trim() || item.inspecting
                    }
                    className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                  >
                    {item.inspecting
                      ? "Verifying..."
                      : "Verify Product URL"}
                  </button>

                  {item.error && (
                    <p
                      role="alert"
                      className="mt-3 text-sm text-red-700"
                    >
                      {item.error}
                    </p>
                  )}

                  {item.inspection && (
                    <div
                      className={`mt-3 rounded-lg p-3 text-sm ${
                        item.inspection.status === "rejected"
                          ? "bg-red-50 text-red-800"
                          : item.inspection.status === "manual_review"
                            ? "bg-amber-50 text-amber-900"
                            : "bg-green-50 text-green-800"
                      }`}
                    >
                      <p className="font-semibold">
                        {item.inspection.status === "rejected"
                          ? "Product rejected"
                          : item.inspection.status ===
                              "manual_review"
                            ? "Manual review required"
                            : "Product URL verified"}
                      </p>

                      {item.inspection.product_name && (
                        <p className="mt-1">
                          Product: {item.inspection.product_name}
                        </p>
                      )}

                      {item.inspection.status === "manual_review" && (
                        <p className="mt-1">
                          U-KARI will review missing or unverified
                          product information. You do not need to
                          provide measurements.
                        </p>
                      )}

                      {item.inspection.screening_notes && (
                        <p className="mt-1">
                          {item.inspection.screening_notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addItem}
              className="mt-4 rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              + Add Another Product URL
            </button>

            <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
              All product URLs in one request must come from the
              same approved retailer. Create separate requests for
              different retailers. U-KARI checks product eligibility
              and trip capacity using information retrieved by the
              backend.
            </p>
          </section>

          <section className="mb-7 rounded-xl bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold text-gray-900">
              4. Recipient information
            </h2>

            <p className="mt-1 text-sm text-gray-600">
              Enter the full name and international phone number of
              the person receiving the package.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Recipient full name
                </label>

                <input
                  value={recipientName}
                  onChange={(event) =>
                    setRecipientName(event.target.value)
                  }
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
                  onChange={(event) =>
                    setRecipientPhone(event.target.value)
                  }
                  required
                  placeholder="+2348012345678"
                  className="w-full rounded-lg border border-gray-300 px-3 py-3 text-gray-900"
                />

                <p className="mt-1 text-xs text-gray-500">
                  Include the country code, beginning with +.
                  Example: +2348012345678.
                </p>
              </div>
            </div>
          </section>

          <section className="mb-7 rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="font-bold text-amber-950">
              Important: merchandise purchase and payment
            </h2>

            <p className="mt-2 text-sm text-amber-900">
              Submitting this request does not purchase merchandise
              or charge you for U-KARI service fees. The traveler
              must first accept your request. You then purchase the
              merchandise directly from the selected retailer and
              complete the applicable U-KARI service-fee payment
              process.
            </p>
          </section>

          <button
            type="submit"
            disabled={
              submitting ||
              !selectedTraveler ||
              items.some(
                (item) =>
                  item.inspecting ||
                  !item.inspection ||
                  item.inspection.status === "rejected"
              )
            }
            className="w-full rounded-xl bg-blue-700 px-6 py-4 text-lg font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {submitting
              ? "Submitting Request..."
              : "Submit Shopping Request"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-500">
          By continuing, you acknowledge that merchandise purchases
          are made directly with the retailer, not through U-KARI.
        </p>
      </div>
    </main>
  );
}
