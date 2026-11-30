"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { ShieldCheck, Briefcase, WifiOff, Swords, Award, User } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OverviewMetrics } from "@/components/OverviewMetrics";
import { MilestoneDashboard } from "@/components/MilestoneDashboard";
import { GigBoard } from "@/components/GigBoard";
import { DojoTelemetryView } from "@/components/DojoTelemetryView";
import { DojoProfileModal } from "@/components/DojoProfileModal";
import { CreateMilestoneModal } from "@/components/CreateMilestoneModal";
import { SubmitWorkModal } from "@/components/SubmitWorkModal";
import { MilestoneDetailsModal } from "@/components/MilestoneDetailsModal";
import { AnimeShadowBackground } from "@/components/landing/AnimeShadowBackground";
import {
  fetchMilestones,
  fetchGigs,
  fetchPlatformAnalytics,
  fetchLeaderboard,
} from "@/lib/api";
import { computeStatsFromMilestones } from "@/lib/utils";
import { dojoSfx } from "@/lib/dojoSfx";
import {
  Milestone,
  MilestoneStats,
  Gig,
  EscrowPrefill,
  PlatformAnalytics,
  LeaderboardEntry,
} from "@/types";
import { ESCROW_CONTRACT_ADDRESS, ARC_MILESTONE_ESCROW_ABI } from "@/config/contracts";

