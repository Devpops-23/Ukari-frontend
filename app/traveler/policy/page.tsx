"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type TravelerPolicyResponse = {
  version?: string;
  text?: string;
  required_for?: string[];
};

type AcknowledgementResponse = {
  status?: string;
  policy_version?: string;
  detail?: string;
};

export default function TravelerPolicyPage() {
  const router = useRouter();
  const [policy, setPolicy] = useState<TravelerPolicyResponse | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:8000";

  useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    let active = true;

    async function loadPolicy() {
      try {
        const res = await fetch(`${apiBase}/auth/traveler-policy`, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const data: TravelerPolicyResponse = await res.json();

        if (!res.ok || !data.version || !data.text) {
          throw new Error("Unable to load the current Traveler Policy. Please try again.");
        }

        if (active) setPolicy(data);
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load the current Traveler Policy."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPolicy();

    return () => {
      active = false;
    };
  }, [apiBase, router]);

  async function handleAcknowledge() {
    if (!acknowledged || !policy?.version) {
      setError("Please read the policy and check the acknowledgement box before continuing.");
      return;
    }

    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`${apiBase}/auth/acknowledge-traveler-policy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ traveler_policy_acknowledged: true }),
      });

      const data: AcknowledgementResponse = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || "Unable to record your policy acceptance. Please try again.");
      }

      setSuccess(true);
      router.push("/dashboard/trips");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to record your policy acceptance."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <Link href="/dashboard" className="text-sm font-semibold text-emerald-700 hover:underline">
            Back to Dashboard
          </Link>
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
          <h1 className="text-2xl font-extrabold text-gray-900">
            U-KARI Traveler Policy & Safety
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Review the current policy. Acceptance is required to create trips and accept new packages.
          </p>

          {loading ? (
            <p className="mt-6 text-sm text-gray-600">Loading current Traveler Policy...</p>
          ) : policy ? (
            <>
              <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Policy version: {policy.version}
              </p>
              <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-5">
                <p className="whitespace-pre-line text-sm leading-7 text-gray-800">
                  {policy.text}
                </p>
              </div>

              <label className="mt-6 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-emerald-600"
                />
                <span className="text-sm leading-6 text-gray-800">
                  I have read and acknowledge the current U-KARI Traveler Policy, including the personal-safety recommendations and limitation-of-liability terms.
                </span>
              </label>

              <button
                type="button"
                onClick={handleAcknowledge}
                disabled={!acknowledged || submitting || success}
                className="mt-6 w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Recording acceptance..." : "I Agree and Continue"}
              </button>
            </>
          ) : null}

          {error && (
            <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <p className="mt-5 text-sm font-semibold text-emerald-700">
              Your policy acceptance was recorded.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
