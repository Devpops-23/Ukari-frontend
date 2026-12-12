"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";

type TravelerShippingAddress = {
  line1: string;
  line2?: string | null;
  city: string;
  state?: string | null;
  postal_code?: string | null;
  country: string;
};

type BuyerOrder = {
  id?: number;
  order_id: number | string;
  status: string;
  item_name?: string | null;
  store_name?: string | null;
  platform_fee?: number | string | null;
  weight_fee?: number | string | null;
  traveler_fee?: number | string | null;
  total_charged?: number | string | null;
  created_at?: string | null;
  delivered_at?: string | null;
  traveler_name?: string | null;
  traveler_shipping_address?: TravelerShippingAddress | null;
};

type ApiResponse = {
  detail?: string;
};

type PaymentIntentResponse = {
  order_id: number;
  payment_intent_id: string;
  client_secret: string;
  amount_cents: number;
  currency: string;
};

type ConfirmResponse = {
  status?: string;
  order_id?: number;
  order_status?: string;
  message?: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

function formatMoney(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatStatus(status: string): string {
  return (status || "unknown")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function readResponse(response: Response) {
  return response.json().catch(() => ({}));
}

async function fetchBuyerOrder(
  orderId: string,
  token: string
): Promise<BuyerOrder> {
  const response = await fetch(
    `${API_BASE}/orders/buyer/${encodeURIComponent(orderId)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  const data = await readResponse(response);

  if (!response.ok) {
    throw new Error(
      (data as ApiResponse).detail || "Unable to load order details."
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    !(data as BuyerOrder).order_id
  ) {
    throw new Error("The server returned an invalid order response.");
  }

  return data as BuyerOrder;
}

async function confirmPaymentOnBackend(
  orderId: string,
  token: string
): Promise<ConfirmResponse> {
  const response = await fetch(
    `${API_BASE}/orders/walmart/${encodeURIComponent(orderId)}/payment-confirm`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  const data = await readResponse(response);

  if (!response.ok) {
    throw new Error(
      (data as ApiResponse).detail ||
        "The server could not confirm your payment."
    );
  }

  return data as ConfirmResponse;
}

type StripeCheckoutFormProps = {
  orderId: string;
  token: string;
  onPaid: (status: string) => Promise<void>;
};

function StripeCheckoutForm({
  orderId,
  token,
  onPaid,
}: StripeCheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!stripe || !elements || submitting) {
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/buyer/orders/${encodeURIComponent(
            orderId
          )}`,
        },
        redirect: "if_required",
      });

      if (result.error) {
        throw new Error(
          result.error.message || "Stripe could not complete the payment."
        );
      }

      if (result.paymentIntent?.status === "succeeded") {
        const confirmation = await confirmPaymentOnBackend(orderId, token);

        await onPaid(confirmation.order_status || "accepted");
        return;
      }

      if (result.paymentIntent?.status === "processing") {
        setMessage(
          "Your payment is processing. U-KARI will confirm your order after payment verification."
        );
        return;
      }

      setMessage(
        "Payment has not completed yet. Please follow any instructions shown by Stripe."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete payment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-5">
      <PaymentElement />

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || submitting}
        className="w-full rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Processing payment..." : "Pay U-KARI service charges"}
      </button>

      <p className="text-center text-xs text-gray-500">
        Your payment is processed securely by Stripe.
      </p>
    </form>
  );
}