export default function DashboardPage() {
  const { address } = useAccount();
  const publicClient = usePublicClient();

  const [activeTab, setActiveTab] = useState<"escrows" | "gigs" | "ranks">("escrows");

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [stats, setStats] = useState<MilestoneStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(true);

  const [gigs, setGigs] = useState<Gig[]>([]);
  const [isGigsLoading, setIsGigsLoading] = useState(true);
  const [gigsError, setGigsError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isTelemetryLoading, setIsTelemetryLoading] = useState(false);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [escrowPrefill, setEscrowPrefill] = useState<EscrowPrefill | null>(null);
  const [submitMilestone, setSubmitMilestone] = useState<Milestone | null>(null);
  const [selectedDetailsId, setSelectedDetailsId] = useState<number | null>(null);
  const [inspectedProfileAddress, setInspectedProfileAddress] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab === "gigs") {
        setActiveTab("gigs");
      } else if (tab === "ranks") {
        setActiveTab("ranks");
      }
    }
  }, []);

  const loadMilestonesData = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setIsLoading(true);
      const data = await fetchMilestones(address);
      setMilestones(data.milestones || []);
      setStats(data.stats || null);
      setBackendOnline(true);
    } catch (err) {
      setBackendOnline(false);
      console.warn("Backend not yet indexed, reading directly from contract fallback:", err);
      if (
        publicClient &&
        ESCROW_CONTRACT_ADDRESS &&
        ESCROW_CONTRACT_ADDRESS !== "0x0000000000000000000000000000000000000000"
      ) {
        try {
          const totalCount = await publicClient.readContract({
            address: ESCROW_CONTRACT_ADDRESS,
            abi: ARC_MILESTONE_ESCROW_ABI,
            functionName: "getMilestonesCount",
          });

          const count = Number(totalCount);
          if (count > 0) {
            const rawBatch = await publicClient.readContract({
              address: ESCROW_CONTRACT_ADDRESS,
              abi: ARC_MILESTONE_ESCROW_ABI,
              functionName: "getMilestones",
              args: [0n, BigInt(count)],
            });

            const statusMap = ["Funded", "Submitted", "Released", "Disputed", "Refunded"] as const;
            const userAddr = address?.toLowerCase();
            const allMapped: Milestone[] = (rawBatch as any[])
              .map((m) => ({
                id: Number(m.id),
                client: m.client,
                freelancer: m.freelancer,
                amount: m.amount.toString(),
                title: m.title,
                deliverable_url: m.deliverableIpfsOrUrl,
                deadline: Number(m.deadline),
                status: statusMap[m.status] || "Funded",
                created_at: Number(m.createdAt),
                created_tx_hash: null,
                submitted_tx_hash: null,
                released_tx_hash: null,
                refunded_tx_hash: null,
              }))
              .sort((a, b) => b.id - a.id);

            const filtered = userAddr
              ? allMapped.filter(
                  (m) =>
                    m.client.toLowerCase() === userAddr ||
                    m.freelancer.toLowerCase() === userAddr
                )
              : allMapped;

            setMilestones(filtered);
            setStats(computeStatsFromMilestones(allMapped, address));
          }
        } catch (contractErr) {
          console.error("Contract read fallback failed:", contractErr);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [address, publicClient]);

  const loadGigsData = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setIsGigsLoading(true);
      setGigsError(null);
      const list = await fetchGigs({ status: "all" });
      setGigs(list);
    } catch {
      setGigsError(
        "Could not load Open Bounty Board from backend API. Start or configure your ArcPay backend & MongoDB."
      );
    } finally {
      setIsGigsLoading(false);
    }
  }, []);

  const loadTelemetryData = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setIsTelemetryLoading(true);
      setTelemetryError(null);
      const [statsRes, boardRes] = await Promise.all([
        fetchPlatformAnalytics(),
        fetchLeaderboard(25),
      ]);
      setAnalytics(statsRes);
      setLeaderboard(boardRes);
    } catch {
      setTelemetryError(
        "Live telemetry and Dojo rankings require a connected ArcPay backend API."
      );
    } finally {
      setIsTelemetryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMilestonesData(true);
    loadGigsData(true);
    loadTelemetryData(true);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadMilestonesData(false);
      loadGigsData(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [loadMilestonesData, loadGigsData, loadTelemetryData]);

  const openGigsCount = gigs.filter((g) => g.status === "Open").length;

  const handleOpenFundFromGig = (prefill: EscrowPrefill) => {
    setEscrowPrefill(prefill);
    setIsCreateOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[#09090B] text-[#F4F1EA] font-body flex flex-col selection:bg-[#C8925A]/30">
      <AnimeShadowBackground />

      <div className="relative z-10 flex flex-col min-h-screen bg-[#09090B]/55">
        <Navbar />

        <main className="mx-auto w-full max-w-[1480px] flex-1 space-y-8 px-6 py-8 sm:px-10 lg:px-16 xl:px-20">
          <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F4F1EA] uppercase">
                  {activeTab === "escrows"
                    ? "Escrow Dojo"
                    : activeTab === "gigs"
                    ? "Bounty Board"
                    : "Dojo Ranks & Telemetry"}
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111114] border border-[#C8925A]/35 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C8925A]">
                  <Swords className="h-3.5 w-3.5" />
                  Live on Arc
                </span>
              </div>
              <p className="mt-1.5 text-sm font-medium text-[#8F8E94]">
                {activeTab === "escrows"
                  ? "Circle Arc Testnet · Native 18-decimal USDC · Sub-second Malachite finality"
                  : activeTab === "gigs"
                  ? "Patrons post open quests · Ronin submit proposals · 1-click USDC escrow funding"
                  : "Live platform metrics, unique warrior telemetry & AI-verified Honor Ranks"}
              </p>
            </div>

            {/* Workspace Switcher & My Profile */}
            <div className="flex flex-wrap items-center gap-2.5">
              {address && (
                <button
                  onClick={() => {
                    dojoSfx.playSlash();
                    setInspectedProfileAddress(address);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C8925A]/45 bg-[#111114] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#C8925A] hover:bg-[#C8925A]/15 transition-colors"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>My Dojo Profile</span>
                </button>
              )}

              <div className="inline-flex items-center overflow-x-auto max-w-full rounded-full border border-[#27272F] bg-[#111114] p-1">
                <button
                  onClick={() => {
                    dojoSfx.playSlash();
                    setActiveTab("escrows");
                  }}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-bold uppercase tracking-wider transition-colors ${
                    activeTab === "escrows"
                      ? "bg-[#C8925A] text-[#09090B]"
                      : "text-[#8F8E94] hover:text-[#F4F1EA]"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Escrows ({milestones.length})</span>
                </button>

                <button
                  onClick={() => {
                    dojoSfx.playSlash();
                    setActiveTab("gigs");
                  }}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-bold uppercase tracking-wider transition-colors ${
                    activeTab === "gigs"
                      ? "bg-[#C8925A] text-[#09090B]"
                      : "text-[#8F8E94] hover:text-[#F4F1EA]"
                  }`}
                >
                  <Briefcase className="h-4 w-4" />
                  <span>Bounty Board</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      activeTab === "gigs"
                        ? "bg-[#09090B]/20 text-[#09090B]"
                        : "bg-[#1C1C22] text-[#C8925A] border border-[#27272F]"
                    }`}
                  >
                    {openGigsCount}
                  </span>
                </button>

                <button
                  onClick={() => {
                    dojoSfx.playSlash();
                    setActiveTab("ranks");
                    void loadTelemetryData(false);
                  }}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-bold uppercase tracking-wider transition-colors ${
                    activeTab === "ranks"
                      ? "bg-[#C8925A] text-[#09090B]"
                      : "text-[#8F8E94] hover:text-[#F4F1EA]"
                  }`}
                >
                  <Award className="h-4 w-4" />
                  <span>Ranks</span>
                </button>
              </div>
            </div>
          </section>

          {!backendOnline && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C8925A]/40 bg-[#111114] px-4 py-3 text-xs text-[#C8C4BC]">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-[#C8925A] shrink-0" />
                <span>
                  <strong className="text-[#C8925A]">Direct On-Chain Mode:</strong> Backend API unreachable. Escrow lock, submit, and instant USDC payouts still work on Circle Arc; connect <code className="font-mono text-[#F4F1EA]">NEXT_PUBLIC_API_URL</code> for Open Bounties, Profiles, Scroll Thread &amp; AI Audits.
                </span>
              </div>
            </div>
          )}

          {activeTab === "escrows" ? (
            <>
              <section>
                <OverviewMetrics stats={stats} isLoading={isLoading} />
              </section>

              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#F4F1EA] tracking-wide uppercase">
                    Escrow Scrolls
                  </h2>
                  <span className="rounded-full border border-[#27272F] bg-[#111114] px-3 py-1 text-xs font-semibold text-[#8F8E94]">
                    Auto-syncs every 10s
                  </span>
                </div>

                <MilestoneDashboard
                  milestones={milestones}
                  isLoading={isLoading}
                  onRefresh={() => loadMilestonesData(true)}
                  onOpenCreateModal={() => {
                    setEscrowPrefill(null);
                    setIsCreateOpen(true);
                  }}
                  onOpenSubmitModal={(m) => setSubmitMilestone(m)}
                  onOpenDetailsModal={(id) => setSelectedDetailsId(id)}
                  onInspectProfile={(walletAddr) => setInspectedProfileAddress(walletAddr)}
                />
              </section>
            </>
          ) : activeTab === "gigs" ? (
            <section>
              <GigBoard
                gigs={gigs}
                isLoading={isGigsLoading}
                errorMsg={gigsError}
                onRefresh={() => loadGigsData(true)}
                onGigsChanged={setGigs}
                onFundEscrow={handleOpenFundFromGig}
                onInspectProfile={(walletAddr) => setInspectedProfileAddress(walletAddr)}
              />
            </section>
          ) : (
            <section>
              <DojoTelemetryView
                analytics={analytics}
                leaderboard={leaderboard}
                isLoading={isTelemetryLoading}
                errorMsg={telemetryError}
                onRefresh={() => loadTelemetryData(true)}
                onInspectProfile={(walletAddr) => setInspectedProfileAddress(walletAddr)}
              />
            </section>
          )}
        </main>

        <footer className="border-t border-[#27272F] bg-[#09090B]/95 backdrop-blur-md py-8 text-center text-xs text-[#8F8E94] mt-12">
          <div className="mx-auto max-w-[1480px] w-full px-6 sm:px-10 lg:px-16 xl:px-20 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-2.5">
              <span className="flex h-7 w-10 items-center justify-center rounded-lg bg-black border border-[#27272F] p-0.5 overflow-hidden">
                <img
                  src="/logo.png"
                  alt="ArcPay Logo"
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="font-display font-bold tracking-wider text-[#F4F1EA] uppercase">
                ArcPay
              </span>
              <span>— Circle Arc Layer-1 Testnet</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <a
                href="https://rpc.testnet.arc.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8F8E94] transition-colors hover:text-[#C8925A]"
              >
                RPC: rpc.testnet.arc.io
              </a>
              <span className="text-[#27272F]">·</span>
              <a
                href="https://explorer.testnet.arc.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8F8E94] transition-colors hover:text-[#C8925A]"
              >
                Arc Explorer
              </a>
              <span className="text-[#27272F]">·</span>
              <a
                href="https://faucet.circle.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8F8E94] transition-colors hover:text-[#C8925A]"
              >
                Circle Faucet
              </a>
            </div>
          </div>
        </footer>
      </div>

      <CreateMilestoneModal
        isOpen={isCreateOpen}
        prefill={escrowPrefill}
        onClose={() => {
          setIsCreateOpen(false);
          setEscrowPrefill(null);
        }}
        onSuccess={() => {
          loadMilestonesData(false);
          loadGigsData(false);
          loadTelemetryData(false);
        }}
      />

      <SubmitWorkModal
        milestone={submitMilestone}
        isOpen={!!submitMilestone}
        onClose={() => setSubmitMilestone(null)}
        onSuccess={() => {
          loadMilestonesData(false);
        }}
      />

      <MilestoneDetailsModal
        milestoneId={selectedDetailsId}
        isOpen={selectedDetailsId !== null}
        onClose={() => setSelectedDetailsId(null)}
        onAuditUpdated={() => loadMilestonesData(false)}
        onInspectProfile={(walletAddr) => setInspectedProfileAddress(walletAddr)}
      />

      <DojoProfileModal
        targetAddress={inspectedProfileAddress}
        isOpen={inspectedProfileAddress !== null}
        onClose={() => setInspectedProfileAddress(null)}
        onOpenMilestone={(id) => {
          setActiveTab("escrows");
          setSelectedDetailsId(id);
        }}
        onProfileSaved={() => loadTelemetryData(false)}
      />
    </div>
  );
}
