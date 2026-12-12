"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const savedToken =
      localStorage.getItem("token") ||
      localStorage.getItem("access_token");

    const timer = window.setTimeout(() => {
      setToken(savedToken);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    setToken(null);
    router.refresh();
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#F5F7F5] font-sans text-[#102C46]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/90 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-2xl font-black text-white shadow-lg shadow-emerald-600/20">
              U
            </span>
            <span>
              <span className="block text-2xl font-black tracking-tight text-[#102C46]">
                U-KARI
              </span>
              <span className="block text-[9px] font-bold uppercase tracking-[0.25em] text-emerald-700">
                Find a Traveler. Shop U.S. Retailers.
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-emerald-600">How It Works</a>
            <a href="#for-buyers" className="transition hover:text-emerald-600">For Buyers</a>
            <a href="#for-travelers" className="transition hover:text-emerald-600">For Travelers</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {token ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-xl bg-[#102C46] px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-emerald-700"
                >
                  Dashboard <span aria-hidden="true">→</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-3 py-2.5 text-sm font-bold text-[#102C46] transition hover:text-emerald-700"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[#102C46]">
        <div className="absolute -right-40 -top-40 -z-10 h-[600px] w-[600px] rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-48 -left-40 -z-10 h-[500px] w-[500px] rounded-full bg-amber-400/10 blur-3xl" />
        <div className="absolute right-[12%] top-20 -z-10 h-64 w-64 rounded-full border border-white/10" />
        <div className="absolute right-[15%] top-28 -z-10 h-52 w-52 rounded-full border border-white/10" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
          <div className="text-center lg:text-left">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-emerald-200 sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              A marketplace connecting buyers and travelers.
            </div>

            <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl xl:text-7xl">
              Find a Traveler.
              <span className="mt-2 block bg-gradient-to-r from-emerald-300 via-emerald-200 to-amber-300 bg-clip-text text-transparent">
                Shop U.S. Retailers.
              </span>
            </h1>

            <p className="mx-auto mt-7 max-w-xl text-base leading-8 text-slate-300 sm:text-lg lg:mx-0">
              Find a traveler going to your destination. Check product weight, dimensions, TSA checked-bag restrictions, and U-KARI rules. After the traveler accepts the package, buy directly from a supported U.S. retailer and ship it to them.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link
                href="/signup?role=buyer"
                className="rounded-2xl bg-emerald-500 px-7 py-4 text-center text-base font-extrabold text-white shadow-xl shadow-emerald-950/30 transition hover:-translate-y-1 hover:bg-emerald-400"
              >
                I&apos;m Shopping <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/signup?role=traveler"
                className="rounded-2xl border border-white/30 bg-white/10 px-7 py-4 text-center text-base font-extrabold text-white backdrop-blur transition hover:-translate-y-1 hover:bg-white/20"
              >
                I&apos;m Traveling <span aria-hidden="true">✈</span>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 text-xs font-semibold text-slate-300 lg:justify-start">
              <span className="flex items-center gap-2"><span className="text-emerald-300">✓</span> Traveler accepts before you buy</span>
              <span className="flex items-center gap-2"><span className="text-emerald-300">✓</span> Check weight, size, and restrictions</span>
              <span className="flex items-center gap-2"><span className="text-emerald-300">✓</span> Connect across borders</span>
            </div>
          </div>

          {/* Decorative travel illustration */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-5 rounded-[3rem] bg-gradient-to-br from-emerald-400/20 to-amber-300/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-white/[0.08] p-5 shadow-2xl backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">One world. More possibilities.</span>
                <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-[#102C46]">U-KARI</span>
              </div>

              <div className="relative my-8 flex h-56 items-center justify-center">
                <div className="absolute h-52 w-52 rounded-full border border-dashed border-emerald-200/40" />
                <div className="absolute h-40 w-40 rounded-full border border-white/10" />
                <div className="absolute h-28 w-28 rounded-full bg-emerald-400/15 blur-xl" />
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-emerald-200/40 bg-gradient-to-br from-emerald-400 to-emerald-700 text-5xl shadow-2xl shadow-emerald-950/50">
                  🌍
                </div>
                <div className="absolute left-3 top-8 rounded-2xl border border-white/15 bg-[#183B55] p-3 shadow-xl">
                  <span className="block text-xl">🛍️</span>
                  <span className="mt-1 block text-[10px] font-bold text-white">Retailer purchase</span>
                </div>
                <div className="absolute bottom-5 right-0 rounded-2xl border border-white/15 bg-[#183B55] p-3 shadow-xl">
                  <span className="block text-xl">✈️</span>
                  <span className="mt-1 block text-[10px] font-bold text-white">Travel worldwide</span>
                </div>
                <div className="absolute right-4 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-lg text-[#102C46] shadow-lg">✦</div>
                <div className="absolute bottom-7 left-5 flex h-8 w-8 items-center justify-center rounded-full bg-coral-400 text-sm text-white shadow-lg">✦</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/10 p-4">
                  <span className="text-2xl">🛒</span>
                  <p className="mt-2 text-sm font-extrabold text-white">Buy from U.S. retailers</p>
                  <p className="mt-1 text-xs text-slate-300">Purchase directly from retailers</p>
                </div>
                <div className="rounded-2xl bg-emerald-400/20 p-4">
                  <span className="text-2xl">🧳</span>
                  <p className="mt-2 text-sm font-extrabold text-white">Carry & earn</p>
                  <p className="mt-1 text-xs text-slate-300">Make your trip count</p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden rounded-2xl bg-amber-400 px-5 py-3 text-sm font-black text-[#102C46] shadow-xl sm:block">
              Your journey. More opportunity.
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace introduction */}
      <section className="relative z-10 -mt-1 bg-white py-8">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 text-center sm:grid-cols-3 sm:px-6">
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl">🛍️</span>
            <div className="text-left">
              <p className="text-sm font-extrabold text-[#102C46]">U.S. retailers</p>
              <p className="text-xs text-slate-500">Buy directly from U.S. retailers</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl">✈️</span>
            <div className="text-left">
              <p className="text-sm font-extrabold text-[#102C46]">Travelers</p>
              <p className="text-xs text-slate-500">Carry accepted packages</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-xl">🌎</span>
            <div className="text-left">
              <p className="text-sm font-extrabold text-[#102C46]">Worldwide destinations</p>
              <p className="text-xs text-slate-500">Connect across borders</p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-24 bg-[#F5F7F5] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <span className="text-xs font-black uppercase tracking-[0.25em] text-emerald-700">
              Simple. Connected. Global.
            </span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#102C46] sm:text-4xl lg:text-5xl">
              How U-KARI Works
            </h2>
            <p className="mt-4 leading-7 text-slate-600">
              A marketplace connecting people who want U.S. products with travelers heading to their destinations.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <article className="group rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-2xl font-black text-emerald-800 transition group-hover:bg-emerald-600 group-hover:text-white">01</div>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-emerald-700">Start with your product</p>
              <h3 className="mt-2 text-xl font-extrabold text-[#102C46]">Choose an Approved Retailer &amp; Find Your Product</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Visit one of U-KARI&apos;s five approved U.S. retailers. Find the product you want, copy its product URL, and submit the link to U-KARI for review.
              </p>
            </article>

            <article className="group rounded-3xl border border-amber-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-2xl font-black text-amber-800 transition group-hover:bg-amber-400 group-hover:text-[#102C46]">02</div>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-amber-700">Review before acceptance</p>
              <h3 className="mt-2 text-xl font-extrabold text-[#102C46]">Submit Your Product for Review</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                U-KARI reviews the product&apos;s eligibility, including applicable weight, dimensions, and restricted-item requirements. Products requiring further assessment may need manual review.
              </p>
            </article>

            <article className="group rounded-3xl border border-sky-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-2xl font-black text-sky-800 transition group-hover:bg-sky-600 group-hover:text-white">03</div>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-sky-700">Find your delivery partner</p>
              <h3 className="mt-2 text-xl font-extrabold text-[#102C46]">Find a Traveler &amp; Get Acceptance</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Find a traveler heading to your destination. The traveler reviews your package request and decides whether to accept it based on available luggage capacity and applicable rules.
              </p>
            </article>

            <article className="group rounded-3xl border border-violet-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-2xl font-black text-violet-800 transition group-hover:bg-violet-600 group-hover:text-white">04</div>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-violet-700">After acceptance</p>
              <h3 className="mt-2 text-xl font-extrabold text-[#102C46]">Purchase &amp; Ship to Your Traveler</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Once the traveler accepts, purchase the merchandise directly from the approved retailer and arrange for the retailer to ship it to your traveler.
              </p>
            </article>

            <article className="group rounded-3xl border border-rose-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-2xl font-black text-rose-800 transition group-hover:bg-rose-500 group-hover:text-white">05</div>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-rose-700">Complete the journey</p>
              <h3 className="mt-2 text-xl font-extrabold text-[#102C46]">Traveler Delivers &amp; Earns</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                The traveler receives the package, carries it on the trip, and delivers it to the recipient. The traveler earns the delivery fee after delivery is confirmed.
              </p>
            </article>
          </div>
        </div>
      </section>
      {/* Buyer and traveler panels */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-7 lg:grid-cols-2">
            <article id="for-buyers" className="scroll-mt-24 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 p-8 text-white shadow-xl sm:p-10">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border-[30px] border-white/10" />
              <div className="relative">
                <span className="inline-flex rounded-full bg-white/15 px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-100">For Buyers</span>
                <div className="mt-7 text-5xl">🛍️</div>
                <h2 className="mt-5 text-3xl font-black sm:text-4xl">What you want, closer to home.</h2>
                <p className="mt-4 max-w-lg leading-8 text-emerald-50">
                  Find a traveler heading to your destination. Check that your product meets U-KARI eligibility rules and get the traveler&apos;s acceptance. Then purchase directly from the retailer and ship the product to the traveler.
                </p>
                <ul className="mt-7 space-y-3 text-sm font-semibold text-white/95">
                  <li>✓ Find a traveler before purchasing</li>
                  <li>✓ Check product weight, size, and restrictions</li>
                  <li>✓ Get traveler acceptance before buying</li>
                </ul>
                <Link href="/signup?role=buyer" className="mt-9 inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-extrabold text-emerald-800 shadow-lg transition hover:-translate-y-1 hover:bg-emerald-50">
                  Find a Traveler <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article id="for-travelers" className="scroll-mt-24 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#17334D] via-[#17334D] to-[#304C68] p-8 text-white shadow-xl sm:p-10">
              <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-amber-400/15 blur-2xl" />
              <div className="relative">
                <span className="inline-flex rounded-full bg-amber-400/15 px-4 py-2 text-xs font-bold uppercase tracking-widest text-amber-200">For Travelers</span>
                <div className="mt-7 text-5xl">🧳</div>
                <h2 className="mt-5 text-3xl font-black sm:text-4xl">Your trip can take you further.</h2>
                <p className="mt-4 max-w-lg leading-8 text-slate-300">
                  Share your upcoming trip and available luggage capacity. Review each package&apos;s weight, dimensions, and applicable restrictions. Accept only packages that fit your capacity and meet U-KARI rules, then carry and deliver them to earn a delivery fee.
                </p>
                <ul className="mt-7 space-y-3 text-sm font-semibold text-white/95">
                  <li>✓ Create a trip and choose your capacity</li>
                  <li>✓ Review package details and confirm capacity before accepting</li>
                  <li>✓ Deliver packages and earn money</li>
                </ul>
                <Link href="/signup?role=traveler" className="mt-9 inline-flex items-center gap-3 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-[#102C46] shadow-lg transition hover:-translate-y-1 hover:bg-amber-300">
                  Become a Traveler <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="bg-[#F5F7F5] px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-[#102C46] px-6 py-14 text-center shadow-xl sm:px-12">
          <span className="text-4xl">🌎</span>
          <h2 className="mt-5 text-3xl font-black text-white sm:text-4xl">A world of possibilities starts with one trip.</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-300">
            U-KARI connects buyers with travelers. Buyers purchase directly from supported U.S. retailers after traveler acceptance, and travelers carry and deliver accepted packages.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/signup?role=buyer" className="rounded-xl bg-emerald-500 px-7 py-3.5 text-sm font-extrabold text-white transition hover:bg-emerald-400">Join as a Buyer</Link>
            <Link href="/signup?role=traveler" className="rounded-xl bg-amber-400 px-7 py-3.5 text-sm font-extrabold text-[#102C46] transition hover:bg-amber-300">Join as a Traveler</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:px-6 md:flex-row lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-lg font-black text-white">U</span>
            <span>
              <span className="block font-black text-[#102C46]">U-KARI</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-400">Find a Traveler. Shop U.S. Retailers.</span>
            </span>
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-semibold text-slate-500">
            <Link href="/login" className="transition hover:text-emerald-700">Login</Link>
            <Link href="/signup" className="transition hover:text-emerald-700">Sign Up</Link>
            <Link href="/buyer/orders" className="transition hover:text-emerald-700">Buyer Orders</Link>
            <Link href="/dashboard" className="transition hover:text-emerald-700">Traveler Dashboard</Link>
          </div>
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} U-KARI. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}