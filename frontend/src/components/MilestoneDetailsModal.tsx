"use client";

import React, { useState, useEffect } from "react";
import { useAccount, useSignMessage } from "wagmi";
import {
  X,
  ExternalLink,
  FileText,
  Loader2,
  Printer,
  Download,
  Edit3,
  MessageSquare,
  AlertTriangle,
  Send,
  Bell,
  UserCheck,
  ShieldCheck,
} from "lucide-react";
import { Milestone, MilestoneEvent, MilestoneMessage, MilestoneMessageKind } from "../types";
import {
  buildMetadataAuthorizationMessage,
  buildMilestoneMessageAuthorization,
  fetchMilestoneDetails,
  postMilestoneMessage,
  saveMilestoneMetadata,
} from "../lib/api";
import { downloadMilestoneReceiptJson, openPrintableReceipt } from "../lib/receipt";
import { AiVerificationReport } from "./AiVerificationReport";
import { dojoSfx } from "../lib/dojoSfx";
import {
  formatUSDC,
  formatDate,
  shortenAddress,
  getExplorerTxUrl,
  getExplorerAddressUrl,
  toSafeExternalUrl,
} from "../lib/utils";

interface MilestoneDetailsModalProps {
  milestoneId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onAuditUpdated?: () => void;
  onInspectProfile?: (address: string) => void;
}

type EnrichedDetails = Milestone & {
  events: MilestoneEvent[];
  messages: MilestoneMessage[];
  explorerLinks: {
    createdTx: string | null;
    submittedTx: string | null;
    releasedTx: string | null;
    refundedTx: string | null;
  };
};

