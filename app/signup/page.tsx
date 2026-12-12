
"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type SignupValidationDetail = {
  msg?: string;
  loc?: (string | number)[];
};

type SignupErrorResponse = {
  detail?: string | SignupValidationDetail[];
};

type BuyerPolicyResponse = {
  version?: string;
  text?: string;
};

type TravelerPolicyResponse = {
  version?: string;
  text?: string;
};

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole =
    searchParams.get("role") === "buyer" ? "buyer" : "traveler";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"traveler" | "buyer">(initialRole);
  const [buyerPolicyAcknowledged, setBuyerPolicyAcknowledged] =
    useState(false);
  const [travelerPolicyAcknowledged, setTravelerPolicyAcknowledged] =
    useState(false);
  const [travelerPolicyOpen, setTravelerPolicyOpen] = useState(false);
  const [travelerPolicyLoading, setTravelerPolicyLoading] = useState(false);
  const [travelerPolicyText, setTravelerPolicyText] = useState("");
  const [travelerPolicyVersion, setTravelerPolicyVersion] = useState("");

  const [buyerPolicyOpen, setBuyerPolicyOpen] = useState(false);
  const [buyerPolicyLoading, setBuyerPolicyLoading] = useState(false);
  const [buyerPolicyText, setBuyerPolicyText] = useState("");
  const [buyerPolicyVersion, setBuyerPolicyVersion] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:8000";

  const handleReadBuyerPolicy = async () => {
    setBuyerPolicyOpen(true);

    if (buyerPolicyText) {
      return;
    }

    setBuyerPolicyLoading(true);
    setError(null);

    try {
      const res = await fetch(`${apiBase}/auth/buyer-policy`, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        cache: "no-store",
      });

      const data: BuyerPolicyResponse = await res.json();

      if (!res.ok) {
        throw new Error("Unable to load the Buyer Policy. Please try again.");
      }

      if (!data.text || !data.version) {
        throw new Error("The Buyer Policy response was incomplete.");
      }

      setBuyerPolicyText(data.text);
      setBuyerPolicyVersion(data.version);
    } catch (err: unknown) {
      setBuyerPolicyText("");
      setBuyerPolicyVersion("");

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the Buyer Policy."
      );
    } finally {
      setBuyerPolicyLoading(false);
    }
  };

  const handleReadTravelerPolicy = async () => {
    setTravelerPolicyOpen(true);

    if (travelerPolicyText) {
      return;
    }

    setTravelerPolicyLoading(true);
    setError(null);

    try {
      const res = await fetch(`${apiBase}/auth/traveler-policy`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data: TravelerPolicyResponse = await res.json();

      if (!res.ok) {
        throw new Error("Unable to load the Traveler Policy. Please try again.");
      }

      if (!data.text || !data.version) {
        throw new Error("The Traveler Policy response was incomplete.");
      }

      setTravelerPolicyText(data.text);
      setTravelerPolicyVersion(data.version);
    } catch (err: unknown) {
      setTravelerPolicyText("");
      setTravelerPolicyVersion("");
      setTravelerPolicyAcknowledged(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the Traveler Policy."
      );
    } finally {
      setTravelerPolicyLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (role === "traveler" && (!travelerPolicyText || !travelerPolicyAcknowledged)) {
      setError("Please read and acknowledge the current U-KARI Traveler Policy before creating a traveler account.");
      return;
    }

    if (role === "buyer" && (!buyerPolicyText || !buyerPolicyVersion || !buyerPolicyAcknowledged)) {
      setError(
        "Please read and acknowledge the current U-KARI Buyer Policy before creating a buyer account."
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${apiBase}/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          role,
          merchandise_risk_acknowledged:
            role === "buyer" && Boolean(buyerPolicyText && buyerPolicyVersion && buyerPolicyAcknowledged),
          traveler_policy_acknowledged:
            role === "traveler" && travelerPolicyAcknowledged,
        }),
      });

      const data: SignupErrorResponse = await res.json();

      if (!res.ok) {
        if (Array.isArray(data.detail)) {
          const messages = data.detail
            .map((d) => d.msg || `${d.loc?.join(".")}: invalid`)
            .join(", ");

          throw new Error(messages || "Invalid signup parameters");
        }

        throw new Error(data.detail || "Signup failed. Please try again.");
      }

      // Auto-login to obtain access token.
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (loginRes.ok) {
        const loginData = await loginRes.json();

        localStorage.setItem("token", loginData.access_token);
        localStorage.setItem("access_token", loginData.access_token);
        localStorage.setItem("user", JSON.stringify(loginData));

        if (role === "traveler") {
          window.location.href = "/traveler/onboarding";
        } else {
          window.location.href = "/dashboard";
        }
      } else {
        router.push("/login?signup=success");
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred during signup."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col justify-center items-center bg-gray-50 px-4 sm:px-6 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-2xl font-black text-emerald-600"
          >
            <span className="bg-emerald-600 text-white w-9 h-9 rounded-xl flex items-center justify-center text-lg font-bold shadow-md shadow-emerald-500/20">
              U
            </span>
            <span>U-KARI</span>
          </Link>

          <h1 className="text-2xl font-extrabold text-gray-900 mt-4">
            Create your account
          </h1>

          <p className="text-sm text-gray-600 mt-1">
            Join the peer-to-peer delivery network
          </p>
        </div>

        {/* Signup Card */}
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          {/* Role Selector */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Select Your Role
            </label>

            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setRole("traveler");
                  setBuyerPolicyAcknowledged(false);
                  setTravelerPolicyAcknowledged(false);
                  setError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition ${
                  role === "traveler"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Traveler
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole("buyer");
                  setBuyerPolicyAcknowledged(false);
                  setTravelerPolicyAcknowledged(false);
                  setError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition ${
                  role === "buyer"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Buyer
              </button>
            </div>

            <p className="text-xs text-gray-500 mt-2 text-center">
              {role === "traveler"
                ? "Deliver items during your flights and earn cash payouts."
                : "Shop supported U.S. retailers and have your purchases delivered by a traveler."}
            </p>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Full Name
              </label>

              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
                placeholder="Jane Doe"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Email Address
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
                placeholder="jane@example.com"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Password
              </label>

              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-sm"
                placeholder="At least 6 characters"
              />
            </div>

            {/* Traveler Policy Acknowledgement */}
            {role === "traveler" && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">Traveler Policy & Safety</p>
                  <p className="text-xs text-gray-600 mt-1">
                    Review the current traveler responsibilities, personal safety guidance, and limitation-of-liability terms before creating your account.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleReadTravelerPolicy}
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-900 underline"
                >
                  {travelerPolicyOpen ? "Refresh / Read Traveler Policy" : "Read Traveler Policy"}
                </button>

                {travelerPolicyOpen && (
                  <div className="bg-white border border-gray-200 rounded-lg p-3 max-h-80 overflow-y-auto">
                    {travelerPolicyLoading ? (
                      <p className="text-sm text-gray-600">Loading current Traveler Policy...</p>
                    ) : travelerPolicyText ? (
                      <>
                        <p className="text-xs font-semibold text-gray-500 mb-2">
                          Policy version: {travelerPolicyVersion}
                        </p>
                        <p className="text-sm leading-6 text-gray-800 whitespace-pre-line">
                          {travelerPolicyText}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-red-600">
                        The policy could not be loaded. Please try again.
                      </p>
                    )}
                  </div>
                )}

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={travelerPolicyAcknowledged}
                    onChange={(e) => setTravelerPolicyAcknowledged(e.target.checked)}
                    required
                    disabled={!travelerPolicyText || travelerPolicyLoading}
                    className="mt-1 h-4 w-4 accent-emerald-600 shrink-0"
                  />
                  <span className="text-sm text-gray-800 leading-5">
                    I have read and acknowledge the current U-KARI Traveler Policy, including its personal-safety recommendations and limitation-of-liability terms.
                  </span>
                </label>
              </div>
            )}

            {/* Buyer Policy Acknowledgement */}
            {role === "buyer" && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    Buyer Policy
                  </p>

                  <p className="text-xs text-gray-600 mt-1">
                    Please review the current policy before creating your
                    buyer account.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleReadBuyerPolicy}
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-900 underline"
                >
                  {buyerPolicyOpen
                    ? "Refresh / Read Buyer Policy"
                    : "Read Buyer Policy"}
                </button>

                {buyerPolicyOpen && (
                  <div className="bg-white border border-gray-200 rounded-lg p-3">
                    {buyerPolicyLoading ? (
                      <p className="text-sm text-gray-600">
                        Loading current Buyer Policy...
                      </p>
                    ) : buyerPolicyText ? (
                      <>
                        <p className="text-xs font-semibold text-gray-500 mb-2">
                          Policy version: {buyerPolicyVersion}
                        </p>

                        <p className="text-sm leading-6 text-gray-800">
                          {buyerPolicyText}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-red-600">
                        The policy could not be loaded. Please try again.
                      </p>
                    )}
                  </div>
                )}

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={buyerPolicyAcknowledged}
                    onChange={(e) =>
                      setBuyerPolicyAcknowledged(e.target.checked)
                    }
                    required
                    disabled={!buyerPolicyText || !buyerPolicyVersion || buyerPolicyLoading}
                    className="mt-1 h-4 w-4 accent-emerald-600 shrink-0"
                  />

                  <span className="text-sm text-gray-800 leading-5">
                    I have read and acknowledge the current U-KARI Buyer
                    Policy.
                  </span>
                </label>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs text-center font-medium">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md shadow-emerald-600/20 transition active:scale-98 disabled:opacity-50 text-sm"
            >
              {loading
                ? "Creating your account..."
                : `Sign Up as ${role === "traveler" ? "Traveler" : "Buyer"}`}
            </button>
          </form>

          {/* Sign In */}
          <p className="text-center text-xs text-gray-600 mt-6">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-emerald-600 font-semibold hover:underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500 text-sm">
          Loading signup...
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}

