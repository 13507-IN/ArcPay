import Link from "next/link";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { MilestoneDemo } from "@/components/landing/MilestoneDemo";
import { ScrollReveal } from "@/components/landing/ScrollReveal";

const workflow = [
  {
    title: "Fund the milestone",
    body: "The client sets the scope, amount, and deadline, then funds the escrow contract on Arc Testnet.",
  },
  {
    title: "Submit the delivery",
    body: "The freelancer adds a link to the completed work. Both sides can verify the milestone and its status.",
  },
  {
    title: "Review and release",
    body: "The client reviews the delivery and releases payment. USDC goes from the escrow contract to the freelancer.",
  },
];

export default function LandingPage() {
  return (
    <div className="bg-[#09090B] font-sans text-[#F1F4F3] selection:bg-[#C8925A]/30">
      <ScrollReveal />

      <header className="relative z-10">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="ArcPay home">
            <img src="/logo.png" alt="" className="h-9 w-11 object-contain" />
            <span className="text-lg font-semibold tracking-tight">ArcPay</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-[#B8B6B1] md:flex">
            <a href="#how-it-works" className="transition hover:text-white">How it works</a>
            <a href="#for-clients" className="transition hover:text-white">For clients</a>
            <a href="#for-freelancers" className="transition hover:text-white">For freelancers</a>
            <a
              href="https://explorer.testnet.arc.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition hover:text-white"
            >
              Arc Testnet <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </nav>

          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#C8925A] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#D9A46D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8925A]"
          >
            Open dashboard <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-24 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16 lg:pb-32">
          <div className="max-w-xl">
            <h1 className="reveal text-balance text-[clamp(2.75rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.055em]">
              Freelance work,
              <br />
              paid in USDC
            </h1>
            <p className="reveal mt-7 max-w-lg text-pretty text-base leading-7 text-[#C8C4BC] sm:text-lg sm:leading-8">
              Clients fund a milestone. Freelancers submit the work. After review, payment
              is released from escrow on Arc Testnet.
            </p>
            <div className="reveal mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                href="/dashboard"
                className="inline-flex min-h-12 items-center gap-2 rounded-md bg-[#C8925A] px-5 text-sm font-semibold text-[#09090B] transition hover:bg-[#D9A46D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8925A]"
              >
                Open dashboard <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard?tab=gigs"
                className="text-sm font-medium text-[#F1F4F3] underline decoration-[#6D6861] underline-offset-4 transition hover:decoration-[#C8925A]"
              >
                Browse open work
              </Link>
            </div>
            <p className="reveal mt-6 text-[13px] leading-5 text-[#A7A39C]">
              Testnet app · Chain ID 5042002 · Use test USDC only
            </p>
          </div>

          <div className="reveal min-w-0">
            <MilestoneDemo />
          </div>
        </section>

        <section id="how-it-works" className="bg-[#111114]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
              <div>
                <h2 className="reveal text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
                  A clear path from brief to payment
                </h2>
                <p className="reveal mt-5 max-w-md text-base leading-7 text-[#C8C4BC]">
                  The escrow records the milestone on-chain. ArcPay helps each side follow
                  the work and payment status.
                </p>
              </div>
              <ol className="space-y-8">
                {workflow.map((item) => (
                  <li key={item.title} className="grid gap-2 border-l-2 border-[#C8925A] pl-5 sm:grid-cols-[0.75fr_1.25fr] sm:gap-8">
                    <h3 className="reveal text-lg font-semibold">{item.title}</h3>
                    <p className="reveal text-base leading-7 text-[#C8C4BC]">{item.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-14 px-5 py-20 sm:px-8 sm:py-24 md:grid-cols-2 md:gap-16">
          <div id="for-clients" className="scroll-mt-10">
            <h2 className="reveal text-2xl font-semibold tracking-tight sm:text-3xl">For clients</h2>
            <p className="reveal mt-4 text-base leading-7 text-[#C8C4BC]">
              Agree on the work, amount, and deadline. Fund the milestone before work
              begins, then review the submitted delivery and decide when to release payment.
            </p>
            <Link
              href="/dashboard"
              className="reveal mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#D9A46D] underline underline-offset-4 hover:text-[#F1F4F3]"
            >
              Create a milestone <ArrowUpRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
            <div data-ui className="reveal mt-7 rounded-lg bg-[#111114] p-5">
              <p className="text-[13px] text-[#B8B6B1]">Sample milestone draft</p>
              <p className="mt-3 text-lg font-semibold">Website redesign</p>
              <div className="mt-4 flex flex-wrap justify-between gap-3 bg-[#09090B] p-4">
                <span className="text-sm text-[#B8B6B1]">Milestone amount</span>
                <span className="text-sm font-semibold tabular-nums">2,400 USDC</span>
              </div>
              <p className="mt-3 text-[13px] text-[#A7A39C]">Example only · not a live contract</p>
            </div>
          </div>
          <div id="for-freelancers" className="scroll-mt-10">
            <h2 className="reveal text-2xl font-semibold tracking-tight sm:text-3xl">For freelancers</h2>
            <p className="reveal mt-4 text-base leading-7 text-[#C8C4BC]">
              Check that the milestone is funded before you start. Submit a link to your
              delivery and receive USDC to your wallet when the client releases payment.
            </p>
            <Link
              href="/dashboard?tab=gigs"
              className="reveal mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#D9A46D] underline underline-offset-4 hover:text-[#F1F4F3]"
            >
              Browse open work <ArrowUpRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
            <div data-ui className="reveal mt-7 rounded-lg bg-[#111114] p-5">
              <p className="text-[13px] text-[#B8B6B1]">Sample work status</p>
              <div className="mt-3 flex items-center justify-between gap-4">
                <p className="text-lg font-semibold">Website redesign</p>
                <span className="rounded-full bg-[#24211D] px-3 py-1.5 text-[13px] text-[#E0B17D]">Funded</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#C8C4BC]">
                Submit a delivery link for the client to review.
              </p>
              <p className="mt-3 text-[13px] text-[#A7A39C]">Example only · no work submitted</p>
            </div>
          </div>
        </section>

        <section className="bg-[#111114]">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-2 md:items-center md:gap-16">
            <div>
              <h2 className="reveal text-2xl font-semibold tracking-tight sm:text-3xl">
                Try ArcPay on Arc Testnet
              </h2>
              <p className="reveal mt-4 max-w-xl text-base leading-7 text-[#C8C4BC]">
                This public demo uses test USDC. Connect a wallet on Arc Testnet to try
                the milestone workflow.
              </p>
              <div className="reveal mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
                <a className="font-semibold text-[#D9A46D] underline underline-offset-4 hover:text-white" href="https://explorer.testnet.arc.io" target="_blank" rel="noreferrer">
                  Arc Explorer
                </a>
                <a className="font-semibold text-[#D9A46D] underline underline-offset-4 hover:text-white" href="https://faucet.circle.com" target="_blank" rel="noreferrer">
                  Test USDC faucet
                </a>
              </div>
            </div>
            <div data-ui className="reveal rounded-lg bg-[#09090B] p-5 sm:p-6">
              <p className="text-[13px] text-[#B8B6B1]">Current deployment</p>
              <p className="mt-2 text-xl font-semibold">Arc Testnet</p>
              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#A7A39C]">Chain ID</dt>
                  <dd className="font-medium tabular-nums">5042002</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#A7A39C]">Asset</dt>
                  <dd className="font-medium">Test USDC</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section className="bg-[#111114]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[1fr_auto] md:items-center">
            <div className="max-w-2xl">
              <h2 className="reveal text-2xl font-semibold tracking-tight sm:text-3xl">
                Agent work is on the roadmap
              </h2>
              <p className="reveal mt-4 text-base leading-7 text-[#C8C4BC]">
                We’re exploring AI agents that could commission human work within
                client-set spending limits. Agents cannot currently create milestones,
                approve work, or move funds in ArcPay.
              </p>
            </div>
            <a
              href="https://faucet.circle.com"
              target="_blank"
              rel="noreferrer"
              className="reveal inline-flex min-h-11 items-center justify-center gap-2 justify-self-start rounded-md border border-[#55514B] px-4 text-sm font-semibold transition hover:border-[#C8925A] hover:text-white md:justify-self-end"
            >
              Get test USDC <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>
        </section>
      </main>

      <footer>
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 text-sm text-[#A7A39C] sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold text-[#F1F4F3]">ArcPay</p>
            <p className="mt-1">Freelance milestone escrow on Arc Testnet.</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-3">
            <Link href="/dashboard" className="hover:text-white">Dashboard</Link>
            <Link href="/dashboard?tab=gigs" className="hover:text-white">Open work</Link>
            <a href="https://explorer.testnet.arc.io" target="_blank" rel="noreferrer" className="hover:text-white">
              Arc Explorer
            </a>
            <a href="https://faucet.circle.com" target="_blank" rel="noreferrer" className="hover:text-white">
              Test USDC
            </a>
          </nav>
          <p>Testnet only. Do not send mainnet funds.</p>
        </div>
      </footer>
    </div>
  );
}
