import { useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";

const PLAN_FEATURES = [
  { label: "All study tools", premium: true, max: true },
  { label: "Unlimited uploads, all file types", premium: true, max: true },
  { label: "Tutor Me sessions", premium: true, max: true },
  { label: "Classic explainer videos", premium: "Standard", max: "More" },
  { label: "Animated explainer videos", premium: false, max: true },
  { label: "Practice & question banks", premium: false, max: true },
  { label: "Screen sharing & camera modes", premium: false, max: true },
  { label: "Better sounding voices", premium: false, max: true },
];

function PlanCell({ value }) {
  if (value === true) {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#DFF8C8] text-[11px] font-bold text-[#141414]">
        ✓
      </span>
    );
  }
  if (value === false) {
    return <span className="text-[13px] text-ink-subtle">—</span>;
  }
  return <span className="text-[12.5px] font-semibold text-ink">{value}</span>;
}

export function PlanComparison({
  currentTier = "free",
  compact = false,
  onSelectPlan,
}) {
  const [billing, setBilling] = useState("yearly");
  const [showCoupon, setShowCoupon] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [couponStatus, setCouponStatus] = useState("");
  const [selectedNotice, setSelectedNotice] = useState("");

  const premiumPrice = billing === "yearly" ? "$8" : "$19";
  const maxPrice = billing === "yearly" ? "$18.75" : "$50";
  const billingLabel = billing === "yearly" ? "Billed yearly" : "Billed monthly";

  function handleContinue(planName) {
    const label = `${planName} (${billing === "yearly" ? "Yearly" : "Monthly"})`;
    setSelectedNotice(`Selected ${label}. Plan switching is synced with your Study Loop account.`);
    onSelectPlan?.(planName.toLowerCase(), billing);
  }

  function handleApplyCoupon(e) {
    e.preventDefault();
    const cleaned = coupon.trim().toUpperCase();
    if (!cleaned) {
      setCouponStatus("Enter a coupon or referral code.");
      return;
    }
    setCouponStatus(`Code "${cleaned}" noted for checkout.`);
  }

  return (
    <div className={`grid min-w-0 gap-6 ${compact ? "lg:grid-cols-[260px_minmax(0,1fr)]" : "lg:grid-cols-[300px_minmax(0,1fr)]"}`}>
      {/* Left Promo & Testimonial Column */}
      <div className="flex min-w-0 flex-col justify-between rounded-[20px] border border-hairline bg-[#FAF8F4] p-4 text-[#141414] sm:p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <NenoLogo size={42} mood="happy" />
            <div>
              <span className="inline-block rounded-full bg-[#FCF08E] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#141414]">
                Study Loop Plans
              </span>
              <p className="mt-1 mb-0 text-[12px] text-[#5c5a55]">
                Current plan:{" "}
                <strong className="font-semibold text-[#141414]">
                  {currentTier === "plus" ? "Premium" : "Free"}
                </strong>
              </p>
            </div>
          </div>

          <h3 className="mt-4 mb-1.5 font-serif text-[22px] leading-tight font-semibold text-[#141414]">
            Choose your Study Loop plan
          </h3>
          <p className="m-0 text-[13px] leading-relaxed text-[#5c5a55]">
            Unlock unlimited 1:1 Tutor Me sessions, animated explainer videos, and smarter study plans.
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-black/8 bg-white p-4 shadow-xs">
          <p className="m-0 text-[12.5px] leading-relaxed text-[#141414]">
            “Study Loop keeps my lecture notes, flashcards, and daily plan in one place so I never fall behind before exams.”
          </p>
          <p className="mt-2.5 mb-0 text-[11.5px] font-semibold text-[#5c5a55]">
            Ayesha Khan — Computer Science
          </p>
        </div>
      </div>

      {/* Right Pricing & Feature Comparison */}
      <div className="flex min-w-0 flex-col">
        {/* Billing Toggle */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-full border border-hairline bg-paper p-1">
            <button
              type="button"
              onClick={() => setBilling("yearly")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                billing === "yearly"
                  ? "bg-[#141414] text-white"
                  : "bg-transparent text-ink-muted hover:text-ink"
              }`}
            >
              <span>Yearly</span>
              <span className="rounded-full bg-[#EFD9FB] px-2 py-0.5 text-[10px] font-bold text-[#141414]">
                Save up to 50%
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                billing === "monthly"
                  ? "bg-[#141414] text-white"
                  : "bg-transparent text-ink-muted hover:text-ink"
              }`}
            >
              Monthly
            </button>
          </div>
          <span className="text-[11.5px] text-ink-muted">
            Secure checkout · Cancel anytime
          </span>
        </div>

        {/* Comparison Table */}
        <div className="min-w-0 overflow-hidden rounded-[20px] border border-hairline bg-card">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline">
                  <th className="px-3 py-3.5 text-[12px] font-semibold text-ink-muted sm:px-4 sm:py-4 sm:text-[12.5px]">
                    Features
                  </th>
                  <th className="px-2 py-3.5 text-center sm:px-4 sm:py-4">
                    <div className="text-[13px] font-semibold text-ink sm:text-[14px]">Premium</div>
                    <div className="mt-0.5 font-serif text-[17px] font-semibold text-ink sm:text-[20px]">
                      {premiumPrice}
                      <span className="font-sans text-[10.5px] font-normal text-ink-muted sm:text-[11.5px]">/mo</span>
                    </div>
                    <div className="text-[10px] font-normal text-ink-subtle sm:text-[10.5px]">{billingLabel}</div>
                  </th>
                  <th className="bg-[#EFD9FB]/55 px-2 py-3.5 text-center text-[#141414] sm:px-4 sm:py-4">
                    <div className="inline-flex items-center gap-1 text-[13px] font-semibold sm:text-[14px]">
                      <span>Max</span>
                      <span className="rounded-full bg-[#141414] px-1.5 py-0.5 text-[9px] font-bold text-white sm:px-2 sm:text-[9.5px]">
                        BEST
                      </span>
                    </div>
                    <div className="mt-0.5 font-serif text-[17px] font-semibold sm:text-[20px]">
                      {maxPrice}
                      <span className="font-sans text-[10.5px] font-normal text-[#4b4843] sm:text-[11.5px]">/mo</span>
                    </div>
                    <div className="text-[10px] font-normal text-[#4b4843] sm:text-[10.5px]">{billingLabel}</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {PLAN_FEATURES.map((row) => (
                  <tr key={row.label} className="border-b border-hairline last:border-b-0">
                    <td className="px-3 py-2.5 text-[12px] text-ink-muted sm:px-4 sm:text-[13px]">{row.label}</td>
                    <td className="px-2 py-2.5 text-center sm:px-4">
                      <PlanCell value={row.premium} />
                    </td>
                    <td className="bg-[#EFD9FB]/35 px-2 py-2.5 text-center text-[#141414] sm:px-4">
                      <PlanCell value={row.max} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Plan CTAs */}
          <div className="grid gap-2.5 border-t border-hairline bg-paper/70 p-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleContinue("Premium")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#141414] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              Continue with Premium {billing === "yearly" ? "Yearly" : "Monthly"}
            </button>
            <button
              type="button"
              onClick={() => handleContinue("Max")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-hairline bg-white px-4 text-[13px] font-semibold text-[#141414] transition-colors hover:bg-[#EFD9FB]/40"
            >
              Continue with Max {billing === "yearly" ? "Yearly" : "Monthly"}
            </button>
          </div>
        </div>

        {/* Coupon & Status */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowCoupon((v) => !v)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-medium text-ink-muted underline hover:text-ink"
          >
            Have a coupon or referral code?
          </button>
          {selectedNotice ? (
            <span className="text-[12px] font-medium text-teal">{selectedNotice}</span>
          ) : null}
        </div>

        {showCoupon ? (
          <form onSubmit={handleApplyCoupon} className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              placeholder="Enter coupon or referral code"
              className="h-9 flex-1 rounded-full border border-hairline bg-paper px-3.5 text-[12.5px] text-ink outline-none focus:border-ink"
            />
            <button
              type="submit"
              className="h-9 cursor-pointer rounded-full bg-[#141414] px-4 text-[12px] font-semibold text-white hover:opacity-90"
            >
              Apply
            </button>
            {couponStatus ? (
              <span className="w-full text-[11.5px] text-ink-muted">{couponStatus}</span>
            ) : null}
          </form>
        ) : null}
      </div>
    </div>
  );
}
