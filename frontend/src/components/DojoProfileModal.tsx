"use client";

import React, { useEffect, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import {
  X,
  ShieldCheck,
  Swords,
  Award,
  ExternalLink,
  Edit3,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Globe,
  Github,
  Sparkles,
  Copy,
  Check,
} from "lucide-react";
import { DojoPreferredRole, EnrichedWalletProfile } from "../types";
import {
  buildProfileAuthorizationMessage,
  fetchWalletProfile,
  saveWalletProfile,
} from "../lib/api";
import {
  formatUSDC,
  getExplorerAddressUrl,
  shortenAddress,
  toSafeExternalUrl,
} from "../lib/utils";
import { dojoSfx } from "../lib/dojoSfx";

interface DojoProfileModalProps {
  targetAddress: string | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenMilestone?: (milestoneId: number) => void;
  onProfileSaved?: () => void;
}

export function DojoProfileModal({
  targetAddress,
  isOpen,
  onClose,
  onOpenMilestone,
  onProfileSaved,
}: DojoProfileModalProps) {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const [data, setData] = useState<EnrichedWalletProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [githubHandle, setGithubHandle] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [preferredRole, setPreferredRole] = useState<DojoPreferredRole>("both");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const isOwnProfile = Boolean(
    address && targetAddress && address.toLowerCase() === targetAddress.toLowerCase()
  );

  useEffect(() => {
    if (!isOpen || !targetAddress) {
      setData(null);
      setIsEditing(false);
      setErrorMsg(null);
      setSaveSuccess(null);
      return;
    }

    const load = async () => {
      try {
        setIsLoading(true);
        setErrorMsg(null);
        const loaded = await fetchWalletProfile(targetAddress);
        setData(loaded);
        setDisplayName(loaded.profile?.display_name || "");
        setBio(loaded.profile?.bio || "");
        setGithubHandle(loaded.profile?.github_handle || "");
        setWebsiteUrl(loaded.profile?.website_url || "");
        setSkillsText((loaded.profile?.skills || []).join(", "));
        setPreferredRole(loaded.profile?.preferred_role || "both");
      } catch (err: any) {
        setErrorMsg(err?.message || "Failed to load warrior reputation profile.");
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [isOpen, targetAddress]);

  if (!isOpen || !targetAddress) return null;

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(targetAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected || !address || !isOwnProfile) return;

    try {
      setIsSaving(true);
      setErrorMsg(null);
      setSaveSuccess(null);
      dojoSfx.playSlash();

      const skills = Array.from(
        new Set(
          skillsText
            .split(",")
            .map((s) => s.trim().slice(0, 32))
            .filter(Boolean)
        )
      ).slice(0, 10);

      const profilePayload = {
        displayName: displayName.trim(),
        bio: bio.trim(),
        githubHandle: githubHandle.trim().replace(/^@/, ""),
        websiteUrl: websiteUrl.trim(),
        skills,
        preferredRole,
      };

      const issuedAt = Date.now();
      const message = buildProfileAuthorizationMessage({
        address,
        issuedAt,
        profile: profilePayload,
      });

      const signature = await signMessageAsync({ message });
      const updated = await saveWalletProfile(profilePayload, {
        address,
        issuedAt,
        signature,
      });

      setData(updated);
      setIsEditing(false);
      setSaveSuccess("Dojo profile sealed & saved on-record.");
      dojoSfx.playGong(true);
      onProfileSaved?.();
    } catch (err: any) {
      setErrorMsg(err?.shortMessage || err?.message || "Failed to update Dojo profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const safeWebsite = toSafeExternalUrl(data?.profile?.website_url);
  const githubProfileUrl = data?.profile?.github_handle
    ? `https://github.com/${encodeURIComponent(data.profile.github_handle)}`
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto dojo-card p-6 sm:p-8 text-[#F4F1EA] space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#27272F] pb-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#C8925A]/15 border border-[#C8925A]/45 text-[#C8925A] shrink-0">
              <Swords className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold tracking-wide text-[#F4F1EA]">
                  {data?.profile?.display_name || shortenAddress(targetAddress, 6)}
                </h2>
                {data && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C8925A]/15 border border-[#C8925A]/50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#C8925A]">
                    <Award className="h-3 w-3" />
                    {data.reputation.honorTier}
                  </span>
                )}
                {isOwnProfile && (
                  <span className="rounded-full bg-[#18181D] border border-[#27272F] px-2 py-0.5 text-[10px] font-bold uppercase text-[#C8925A]">
                    Your Wallet
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8F8E94]">
                <span className="font-mono">{shortenAddress(targetAddress, 8)}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded p-1 hover:bg-[#1C1C22] hover:text-[#F4F1EA] transition-colors"
                  title="Copy wallet address"
                >
                  {copied ? <Check className="h-3 w-3 text-[#C8925A]" /> : <Copy className="h-3 w-3" />}
                </button>
                <a
                  href={getExplorerAddressUrl(targetAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#C8925A] hover:underline"
                >
                  <span>Explorer</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isOwnProfile && !isLoading && (
              <button
                type="button"
                onClick={() => {
                  dojoSfx.playSlash();
                  setIsEditing((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C8925A]/45 bg-[#18181D] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#C8925A] hover:bg-[#C8925A]/15 transition-colors"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{isEditing ? "Cancel" : "Edit Identity"}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-full p-2 text-[#8F8E94] hover:bg-[#1C1C22] hover:text-[#F4F1EA] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#18181D] border border-red-500/45 p-3 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {saveSuccess && (
          <div className="rounded-xl bg-[#141418] border border-[#C8925A]/45 p-3 text-xs text-[#C8925A] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-14 text-[#8F8E94] space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#C8925A]" />
            <span className="text-xs uppercase tracking-wider font-semibold">
              Computing Verified On-Chain Reputation...
            </span>
          </div>
        ) : data ? (
          <>
            {isEditing ? (
              <form
                onSubmit={handleSaveProfile}
                className="rounded-xl border border-[#C8925A]/35 bg-[#09090B] p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                      Warrior / Studio Name
                    </label>
                    <input
                      type="text"
                      maxLength={48}
                      placeholder="e.g. Shadow Audit Guild"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-sm text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                      Primary Role
                    </label>
                    <select
                      value={preferredRole}
                      onChange={(e) => setPreferredRole(e.target.value as DojoPreferredRole)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-sm text-[#F4F1EA] focus:border-[#C8925A] focus:outline-none"
                    >
                      <option value="both">Patron &amp; Ronin (Both)</option>
                      <option value="ronin">Ronin (Builder / Freelancer)</option>
                      <option value="patron">Patron (Client / Employer)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                      GitHub Handle
                    </label>
                    <input
                      type="text"
                      maxLength={39}
                      placeholder="username"
                      value={githubHandle}
                      onChange={(e) => setGithubHandle(e.target.value)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-sm font-mono text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                      Portfolio / Website
                    </label>
                    <input
                      type="url"
                      maxLength={300}
                      placeholder="https://example.dev"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-sm font-mono text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                    Specialties (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    placeholder="Solidity, Foundry, Next.js, AI Agents, Security"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-sm text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                    Bio &amp; Track Record
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    placeholder="Short summary of expertise, past Arc builds, or hiring focus..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="katana-btn inline-flex items-center gap-2 rounded-full bg-[#C8925A] hover:bg-[#D9A46D] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#09090B] disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    <span>{isSaving ? "Signing..." : "Sign & Save Identity"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                {(data.profile?.bio || githubProfileUrl || safeWebsite || (data.profile?.skills?.length ?? 0) > 0) && (
                  <div className="rounded-xl border border-[#27272F] bg-[#09090B] p-4 space-y-3">
                    {data.profile?.bio && (
                      <p className="text-sm text-[#F4F1EA] leading-relaxed">{data.profile.bio}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      {githubProfileUrl && (
                        <a
                          href={githubProfileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#27272F] bg-[#141418] px-3 py-1 font-mono text-[#C8925A] hover:border-[#C8925A]/60"
                        >
                          <Github className="h-3.5 w-3.5" />
                          <span>@{data.profile?.github_handle}</span>
                        </a>
                      )}
                      {safeWebsite && (
                        <a
                          href={safeWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#27272F] bg-[#141418] px-3 py-1 font-mono text-[#C8925A] hover:border-[#C8925A]/60"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Website</span>
                        </a>
                      )}
                      {data.profile?.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full border border-[#27272F] bg-[#18181D] px-2.5 py-0.5 text-[11px] font-semibold text-[#F4F1EA]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Reputation Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                  Honor Score
                </span>
                <span className="font-display text-2xl font-extrabold text-[#C8925A] tabular-nums mt-0.5 block">
                  {data.reputation.honorScore}
                </span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                  AI Audit Avg
                </span>
                <span className="font-display text-2xl font-extrabold text-[#F4F1EA] tabular-nums mt-0.5 block">
                  {data.reputation.averageAiScore !== null ? `${data.reputation.averageAiScore}/100` : "—"}
                </span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                  Completion Rate
                </span>
                <span className="font-display text-2xl font-extrabold text-[#F4F1EA] tabular-nums mt-0.5 block">
                  {data.reputation.completionRatePct}%
                </span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                  AI Audits Run
                </span>
                <span className="font-display text-2xl font-extrabold text-[#C8925A] tabular-nums mt-0.5 block">
                  {data.reputation.auditedDeliveries}
                </span>
              </div>
            </div>

            {/* Dual Patron vs Ronin Ledgers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#27272F] bg-[#09090B] p-4 space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#C8925A] block">
                  As Ronin (Builder Track Record)
                </span>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Settled Escrows:</span>
                    <span className="font-bold text-[#F4F1EA]">
                      {data.reputation.roninCompleted} / {data.reputation.roninMilestones}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Total Earned:</span>
                    <span className="font-mono font-bold text-[#C8925A]">
                      {parseFloat(data.reputation.roninEarnedUSDC).toLocaleString()} USDC
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Gig Win Rate:</span>
                    <span className="font-semibold text-[#F4F1EA]">
                      {data.reputation.roninAcceptedApplications} / {data.reputation.roninApplications} bids
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Refunded Vaults:</span>
                    <span className="font-semibold text-[#F4F1EA]">{data.reputation.roninRefunded}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#27272F] bg-[#09090B] p-4 space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#C8925A] block">
                  As Patron (Hiring Track Record)
                </span>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Milestones Paid Out:</span>
                    <span className="font-bold text-[#F4F1EA]">
                      {data.reputation.patronCompleted} / {data.reputation.patronMilestones}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Total USDC Paid:</span>
                    <span className="font-mono font-bold text-[#C8925A]">
                      {parseFloat(data.reputation.patronPaidOutUSDC).toLocaleString()} USDC
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Active Locked:</span>
                    <span className="font-mono font-semibold text-[#F4F1EA]">
                      {parseFloat(data.reputation.patronLockedUSDC).toLocaleString()} USDC
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8F8E94]">Open Bounties Posted:</span>
                    <span className="font-semibold text-[#F4F1EA]">{data.reputation.patronGigsPosted}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Verified Scrolls */}
            <div className="space-y-2.5">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8F8E94]">
                <Sparkles className="h-3.5 w-3.5 text-[#C8925A]" />
                <span>Recent On-Chain Escrows ({data.recentMilestones.length})</span>
              </span>
              {data.recentMilestones.length > 0 ? (
                <div className="space-y-2">
                  {data.recentMilestones.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => {
                        if (onOpenMilestone) {
                          onClose();
                          onOpenMilestone(m.id);
                        }
                      }}
                      className={`rounded-xl border border-[#27272F] bg-[#09090B] p-3 flex items-center justify-between text-xs ${
                        onOpenMilestone ? "cursor-pointer hover:border-[#C8925A]/55 transition-colors" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-bold text-[#C8925A]">#{m.id}</span>
                        <span className="font-semibold text-[#F4F1EA] truncate">{m.title}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="rounded-full bg-[#18181D] border border-[#27272F] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#C8925A]">
                          {m.status}
                        </span>
                        <span className="font-mono font-bold text-[#F4F1EA]">
                          {formatUSDC(m.amount)} USDC
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#27272F] bg-[#09090B] p-4 text-center text-xs text-[#8F8E94]">
                  No indexed escrows recorded for this wallet yet.
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
