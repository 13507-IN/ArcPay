"use client";

import React from "react";
import {
  Users,
  ShieldCheck,
  Award,
  Sparkles,
  RotateCw,
  ArrowUpRight,
  Briefcase,
  Coins,
} from "lucide-react";
import { LeaderboardEntry, PlatformAnalytics } from "../types";
import { shortenAddress } from "../lib/utils";
import { dojoSfx } from "../lib/dojoSfx";

interface DojoTelemetryViewProps {
  analytics: PlatformAnalytics | null;
  leaderboard: LeaderboardEntry[];
  isLoading: boolean;
  errorMsg?: string | null;
  onRefresh: () => void;
  onInspectProfile: (address: string) => void;
}

export function DojoTelemetryView({
  analytics,
  leaderboard,
  isLoading,
  errorMsg,
  onRefresh,
  onInspectProfile,
}: DojoTelemetryViewProps) {
  const formatMoney = (raw?: string) => {
    const val = parseFloat(raw || "0");
    if (!Number.isFinite(val)) return "0.00";
    return val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F4F1EA] uppercase tracking-wide">
            Live Dojo Telemetry &amp; Hall of Honor
          </h2>
          <p className="text-xs text-[#8F8E94] mt-0.5">
            Real-time unique wallet counts, Circle Arc escrow throughput, AI audits &amp; verified reputation ranks
          </p>
        </div>

        <button
          onClick={() => {
            dojoSfx.playSlash();
            onRefresh();
          }}
          className="inline-flex items-center gap-2 rounded-full border border-[#27272F] bg-[#111114] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F4F1EA] hover:border-[#C8925A]/55 transition-colors"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-[#C8925A]" : ""}`} />
          <span>Sync Telemetry</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#C8925A]/40 bg-[#111114] p-4 text-xs text-[#C8925A]">
          {errorMsg}
        </div>
      )}

      {/* Platform Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="dojo-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8F8E94]">
              Unique Warriors
            </span>
            <Users className="h-4 w-4 text-[#C8925A]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#C8925A] tabular-nums">
            {analytics ? analytics.uniqueWallets : "…"}
          </p>
          <p className="text-xs text-[#8F8E94]">
            {analytics
              ? `${analytics.uniqueClients} Patrons · ${analytics.uniqueFreelancers} Ronin`
              : "Active unique wallet addresses"}
          </p>
        </article>

        <article className="dojo-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8F8E94]">
              Total Escrows
            </span>
            <ShieldCheck className="h-4 w-4 text-[#C8925A]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#F4F1EA] tabular-nums">
            {analytics ? analytics.totalMilestones : "…"}
          </p>
          <p className="text-xs text-[#8F8E94]">
            {analytics
              ? `${analytics.activeMilestones} active · ${analytics.completedMilestones} settled`
              : "On-chain sealed milestones"}
          </p>
        </article>

        <article className="dojo-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8F8E94]">
              Settled + Locked
            </span>
            <Coins className="h-4 w-4 text-[#C8925A]" />
          </div>
          <p className="font-display text-2xl font-extrabold text-[#C8925A] tabular-nums">
            {analytics
              ? formatMoney(
                  String(
                    parseFloat(analytics.totalPaidOutUSDC || "0") +
                      parseFloat(analytics.totalLockedUSDC || "0")
                  )
                )
              : "…"}{" "}
            <span className="text-xs font-bold text-[#8F8E94]">USDC</span>
          </p>
          <p className="text-xs text-[#8F8E94]">
            {analytics
              ? `${formatMoney(analytics.totalPaidOutUSDC)} paid · ${formatMoney(analytics.totalLockedUSDC)} locked`
              : "18-decimal native volume"}
          </p>
        </article>

        <article className="dojo-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8F8E94]">
              Bounties &amp; AI Audits
            </span>
            <Sparkles className="h-4 w-4 text-[#C8925A]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#F4F1EA] tabular-nums">
            {analytics ? analytics.auditsCompleted : "…"}
          </p>
          <p className="text-xs text-[#8F8E94]">
            {analytics
              ? `${analytics.openGigs}/${analytics.totalGigs} open gigs · ${analytics.totalProposals} bids`
              : "Verified deliverable audits"}
          </p>
        </article>
      </div>

      {/* Hall of Honor Leaderboard */}
      <div className="dojo-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#27272F] pb-4">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-[#C8925A]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#F4F1EA] uppercase tracking-wide">
                Dojo Leaderboard
              </h3>
              <p className="text-xs text-[#8F8E94]">
                Click any Patron or Ronin to inspect verified Arc history &amp; AI audit grades
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#27272F] bg-[#18181D] px-3 py-1 text-xs font-bold text-[#C8925A]">
            Top {leaderboard.length}
          </span>
        </div>

        {isLoading && leaderboard.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 rounded-xl bg-[#09090B] animate-pulse" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#27272F] bg-[#09090B] p-10 text-center space-y-2">
            <Briefcase className="h-6 w-6 text-[#C8925A] mx-auto" />
            <p className="text-sm font-semibold text-[#F4F1EA]">
              No ranked warriors yet
            </p>
            <p className="text-xs text-[#8F8E94]">
              Create an escrow or post an open bounty to earn your first Shadow Dojo Honor Score.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {leaderboard.map((entry, idx) => (
              <button
                key={entry.address}
                type="button"
                onClick={() => {
                  dojoSfx.playSlash();
                  onInspectProfile(entry.address);
                }}
                className="w-full text-left rounded-xl border border-[#27272F] bg-[#09090B] hover:border-[#C8925A]/60 p-4 flex flex-wrap items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181D] border border-[#27272F] font-mono text-xs font-bold text-[#C8925A] shrink-0">
                    #{idx + 1}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#F4F1EA] truncate">
                        {entry.display_name || shortenAddress(entry.address, 6)}
                      </span>
                      <span className="rounded-full bg-[#C8925A]/15 border border-[#C8925A]/45 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C8925A]">
                        {entry.honorTier}
                      </span>
                      {entry.github_handle && (
                        <span className="font-mono text-[11px] text-[#8F8E94]">
                          @{entry.github_handle}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[#8F8E94] mt-0.5">
                      {entry.address}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                      Settled
                    </span>
                    <span className="font-mono font-bold text-[#C8925A]">
                      {parseFloat(entry.totalVolumeUSDC || "0").toLocaleString()} USDC
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                      AI Avg
                    </span>
                    <span className="font-mono font-bold text-[#F4F1EA]">
                      {entry.averageAiScore !== null ? `${entry.averageAiScore}/100` : "—"}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                      Honor
                    </span>
                    <span className="font-display text-base font-extrabold text-[#C8925A] tabular-nums">
                      {entry.honorScore}
                    </span>
                  </div>

                  <ArrowUpRight className="h-4 w-4 text-[#C8925A]" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
