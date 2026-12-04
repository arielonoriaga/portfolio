export interface LocalLeakInput {
  readonly loadSeconds: number;
  readonly avgJobValueUsd: number;
  readonly monthlyCallsAndVisits: number;
}

export interface LocalLeakEstimate {
  readonly extraBounceRate: number;
  readonly missedLeadsPerMonth: number;
  readonly monthlyRevenueLeakedUsd: number;
  readonly annualRevenueLeakedUsd: number;
  readonly paybackDaysOnFlatBuild: number;
}

// Conservative model grounded in CWV bounce/conversion impact (~10-15% lift per 1s saved)
// and local SMB call-abandonment benchmarks (base 2.5% visitor-to-booking baseline).
export function estimateLocalRevenueLeak(input: LocalLeakInput): LocalLeakEstimate {
  const load = Math.max(0.5, Math.min(15, Number.isFinite(input.loadSeconds) ? input.loadSeconds : 4.5));
  const avgJob = Math.max(50, Number.isFinite(input.avgJobValueUsd) ? input.avgJobValueUsd : 600);
  const volume = Math.max(20, Number.isFinite(input.monthlyCallsAndVisits) ? input.monthlyCallsAndVisits : 400);

  const excessSeconds = Math.max(0, load - 0.8);
  const extraBounceRate = Math.min(0.45, excessSeconds * 0.085);
  const baseLeadRate = 0.035;
  const missedLeadsPerMonth = Math.max(1, Math.round(volume * baseLeadRate * extraBounceRate * 1.6));
  const monthlyRevenueLeakedUsd = Math.round(missedLeadsPerMonth * avgJob * 0.35);
  const annualRevenueLeakedUsd = monthlyRevenueLeakedUsd * 12;
  const paybackDaysOnFlatBuild =
    monthlyRevenueLeakedUsd > 0 ? Math.max(1, Math.round((1500 / monthlyRevenueLeakedUsd) * 30)) : 30;

  return {
    extraBounceRate: Number((extraBounceRate * 100).toFixed(1)),
    missedLeadsPerMonth,
    monthlyRevenueLeakedUsd,
    annualRevenueLeakedUsd,
    paybackDaysOnFlatBuild,
  };
}

export const localWebOffers = {
  frontEnd: [
    {
      tag: 'Option A · Full Ownership',
      title: '5-Day Sub-Second Astro Upgrade',
      price: '$1,500',
      sub: 'flat · + $49/mo optional edge hosting & care',
      featured: true,
      points: [
        '5-page hand-coded Astro rebuild targeting 95–100 Mobile PageSpeed (<1s)',
        'Above-the-fold instant booking or vertical quote/ballpark widget',
        'LocalBusiness + FAQ JSON-LD schema for Google Local Pack & AI answers',
        'Live staging preview on your own phone BEFORE you pay · 100% client-owned code',
      ],
    },
    {
      tag: 'Option B · $0 Down WaaS',
      title: 'Monthly Website-as-a-Service',
      price: '$199/mo',
      sub: '$0 down · 12-month minimum (buyout anytime for $1,500 balance)',
      featured: false,
      points: [
        'Same 5-page hand-coded sub-second Astro architecture & instant booking',
        'Managed edge hosting, SSL, uptime monitoring, and 1 minor edit per month',
        'You own your domain, copy, and photos from Day 1',
        'Zero surprise year-2 rate hikes or bloated WordPress plugin bills',
      ],
    },
  ],
  mrrTiers: [
    {
      tag: 'MRR Tier 1 · Month-to-Month',
      title: 'Care & Reputation',
      price: '$299/mo',
      sub: 'No annual lock-in · replaces $399/mo Podium Core',
      featured: false,
      points: [
        'Edge hosting + unlimited minor text/photo/offer edits',
        'Google Business Profile (GBP) optimization & fresh review velocity workflow',
        'Automated post-job SMS/email review requests + owner-approved review replies',
      ],
    },
    {
      tag: 'Most Popular · Month-to-Month',
      title: 'AI Lead Rescue',
      price: '$499/mo',
      sub: 'No annual lock-in · undercuts $599–$699/mo Podium/Broadly Pro',
      featured: true,
      points: [
        'Everything in Care & Reputation + full site care included',
        '60-second Missed-Call SMS Text-Back so unanswered callers do not dial a competitor',
        '24/7 AI Webchat & SMS Booking Receptionist (+ optional bilingual WhatsApp)',
      ],
    },
    {
      tag: 'MRR Tier 3 · Growth Anchor',
      title: 'Local Pack & AI Search',
      price: '$899/mo',
      sub: 'Month-to-month · undercuts $1,500–$3,750/mo vertical agencies',
      featured: false,
      points: [
        'Everything in AI Lead Rescue',
        '24/7 AI Voice Receptionist capturing after-hours and overflow calls',
        '2–4 new City × Service AEO landing pages per month + booked-lead ROI scorecard',
      ],
    },
  ],
  comparison: [
    ['Mobile PageSpeed', '30–55/100 bloated WordPress/CMS', 'Does not fix your slow site', '95–100/100 hand-coded Astro (<1s)'],
    ['Code & Domain Ownership', 'Proprietary CMS — lose site on exit', 'N/A', '100% yours on the $1,500 flat build'],
    ['60s Missed-Call Text-Back', 'Rarely included', '$599–$999/mo + 12-mo lock-in', '$499/mo month-to-month (incl. site care)'],
    ['Contracts & Setup Traps', '12-month auto-renewals', '$350–$750 setup + annual contract', 'Zero lock-in on flat builds or MRR add-ons'],
  ],
  guarantees: [
    {
      title: 'Preview-First Approval',
      text: 'Test your live redesigned homepage on your own iPhone or Android before full build payment or billing starts. Includes 2 focused revision rounds.',
    },
    {
      title: '90+ Mobile Speed SLA',
      text: 'We guarantee 90+ Mobile Google PageSpeed Performance at launch — or we optimize it at our own cost before go-live.',
    },
    {
      title: '100% Ownership Guarantee',
      text: 'On the $1,500 flat build, you own your domain, copy, photos, and full Astro source repository outright. No proprietary CMS hostage traps.',
    },
  ],
  faqs: [
    {
      q: 'Why does mobile load speed matter so much for local service businesses?',
      a: 'Most local searches happen on a phone while comparing 2–3 providers. Cutting mobile load times from 4–5 seconds to under 1 second slashes bounce rates and lifts call/booking conversions while eliminating bloated WordPress maintenance.',
    },
    {
      q: 'How does the free live preview work?',
      a: 'Send your website URL and city. We build a real hosted staging homepage preview (not a static PDF mockup) using your logo, services, and reviews so you can test the speed directly on your phone before paying a dollar.',
    },
    {
      q: 'Do I have to buy a monthly AI/SEO plan after the $1,500 redesign?',
      a: 'No. You can keep just $49/mo edge hosting (or self-host your own Astro repo for $0) and only add Care & Reputation ($299/mo) or AI Lead Rescue ($499/mo) whenever you want missed-call text-back and review automation.',
    },
    {
      q: 'What is excluded from the $1,500 5-day sprint?',
      a: 'Custom web applications, from-scratch brand identity systems, and paid ad media spend are quoted separately so core 5-day launches always ship on time.',
    },
  ],
};