export function MilestoneDetailsModal({
  milestoneId,
  isOpen,
  onClose,
  onAuditUpdated,
  onInspectProfile,
}: MilestoneDetailsModalProps) {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const [details, setDetails] = useState<EnrichedDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline off-chain metadata editor (Brief / Invoice Notes / Webhook)
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editBrief, setEditBrief] = useState("");
  const [editInvoiceNotes, setEditInvoiceNotes] = useState("");
  const [editWebhook, setEditWebhook] = useState("");
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  // Counterparty scroll thread & revision requests
  const [msgBody, setMsgBody] = useState("");
  const [msgKind, setMsgKind] = useState<MilestoneMessageKind>("comment");
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && milestoneId !== null) {
      loadDetails(milestoneId);
    } else {
      setDetails(null);
      setErrorMsg(null);
      setIsEditingMeta(false);
      setMetaError(null);
      setMsgBody("");
      setMsgKind("comment");
      setMsgError(null);
    }
  }, [isOpen, milestoneId]);

  const loadDetails = async (id: number) => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const data = await fetchMilestoneDetails(id);
      setDetails({
        ...data,
        messages: data.messages || [],
      });
      setEditBrief(data.brief || "");
      setEditInvoiceNotes(data.invoice_notes || "");
      setEditWebhook(data.freelancer_webhook || "");
    } catch {
      setErrorMsg("Failed to load milestone timeline from backend.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const userAddr = address?.toLowerCase();
  const isPatron = Boolean(details && userAddr === details.client.toLowerCase());
  const isRonin = Boolean(details && userAddr === details.freelancer.toLowerCase());
  const isParty = isPatron || isRonin;

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details || !isConnected || !address || !isParty) return;

    try {
      setIsSavingMeta(true);
      setMetaError(null);
      dojoSfx.playSlash();

      const payload = {
        brief: editBrief.trim(),
        invoiceNotes: editInvoiceNotes.trim(),
        freelancerWebhook: editWebhook.trim(),
      };
      const issuedAt = Date.now();
      const message = buildMetadataAuthorizationMessage(
        address,
        details.id,
        issuedAt,
        payload
      );
      const signature = await signMessageAsync({ message });
      const updated = await saveMilestoneMetadata(details.id, payload, {
        address,
        issuedAt,
        signature,
      });

      setDetails((prev) =>
        prev
          ? {
              ...prev,
              brief: updated.brief ?? payload.brief,
              invoice_notes: updated.invoice_notes ?? payload.invoiceNotes,
              freelancer_webhook: updated.freelancer_webhook ?? payload.freelancerWebhook,
            }
          : prev
      );
      setIsEditingMeta(false);
      onAuditUpdated?.();
    } catch (err: any) {
      setMetaError(err?.shortMessage || err?.message || "Failed to save milestone notes.");
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handlePostMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details || !isConnected || !address || !isParty) return;
    if (msgBody.trim().length < 2) {
      setMsgError("Please enter at least 2 characters.");
      return;
    }

    try {
      setIsSendingMsg(true);
      setMsgError(null);
      dojoSfx.playSlash();

      const effectiveKind: MilestoneMessageKind =
        isPatron && msgKind === "revision_request" ? "revision_request" : "comment";
      const trimmedBody = msgBody.trim();
      const issuedAt = Date.now();
      const message = buildMilestoneMessageAuthorization({
        address,
        milestoneId: details.id,
        issuedAt,
        kind: effectiveKind,
        body: trimmedBody,
      });
      const signature = await signMessageAsync({ message });
      const saved = await postMilestoneMessage(
        details.id,
        { kind: effectiveKind, body: trimmedBody },
        { address, issuedAt, signature }
      );

      setDetails((prev) =>
        prev
          ? {
              ...prev,
              messages: [...(prev.messages || []), saved],
            }
          : prev
      );
      setMsgBody("");
      setMsgKind("comment");
    } catch (err: any) {
      setMsgError(err?.shortMessage || err?.message || "Failed to post scroll message.");
    } finally {
      setIsSendingMsg(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl my-6 max-h-[90vh] overflow-y-auto dojo-card p-6 sm:p-8 text-[#F4F1EA]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272F] pb-4">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C8925A]/15 border border-[#C8925A]/35 text-[#C8925A]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-[#C8925A] bg-[#18181D] border border-[#27272F] px-2 py-0.5 rounded-full">
                  #{milestoneId}
                </span>
                <h2 className="font-display text-lg font-bold tracking-wide text-[#F4F1EA]">
                  {details?.title || "Milestone Escrow Details"}
                </h2>
              </div>
              <p className="text-xs text-[#8F8E94]">
                Circle Arc Layer-1 Escrow Timeline, Scroll Council &amp; Receipt Proof
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {details && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    dojoSfx.playSlash();
                    openPrintableReceipt(details);
                  }}
                  title="Open printable USDC receipt / PDF"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#27272F] bg-[#18181D] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#C8925A] hover:border-[#C8925A]/60 transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dojoSfx.playSlash();
                    downloadMilestoneReceiptJson(details);
                  }}
                  title="Download JSON proof"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#27272F] bg-[#18181D] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#F4F1EA] hover:border-[#C8925A]/60 transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-[#C8925A]" />
                  <span className="hidden sm:inline">JSON</span>
                </button>
              </>
            )}

            <button
              onClick={onClose}
              className="rounded-full p-2 text-[#8F8E94] hover:bg-[#1C1C22] hover:text-[#F4F1EA] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-[#8F8E94] space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#C8925A]" />
            <span className="text-xs">Fetching timeline from Arc Testnet...</span>
          </div>
        ) : errorMsg ? (
          <div className="py-12 text-center text-sm text-red-400">{errorMsg}</div>
        ) : details ? (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-xs text-[#8F8E94] block font-semibold">Amount</span>
                <span className="font-display text-lg font-bold text-[#C8925A] tabular-nums">
                  {formatUSDC(details.amount)}
                </span>
                <span className="text-[11px] text-[#8F8E94] font-bold block">USDC (Native)</span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-xs text-[#8F8E94] block font-semibold">Status</span>
                <span className="inline-block mt-1 rounded-full px-2.5 py-0.5 text-xs font-bold bg-[#18181D] text-[#C8925A] border border-[#C8925A]/40">
                  {details.status}
                </span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-xs text-[#8F8E94] block font-semibold">Created</span>
                <span className="text-xs font-semibold text-[#F4F1EA] block mt-1">
                  {formatDate(details.created_at)}
                </span>
              </div>

              <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5">
                <span className="text-xs text-[#8F8E94] block font-semibold">Deadline</span>
                <span className="text-xs font-semibold text-[#F4F1EA] block mt-1">
                  {formatDate(details.deadline)}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-4 space-y-2.5">
              <span className="block text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                Counterparties
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-[#141418] border border-[#27272F] p-3">
                  <span className="text-[#8F8E94] font-semibold">Patron (Client):</span>
                  <div className="flex items-center gap-2">
                    {onInspectProfile ? (
                      <button
                        type="button"
                        onClick={() => {
                          dojoSfx.playSlash();
                          onInspectProfile(details.client);
                        }}
                        className="inline-flex items-center gap-1 font-mono font-semibold text-[#C8925A] hover:underline"
                        title="View Dojo Reputation"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{shortenAddress(details.client, 6)}</span>
                      </button>
                    ) : (
                      <span className="font-mono font-semibold text-[#C8925A]">
                        {shortenAddress(details.client, 6)}
                      </span>
                    )}
                    <a
                      href={getExplorerAddressUrl(details.client)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8F8E94] hover:text-[#C8925A]"
                      title="Open in Arc Explorer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[#141418] border border-[#27272F] p-3">
                  <span className="text-[#8F8E94] font-semibold">Ronin (Freelancer):</span>
                  <div className="flex items-center gap-2">
                    {onInspectProfile ? (
                      <button
                        type="button"
                        onClick={() => {
                          dojoSfx.playSlash();
                          onInspectProfile(details.freelancer);
                        }}
                        className="inline-flex items-center gap-1 font-mono font-semibold text-[#C8925A] hover:underline"
                        title="View Dojo Reputation"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{shortenAddress(details.freelancer, 6)}</span>
                      </button>
                    ) : (
                      <span className="font-mono font-semibold text-[#C8925A]">
                        {shortenAddress(details.freelancer, 6)}
                      </span>
                    )}
                    <a
                      href={getExplorerAddressUrl(details.freelancer)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8F8E94] hover:text-[#C8925A]"
                      title="Open in Arc Explorer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Scope, Invoice Notes & Webhook Configuration */}
            <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#C8925A] uppercase tracking-wider">
                  Project Scope, Invoice Notes &amp; Webhook
                </span>
                {isParty && (
                  <button
                    type="button"
                    onClick={() => {
                      dojoSfx.playSlash();
                      setIsEditingMeta((prev) => !prev);
                      setMetaError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#27272F] bg-[#18181D] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#C8925A] hover:border-[#C8925A]/55"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>{isEditingMeta ? "Cancel" : "Edit Notes / Webhook"}</span>
                  </button>
                )}
              </div>

              {isEditingMeta ? (
                <form onSubmit={handleSaveMeta} className="space-y-3 pt-1">
                  {metaError && (
                    <div className="rounded-lg border border-red-500/45 bg-[#18181D] p-2.5 text-xs text-red-300">
                      {metaError}
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                      Acceptance Criteria (Used by AI Oracle)
                    </label>
                    <textarea
                      rows={3}
                      value={editBrief}
                      onChange={(e) => setEditBrief(e.target.value)}
                      placeholder="Scope requirements & checklist..."
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs text-[#F4F1EA] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                        Invoice / Receipt Notes
                      </label>
                      <input
                        type="text"
                        value={editInvoiceNotes}
                        onChange={(e) => setEditInvoiceNotes(e.target.value)}
                        placeholder="e.g. PO #104 · Design & Contract Delivery"
                        className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs text-[#F4F1EA] focus:border-[#C8925A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#8F8E94]">
                        Webhook URL (Discord / Custom HTTPS)
                      </label>
                      <input
                        type="url"
                        value={editWebhook}
                        onChange={(e) => setEditWebhook(e.target.value)}
                        placeholder="https://discord.com/api/webhooks/..."
                        className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs font-mono text-[#F4F1EA] focus:border-[#C8925A] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingMeta}
                      className="katana-btn inline-flex items-center gap-1.5 rounded-full bg-[#C8925A] hover:bg-[#D9A46D] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#09090B] disabled:opacity-50"
                    >
                      {isSavingMeta ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      <span>{isSavingMeta ? "Signing..." : "Sign & Update"}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {details.brief ? (
                    <p className="text-[#F4F1EA] leading-relaxed whitespace-pre-wrap">
                      {details.brief}
                    </p>
                  ) : (
                    <p className="text-[#8F8E94] italic">No acceptance brief attached.</p>
                  )}

                  {(details.invoice_notes || details.freelancer_webhook) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#18181D]">
                      {details.invoice_notes && (
                        <div className="rounded-lg bg-[#141418] border border-[#27272F] p-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F8E94] block">
                            Invoice Notes
                          </span>
                          <span className="text-[#F4F1EA] mt-0.5 block">{details.invoice_notes}</span>
                        </div>
                      )}
                      {details.freelancer_webhook && (
                        <div className="rounded-lg bg-[#141418] border border-[#27272F] p-2.5">
                          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#C8925A]">
                            <Bell className="h-3 w-3" />
                            <span>Webhook Alerts Active</span>
                          </span>
                          <span className="font-mono text-[11px] text-[#8F8E94] truncate block mt-0.5">
                            {details.freelancer_webhook}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {details.deliverable_url && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#09090B] border border-[#C8925A]/35 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="block text-xs font-bold text-[#C8925A] uppercase tracking-wider">
                      Submitted Proof of Work
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#18181D] border border-[#27272F] px-2 py-0.5 text-[10px] font-bold text-[#F4F1EA]">
                      On-Chain Linked
                    </span>
                  </div>
                  {(() => {
                    const safeDeliverable = toSafeExternalUrl(details.deliverable_url);
                    return safeDeliverable ? (
                      <a
                        href={safeDeliverable}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1.5 text-xs font-mono text-[#C8925A] hover:underline break-all font-medium"
                      >
                        <span>{details.deliverable_url}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-xs font-mono text-red-400">
                        Blocked unsafe deliverable link
                      </span>
                    );
                  })()}
                </div>

                <AiVerificationReport
                  deliverableUrl={details.deliverable_url}
                  milestoneTitle={details.title}
                  milestoneBrief={details.brief || undefined}
                  milestoneId={details.id}
                  onRefresh={() => onAuditUpdated?.()}
                />
              </div>
            )}

            {/* Counterparty Scroll Thread & Revision Requests */}
            <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F4F1EA]">
                  <MessageSquare className="h-4 w-4 text-[#C8925A]" />
                  <span>Scroll Council &amp; Revisions ({details.messages.length})</span>
                </span>
                <span className="text-[11px] text-[#8F8E94]">
                  Wallet-signed counterparty messages
                </span>
              </div>

              {details.messages.length > 0 ? (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {details.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${
                        msg.kind === "revision_request"
                          ? "border-red-500/50 bg-[#141418]"
                          : "border-[#27272F] bg-[#141418]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#18181D] border border-[#27272F] px-2 py-0.5 font-bold uppercase text-[#C8925A]">
                            {msg.sender_role === "client" ? "Patron" : "Ronin"}
                          </span>
                          <span className="font-mono text-[#8F8E94]">
                            {shortenAddress(msg.sender, 5)}
                          </span>
                          {msg.kind === "revision_request" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-500/50 bg-[#18181D] px-2 py-0.5 font-bold uppercase text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              Revision Requested
                            </span>
                          )}
                        </div>
                        <span className="text-[#8F8E94]">{formatDate(msg.created_at)}</span>
                      </div>
                      <p className="text-xs text-[#F4F1EA] leading-relaxed whitespace-pre-wrap">
                        {msg.body}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#8F8E94] rounded-lg border border-dashed border-[#27272F] p-3 text-center">
                  No counterparty notes or revision requests yet.
                </p>
              )}

              {isParty && (
                <form onSubmit={handlePostMessage} className="space-y-2.5 pt-2 border-t border-[#18181D]">
                  {msgError && (
                    <div className="rounded-lg border border-red-500/45 bg-[#18181D] p-2 text-xs text-red-300">
                      {msgError}
                    </div>
                  )}

                  {isPatron && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setMsgKind("comment")}
                        className={`rounded-full px-3 py-1 font-bold uppercase tracking-wider border transition-colors ${
                          msgKind === "comment"
                            ? "bg-[#C8925A] text-[#09090B] border-[#C8925A]"
                            : "bg-[#141418] text-[#8F8E94] border-[#27272F] hover:text-[#F4F1EA]"
                        }`}
                      >
                        Scroll Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setMsgKind("revision_request")}
                        className={`rounded-full px-3 py-1 font-bold uppercase tracking-wider border transition-colors ${
                          msgKind === "revision_request"
                            ? "bg-red-500/20 text-red-300 border-red-500/60"
                            : "bg-[#141418] text-[#8F8E94] border-[#27272F] hover:text-red-300"
                        }`}
                      >
                        Request Revision
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      placeholder={
                        msgKind === "revision_request"
                          ? "Specify exact changes needed before releasing USDC payment..."
                          : "Write an update, clarification, or handover note..."
                      }
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      className="flex-1 rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSendingMsg}
                      className="katana-btn self-end inline-flex items-center gap-1.5 rounded-full bg-[#C8925A] hover:bg-[#D9A46D] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#09090B] disabled:opacity-50 shrink-0"
                    >
                      {isSendingMsg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>{isSendingMsg ? "Signing..." : "Sign & Send"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div>
              <span className="mb-3 block text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                Malachite BFT On-Chain Timeline
              </span>

              {details.events && details.events.length > 0 ? (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#27272F]">
                  {details.events.map((evt, idx) => (
                    <div key={evt.id || idx} className="relative">
                      <div className="absolute -left-6 top-1.5 h-2.5 w-2.5 rounded-full bg-[#C8925A] ring-4 ring-[#111114]" />
                      <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#F4F1EA]">
                            {evt.event_name}
                          </span>
                          <span className="text-[11px] text-[#C8925A] font-mono">
                            Block #{evt.block_number}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#8F8E94]">
                          <span>{formatDate(evt.timestamp)}</span>
                          <a
                            href={getExplorerTxUrl(evt.tx_hash)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[#C8925A] hover:underline flex items-center gap-1 font-medium"
                          >
                            <span>{shortenAddress(evt.tx_hash, 6)}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-4 text-center text-xs text-[#8F8E94]">
                  No indexed events found yet. The Arc indexer updates continuously.
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