export default function BuyerOrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();

  const [order, setOrder] = useState<BuyerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [token, setToken] = useState("");
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);
  const [stripeConfigLoading, setStripeConfigLoading] = useState(false);
  const [creatingIntent, setCreatingIntent] = useState(false);
  const [clientSecret, setClientSecret] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  const stripeConfigStarted = useRef(false);
  const returnHandled = useRef(false);

  async function refreshOrder(savedToken: string) {
    const refreshedOrder = await fetchBuyerOrder(orderId, savedToken);
    setOrder(refreshedOrder);
    return refreshedOrder;
  }

  useEffect(() => {
    let cancelled = false;

    async function loadOrder() {
      try {
        const savedToken = localStorage.getItem("token");

        if (!savedToken) {
          router.push("/login");
          return;
        }

        if (!cancelled) {
          setToken(savedToken);
        }

        const loadedOrder = await fetchBuyerOrder(orderId, savedToken);

        if (!cancelled) {
          setOrder(loadedOrder);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load order details."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (orderId) {
      loadOrder();
    }

    return () => {
      cancelled = true;
    };
  }, [orderId, router]);

  // Load the Stripe publishable key only for orders awaiting payment.
  useEffect(() => {
    if (
      order?.status !== "awaiting_payment" ||
      stripeConfigStarted.current
    ) {
      return;
    }

    stripeConfigStarted.current = true;
    let cancelled = false;

    async function loadStripeConfiguration() {
      setStripeConfigLoading(true);
      setCheckoutError("");

      try {
        const response = await fetch(`${API_BASE}/stripe/config`, {
          cache: "no-store",
        });

        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(
            (data as ApiResponse).detail ||
              "Unable to load Stripe configuration."
          );
        }

        const publishableKey = (data as { publishable_key?: string })
          .publishable_key;

        if (!publishableKey) {
          throw new Error("Stripe publishable key is missing.");
        }

        const stripe = loadStripe(publishableKey);

        if (!cancelled) {
          setStripePromise(stripe);
        }
      } catch (err) {
        if (!cancelled) {
          setCheckoutError(
            err instanceof Error
              ? err.message
              : "Unable to initialize secure payment."
          );
        }
      } finally {
        if (!cancelled) {
          setStripeConfigLoading(false);
        }
      }
    }

    loadStripeConfiguration();

    return () => {
      cancelled = true;
    };
  }, [order?.status]);

  // Handle a return from Stripe after an authentication redirect.
  useEffect(() => {
    if (
      !stripePromise ||
      !token ||
      order?.status !== "awaiting_payment" ||
      returnHandled.current
    ) {
      return;
    }

    const returnedClientSecret = new URLSearchParams(
      window.location.search
    ).get("payment_intent_client_secret");

    if (!returnedClientSecret) {
      return;
    }

    returnHandled.current = true;
    let cancelled = false;

    async function verifyReturnedPayment() {
      setPaymentMessage("Verifying your payment with U-KARI...");
      setCheckoutError("");

      try {
        const stripe = await stripePromise;

        if (!stripe) {
          throw new Error("Unable to initialize Stripe.");
        }

        const result = await stripe.retrievePaymentIntent(
          returnedClientSecret!
        );

        if (result.error) {
          throw new Error(
            result.error.message || "Unable to retrieve payment status."
          );
        }

        if (result.paymentIntent?.status !== "succeeded") {
          throw new Error(
            "Stripe has not confirmed a successful payment. Your order has not been marked as paid."
          );
        }

        const confirmation = await confirmPaymentOnBackend(orderId, token);

        if (!cancelled) {
          const refreshedOrder = await fetchBuyerOrder(orderId, token);

          if (!cancelled) {
            setOrder(refreshedOrder);
            setClientSecret("");
            setPaymentMessage(
              confirmation.message ||
                "Payment received. Your order is confirmed."
            );

            router.replace(
              `/buyer/orders/${encodeURIComponent(orderId)}`
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setCheckoutError(
            err instanceof Error
              ? err.message
              : "Unable to verify your payment."
          );
          setPaymentMessage("");
        }
      }
    }

    verifyReturnedPayment();

    return () => {
      cancelled = true;
    };
  }, [stripePromise, token, order?.status, orderId, router]);

  async function startCheckout() {
    if (!riskAcknowledged || creatingIntent || !token) {
      return;
    }

    setCreatingIntent(true);
    setCheckoutError("");
    setPaymentMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/orders/walmart/${encodeURIComponent(
          orderId
        )}/payment-intent`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            merchandise_risk_acknowledged: true,
          }),
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          (data as ApiResponse).detail ||
            "Unable to start your payment."
        );
      }

      const payment = data as PaymentIntentResponse;

      if (!payment.client_secret) {
        throw new Error(
          "The payment service did not return a valid payment session."
        );
      }

      setClientSecret(payment.client_secret);
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Unable to start checkout."
      );
    } finally {
      setCreatingIntent(false);
    }
  }

  async function handlePaymentConfirmed(status: string) {
    setClientSecret("");
    setCheckoutError("");
    setPaymentMessage(
      "Payment received. Refreshing your confirmed order details..."
    );

    try {
      const refreshedOrder = await refreshOrder(token);

      if (refreshedOrder.status === "awaiting_payment") {
        setPaymentMessage(
          "Your payment was received by Stripe and is being verified by U-KARI. Your shipping address will appear once U-KARI confirms payment."
        );
        return;
      }

      setPaymentMessage(
        "Payment received. Your traveler reservation is now confirmed."
      );
    } catch (err) {
      setOrder((current) =>
        current
          ? {
              ...current,
              status: status || "accepted",
            }
          : current
      );

      setPaymentMessage(
        "Payment was confirmed. Please refresh this page to load your traveler's shipping address."
      );

      setCheckoutError(
        err instanceof Error
          ? `The order details could not be refreshed: ${err.message}`
          : "The order details could not be refreshed."
      );
    }
  }

  async function copyShippingAddress() {
    if (!order?.traveler_name || !order.traveler_shipping_address) {
      return;
    }

    const address = order.traveler_shipping_address;
    const lines = [
      order.traveler_name,
      address.line1,
      address.line2,
      [address.city, address.state, address.postal_code]
        .filter(Boolean)
        .join(", "),
      address.country,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyMessage("Shipping address copied.");
    } catch {
      setCopyMessage(
        "Unable to copy automatically. You can select and copy the address above."
      );
    }
  }

  const shippingAddress = order?.traveler_shipping_address;
  const shippingAddressAvailable = Boolean(
    order?.traveler_name && shippingAddress
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6 md:p-10">
        <p className="text-gray-600">Loading order details...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-gray-50 p-6 md:p-10">
        <div className="mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm">
          <h1 className="mb-3 text-2xl font-bold text-gray-900">
            Unable to load order
          </h1>
          <p className="mb-6 text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => router.push("/buyer/orders")}
            className="rounded-lg bg-gray-900 px-5 py-3 font-semibold text-white"
          >
            Back to My Orders
          </button>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-gray-50 p-6 md:p-10">
        <div className="mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm">
          <h1 className="mb-3 text-2xl font-bold text-gray-900">
            Order not found
          </h1>
          <button
            type="button"
            onClick={() => router.push("/buyer/orders")}
            className="rounded-lg bg-gray-900 px-5 py-3 font-semibold text-white"
          >
            Back to My Orders
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => router.push("/buyer/orders")}
          className="mb-6 text-sm font-semibold text-blue-700 hover:underline"
        >
          &larr; Back to My Orders
        </button>

        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">
            Order #{order.order_id}
          </h1>
          <p className="mt-2 text-gray-600">
            Review your shopping request and U-KARI service charges.
          </p>
        </div>

        <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-gray-900">
            Order Information
          </h2>

          <div className="space-y-4">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-gray-600">Status</span>
              <span className="font-semibold text-gray-900">
                {formatStatus(order.status)}
              </span>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-gray-600">Retailer</span>
              <span className="font-semibold text-gray-900">
                {order.store_name || "Not available"}
              </span>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-gray-600">Items</span>
              <span className="max-w-md text-right font-semibold text-gray-900">
                {order.item_name || "Not available"}
              </span>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-gray-600">Request created</span>
              <span className="font-medium text-gray-900">
                {order.created_at
                  ? new Date(order.created_at).toLocaleString()
                  : "Unavailable"}
              </span>
            </div>

            {order.delivered_at && (
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-gray-600">Delivered</span>
                <span className="font-medium text-gray-900">
                  {new Date(order.delivered_at).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </section>

        {shippingAddressAvailable && shippingAddress && (
          <section className="mb-6 rounded-xl border border-green-200 bg-white p-6 shadow-sm">
            <h2 className="mb-2 text-lg font-bold text-gray-900">
              Traveler Shipping Address
            </h2>

            <p className="mb-4 text-sm leading-6 text-gray-600">
              Your U-KARI service payment is confirmed. Use the following
              recipient details in the shipping-address section at the
              supported retailer where you purchase your merchandise.
            </p>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-900">
              <p className="font-bold">{order.traveler_name}</p>
              <p>{shippingAddress.line1}</p>

              {shippingAddress.line2 && <p>{shippingAddress.line2}</p>}

              <p>
                {[
                  shippingAddress.city,
                  shippingAddress.state,
                  shippingAddress.postal_code,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>

              <p>{shippingAddress.country}</p>
            </div>

            <button
              type="button"
              onClick={copyShippingAddress}
              className="mt-4 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Copy shipping address
            </button>

            {copyMessage && (
              <p className="mt-3 text-sm text-gray-600">{copyMessage}</p>
            )}
          </section>
        )}

        {!shippingAddressAvailable &&
          order.status === "awaiting_payment" && (
            <section className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-5">
              <h2 className="font-bold text-blue-900">
                Traveler Accepted Your Request
              </h2>
              <p className="mt-2 text-sm leading-6 text-blue-900">
                Complete your U-KARI service payment to confirm the
                reservation. The traveler&apos;s shipping name and address
                will be displayed here after payment is confirmed.
              </p>
            </section>
          )}

        <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-gray-900">
            Merchandise and Service Charges
          </h2>

          <div className="space-y-4">
            <div className="border-t border-gray-200 pt-4">
              <p className="mb-3 font-semibold text-gray-900">
                U-KARI service fees
              </p>

              <div className="space-y-3">
                <div className="flex justify-between gap-4">
                  <span className="text-gray-600">Platform fee</span>
                  <span className="font-medium text-gray-900">
                    {formatMoney(order.platform_fee)}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-gray-600">Weight fee</span>
                  <span className="font-medium text-gray-900">
                    {formatMoney(order.weight_fee)}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-gray-600">Traveler fee</span>
                  <span className="font-medium text-gray-900">
                    {formatMoney(order.traveler_fee)}
                  </span>
                </div>
              </div>

              <div className="mt-4 border-t border-gray-200 pt-4">
                <div className="flex justify-between gap-4">
                  <span className="font-bold text-gray-900">
                    Total U-KARI service charges
                  </span>
                  <span className="text-lg font-bold text-gray-900">
                    {formatMoney(order.total_charged)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-gray-500">
                  Merchandise is purchased separately by you from the retailer.
                  U-KARI collects only the service fees shown above.
                </p>
              </div>
            </div>
          </div>
        </section>

        {order.status === "awaiting_payment" && (
          <section className="mb-6 rounded-xl border border-blue-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-lg font-bold text-gray-900">
              Complete Your U-KARI Payment
            </h2>

            <p className="mb-4 text-sm leading-6 text-gray-700">
              Your traveler has accepted your request. Pay the U-KARI service
              charges below to confirm the reservation. The merchandise price
              is paid separately by you directly to the retailer.
            </p>

            <div className="mb-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <h3 className="mb-2 font-semibold text-gray-900">
                Merchandise loss and delivery policy
              </h3>

              <p className="text-sm leading-6 text-gray-700">
                U-KARI does not automatically insure or reimburse the
                merchandise purchase price if merchandise is lost, stolen,
                damaged, or undelivered during international delivery. If an
                investigation establishes that a traveler engaged in
                misconduct or negligence after receiving the package, U-KARI
                may pursue recovery where supported by evidence and permitted
                by applicable agreements and law. A refund of U-KARI service
                fees may be available where applicable.
              </p>
            </div>

            {!clientSecret && (
              <>
                <label className="mb-5 flex cursor-pointer items-start gap-3 text-sm leading-6 text-gray-800">
                  <input
                    type="checkbox"
                    checked={riskAcknowledged}
                    onChange={(event) =>
                      setRiskAcknowledged(event.target.checked)
                    }
                    className="mt-1 h-4 w-4 shrink-0"
                  />
                  <span>
                    I have read and understand the merchandise loss and
                    delivery policy above. I understand that U-KARI does not
                    automatically reimburse the merchandise purchase price.
                  </span>
                </label>

                {checkoutError && (
                  <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {checkoutError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={
                    !riskAcknowledged ||
                    creatingIntent ||
                    stripeConfigLoading ||
                    !stripePromise
                  }
                  className="w-full rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creatingIntent
                    ? "Preparing secure checkout..."
                    : stripeConfigLoading
                      ? "Loading secure payment..."
                      : "Continue to secure payment"}
                </button>

                {!stripeConfigLoading && !stripePromise && !checkoutError && (
                  <p className="mt-3 text-sm text-gray-500">
                    Preparing secure payment...
                  </p>
                )}
              </>
            )}

            {clientSecret && stripePromise && (
              <Elements
                stripe={stripePromise}
                options={{ clientSecret }}
              >
                <StripeCheckoutForm
                  orderId={String(orderId)}
                  token={token}
                  onPaid={handlePaymentConfirmed}
                />
              </Elements>
            )}

            {paymentMessage && (
              <p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                {paymentMessage}
              </p>
            )}

            {checkoutError && clientSecret && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {checkoutError}
              </p>
            )}
          </section>
        )}

        {paymentMessage && order.status !== "awaiting_payment" && (
          <p className="mb-6 rounded-lg bg-green-50 p-4 text-sm text-green-800">
            {paymentMessage}
          </p>
        )}

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="mb-2 font-bold text-blue-900">
            How your purchase works
          </h2>
          <p className="text-sm leading-6 text-blue-900">
            After a traveler accepts your request, you shop directly with the
            selected U.S. retailer and pay the retailer for your merchandise.
            U-KARI does not purchase the merchandise on your behalf. U-KARI
            service charges are handled separately through the payment process.
          </p>
        </div>
      </div>
    </main>
  );
}