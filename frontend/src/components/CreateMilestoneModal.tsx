"use client";

import React, { useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useSignMessage,
} from "wagmi";
import { parseUnits, isAddress, decodeEventLog } from "viem";
import {
  X,
  PlusCircle,
  Calendar,
  DollarSign,
  User,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle,
  ExternalLink,
  ShieldAlert,
  Mic,
  MicOff,
  Sparkles,
} from "lucide-react";
import {
  ESCROW_CONTRACT_ADDRESS,
  ARC_MILESTONE_ESCROW_ABI,
} from "../config/contracts";
import {
  buildMetadataAuthorizationMessage,
  saveMilestoneMetadata,
  buildGigAuthorizationMessage,
  linkGigToMilestone,
} from "../lib/api";
import { EscrowPrefill } from "../types";
import { getExplorerTxUrl } from "../lib/utils";
import { dojoSfx } from "../lib/dojoSfx";

interface CreateMilestoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  prefill?: EscrowPrefill | null;
}

function toLocalDateTimeInput(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export function CreateMilestoneModal({
  isOpen,
  onClose,
  onSuccess,
  prefill,
}: CreateMilestoneModalProps) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();

  const [freelancer, setFreelancer] = useState("");
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [invoiceNotes, setInvoiceNotes] = useState("");
  const [freelancerWebhook, setFreelancerWebhook] = useState("");
  const [showAdvancedNotes, setShowAdvancedNotes] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 7 * 86_400_000))
  );
  const [amountUSDC, setAmountUSDC] = useState("100");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const [metadataSaved, setMetadataSaved] = useState(false);
  const [metadataSaveError, setMetadataSaveError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    id: number;
    txHash: string;
  } | null>(null);

  // Voice Speech-to-Text Input State
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = React.useRef<any>(null);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
      return;
    }

    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError(
        "Voice input is not supported in this browser. Try Chrome, Edge, or Safari."
      );
      return;
    }

    try {
      setSpeechError(null);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let finalChunk = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalChunk += event.results[i][0].transcript;
          }
        }
        if (finalChunk.trim()) {
          setBrief((prev) =>
            prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()
          );
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition error:", event.error);
        if (event.error !== "no-speech") {
          setSpeechError(`Voice input error: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error("Speech recognition start failed:", err);
      setSpeechError("Could not access microphone.");
      setIsListening(false);
    }
  };

  React.useEffect(() => {
    if (isOpen && prefill) {
      if (prefill.freelancer) setFreelancer(prefill.freelancer);
      if (prefill.title) setTitle(prefill.title);
      if (prefill.brief) setBrief(prefill.brief);
      if (prefill.amountUSDC) setAmountUSDC(prefill.amountUSDC);
      if (prefill.deadlineDays && prefill.deadlineDays > 0) {
        setDeadlineDate(
          toLocalDateTimeInput(
            new Date(Date.now() + prefill.deadlineDays * 86_400_000)
          )
        );
      }
    }
  }, [isOpen, prefill]);

  React.useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  if (!isOpen) return null;

  const saveOffchainMetadata = async (milestoneId: number) => {
    if (!brief.trim() && !invoiceNotes.trim() && !freelancerWebhook.trim()) {
      return;
    }
    if (!address) {
      setMetadataSaveError("Connect wallet to sign and save milestone notes.");
      return;
    }

    try {
      setIsSavingMetadata(true);
      setMetadataSaveError(null);

      const metadata = {
        brief: brief.trim() || undefined,
        invoiceNotes: invoiceNotes.trim() || undefined,
        freelancerWebhook: freelancerWebhook.trim() || undefined,
      };
      const issuedAt = Date.now();
      const message = buildMetadataAuthorizationMessage(
        address,
        milestoneId,
        issuedAt,
        metadata
      );

      const signature = await signMessageAsync({ message });

      await saveMilestoneMetadata(milestoneId, metadata, {
        address,
        issuedAt,
        signature,
      });

      setMetadataSaved(true);
    } catch (saveErr: any) {
      console.warn("Failed to persist off-chain metadata:", saveErr);
      setMetadataSaveError(
        saveErr?.message ||
          "Milestone funded on-chain, but off-chain notes could not be signed/saved."
      );
    } finally {
      setIsSavingMetadata(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMetadataSaveError(null);
    setMetadataSaved(false);

    if (!isConnected || !address) {
      setErrorMsg("Please connect your wallet first.");
      return;
    }

    if (
      !ESCROW_CONTRACT_ADDRESS ||
      ESCROW_CONTRACT_ADDRESS === "0x0000000000000000000000000000000000000000"
    ) {
      setErrorMsg("Escrow contract address is not configured.");
      return;
    }

    if (!isAddress(freelancer)) {
      setErrorMsg("Please enter a valid Ethereum checksum address for the freelancer.");
      return;
    }

    if (freelancer.toLowerCase() === address.toLowerCase()) {
      setErrorMsg("Client address cannot be the same as the freelancer address.");
      return;
    }

    if (!title.trim()) {
      setErrorMsg("Please specify a milestone title.");
      return;
    }

    const deadlineTimestamp = Math.floor(new Date(deadlineDate).getTime() / 1000);
    const currentTimestamp = Math.floor(Date.now() / 1000);
    if (deadlineTimestamp <= currentTimestamp) {
      setErrorMsg("Deadline must be set in the future.");
      return;
    }

    let parsedAmountWei: bigint;
    try {
      // Circle Arc Native USDC uses 18 decimals for native value transfers
      parsedAmountWei = parseUnits(amountUSDC, 18);
      if (parsedAmountWei <= 0n) {
        throw new Error("Amount must be greater than zero.");
      }
    } catch (err: any) {
      setErrorMsg("Invalid USDC amount. Please enter a positive number.");
      return;
    }

    try {
      setIsSubmitting(true);
      dojoSfx.playSlash();

      const hash = await writeContractAsync({
        address: ESCROW_CONTRACT_ADDRESS,
        abi: ARC_MILESTONE_ESCROW_ABI,
        functionName: "createMilestone",
        args: [
          freelancer as `0x${string}`,
          title.trim(),
          BigInt(deadlineTimestamp),
        ],
        value: parsedAmountWei,
      });

      setTxHash(hash);

      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });

        let createdId = 0;
        for (const log of receipt.logs) {
          try {
            const decoded = decodeEventLog({
              abi: ARC_MILESTONE_ESCROW_ABI,
              data: log.data,
              topics: log.topics,
            });
            if (decoded.eventName === "MilestoneCreated") {
              createdId = Number((decoded.args as any).id);
              break;
            }
          } catch {}
        }

        if (createdId === 0) {
          try {
            const count = await publicClient.readContract({
              address: ESCROW_CONTRACT_ADDRESS,
              abi: ARC_MILESTONE_ESCROW_ABI,
              functionName: "getMilestonesCount",
            });
            createdId = Number(count) - 1;
          } catch {}
        }

        await saveOffchainMetadata(createdId);

        if (prefill?.gigId && createdId > 0 && address) {
          try {
            const issuedAt = Date.now();
            const message = buildGigAuthorizationMessage({
              action: "link-milestone",
              address,
              issuedAt,
              gigId: prefill.gigId,
              targetId: createdId,
            });
            const signature = await signMessageAsync({ message });
            await linkGigToMilestone(prefill.gigId, createdId, {
              address,
              issuedAt,
              signature,
            });
          } catch (linkErr) {
            console.warn("Escrow created, but failed to link gig record:", linkErr);
          }
        }

        dojoSfx.playGong(false);
        setSuccessInfo({ id: createdId, txHash: hash });
        onSuccess();
      }
    } catch (err: any) {
      console.error("Contract call error:", err);
      setErrorMsg(
        err?.shortMessage ||
          err?.message ||
          "Transaction was rejected or failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    stopListening();
    setFreelancer("");
    setTitle("");
    setBrief("");
    setInvoiceNotes("");
    setFreelancerWebhook("");
    setShowAdvancedNotes(false);
    setAmountUSDC("100");
    setDeadlineDate(
      toLocalDateTimeInput(new Date(Date.now() + 7 * 86_400_000))
    );
    setErrorMsg(null);
    setMetadataSaveError(null);
    setMetadataSaved(false);
    setTxHash(null);
    setSuccessInfo(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto dojo-card p-6 sm:p-8 text-[#F4F1EA]">
        <div className="flex items-center justify-between border-b border-[#27272F] pb-4">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C8925A]/15 border border-[#C8925A]/35 text-[#C8925A]">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#F4F1EA]">
                Create Milestone Escrow
              </h2>
              <p className="text-xs text-[#8F8E94]">
                Lock native USDC on Arc Testnet • Instant payout upon approval
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            className="rounded-full p-2 text-[#8F8E94] hover:bg-[#1C1C22] hover:text-[#F4F1EA] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {successInfo ? (
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#C8925A]/15 text-[#C8925A] border border-[#C8925A]/40">
              <CheckCircle className="h-8 w-8" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                Escrow Funded On-Chain!
              </h3>
              <p className="text-sm text-[#8F8E94] mt-1">
                Scroll #{successInfo.id} has been locked on Circle Arc Testnet.
              </p>
            </div>

            {metadataSaved && (
              <p className="text-sm text-[#C8925A] font-medium" role="status">
                Project scope &amp; notes were signed and saved.
              </p>
            )}
            {metadataSaveError && (
              <div className="space-y-3" role="alert">
                <p className="text-sm text-[#C8925A]">{metadataSaveError}</p>
                <button
                  type="button"
                  onClick={() => saveOffchainMetadata(successInfo.id)}
                  disabled={isSavingMetadata}
                  className="rounded-full border border-[#27272F] bg-[#18181D] px-4 py-2 text-sm text-[#F4F1EA] hover:border-[#C8925A]/50 disabled:opacity-50"
                >
                  {isSavingMetadata ? "Waiting for wallet..." : "Sign and retry saving notes"}
                </button>
              </div>
            )}

            <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3 text-xs font-mono text-[#F4F1EA] flex items-center justify-between">
              <span className="truncate max-w-[280px]">Tx: {successInfo.txHash}</span>
              <a
                href={getExplorerTxUrl(successInfo.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C8925A] hover:underline flex items-center gap-1 font-sans font-semibold"
              >
                Arc Explorer <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <button
              onClick={handleResetAndClose}
              className="katana-btn w-full rounded-full bg-[#C8925A] hover:bg-[#D9A46D] py-3 text-sm font-bold uppercase tracking-wider text-[#09090B] transition-colors"
            >
              Back to Dojo
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {errorMsg && (
              <div className="rounded-xl bg-[#18181D] border border-red-500/45 p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                <User className="h-3.5 w-3.5 text-[#C8925A]" />
                Ronin (Freelancer) Wallet Address
              </label>
              <input
                type="text"
                placeholder="0x..."
                value={freelancer}
                onChange={(e) => setFreelancer(e.target.value.trim())}
                required
                className="w-full rounded-xl border border-[#27272F] bg-[#09090B] px-4 py-2.5 text-sm font-mono text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                <FileText className="h-3.5 w-3.5 text-[#C8925A]" />
                Milestone Title
              </label>
              <input
                type="text"
                placeholder="e.g. Website redesign & smart contract audit"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-[#27272F] bg-[#09090B] px-4 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                  <DollarSign className="h-3.5 w-3.5 text-[#C8925A]" />
                  Amount (Native USDC)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="0.000000000000000001"
                    placeholder="100.00"
                    value={amountUSDC}
                    onChange={(e) => setAmountUSDC(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#27272F] bg-[#09090B] pl-4 pr-16 py-2.5 text-sm font-mono text-[#C8925A] font-bold placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none transition-colors"
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs font-bold text-[#C8925A] bg-[#18181D] border border-[#27272F] px-2 py-0.5 rounded-md">
                    USDC
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                  <Calendar className="h-3.5 w-3.5 text-[#C8925A]" />
                  Deadline
                </label>
                <input
                  type="datetime-local"
                  min={toLocalDateTimeInput(new Date())}
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#27272F] bg-[#09090B] px-4 py-2.5 text-sm font-mono text-[#F4F1EA] focus:border-[#C8925A] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-bold text-[#8F8E94] uppercase tracking-wider">
                  Acceptance Scope (Used by AI Oracle)
                </label>
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    isListening
                      ? "bg-[#C8925A] text-[#09090B]"
                      : "bg-[#18181D] border border-[#27272F] text-[#C8925A] hover:border-[#C8925A]"
                  }`}
                  title={isListening ? "Click to stop listening" : "Click to dictate notes with your voice"}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      <span>Listening...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      <span>Dictate Scope</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative">
                <textarea
                  rows={3}
                  placeholder="Include specifications, deliverables checklist, or GitHub issue link..."
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  className={`w-full rounded-xl border bg-[#09090B] px-4 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#68676E] focus:outline-none transition-colors resize-none ${
                    isListening
                      ? "border-[#C8925A]"
                      : "border-[#27272F] focus:border-[#C8925A]"
                  }`}
                />
                {isListening && (
                  <div className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-[#18181D] border border-[#C8925A]/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#C8925A] pointer-events-none">
                    <span className="h-2 w-2 rounded-full bg-[#C8925A] animate-ping" />
                    Recording...
                  </div>
                )}
              </div>

              {speechError && (
                <p className="mt-1 text-[11px] text-red-400 font-medium">{speechError}</p>
              )}
            </div>

            <div className="rounded-xl border border-[#27272F] bg-[#09090B] p-3.5 space-y-3">
              <button
                type="button"
                onClick={() => setShowAdvancedNotes((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-[#8F8E94] hover:text-[#C8925A] transition-colors"
              >
                <span>Optional Invoice Notes &amp; Webhook Alerts</span>
                <span className="text-[#C8925A]">{showAdvancedNotes ? "Hide" : "Configure"}</span>
              </button>

              {showAdvancedNotes && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#8F8E94] uppercase tracking-wider">
                      Invoice / Receipt Notes
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. PO-2026-04 · Design & Contract Milestone"
                      value={invoiceNotes}
                      onChange={(e) => setInvoiceNotes(e.target.value)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#8F8E94] uppercase tracking-wider">
                      Webhook URL (HTTPS Alert)
                    </label>
                    <input
                      type="url"
                      placeholder="https://discord.com/api/webhooks/..."
                      value={freelancerWebhook}
                      onChange={(e) => setFreelancerWebhook(e.target.value)}
                      className="w-full rounded-xl border border-[#27272F] bg-[#141418] px-3.5 py-2 text-xs font-mono text-[#F4F1EA] placeholder:text-[#68676E] focus:border-[#C8925A] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#27272F] bg-[#141418] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-xs text-[#C8925A] uppercase tracking-wider">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Deliverable Oracle Active</span>
                </div>
                <span className="rounded-full bg-[#18181D] px-2.5 py-0.5 text-[10px] font-bold text-[#F4F1EA] border border-[#27272F]">
                  Live Repo Audit
                </span>
              </div>
              <p className="text-[11px] text-[#8F8E94] leading-relaxed">
                When work is submitted, the AI Oracle inspects live code, test suites &amp; scope alignment against your brief before payout.
              </p>
            </div>

            <div className="rounded-xl bg-[#09090B] border border-[#27272F] p-3.5 text-xs text-[#8F8E94] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#C8925A]" />
                <span>Circle Arc Native USDC Vault</span>
              </div>
              <p>
                Sent via <code className="text-[#C8925A] font-mono">msg.value</code> (18 decimals). Gas fee:{" "}
                <span className="text-[#C8925A] font-mono font-semibold">~$0.01 USDC</span>.
              </p>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={handleResetAndClose}
                disabled={isSubmitting}
                className="rounded-full border border-[#27272F] bg-[#18181D] px-5 py-2.5 text-sm font-semibold text-[#8F8E94] hover:text-[#F4F1EA] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="katana-btn flex min-h-10 items-center gap-2 rounded-full bg-[#C8925A] hover:bg-[#D9A46D] px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-[#09090B] transition-colors active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sealing Vault...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4" />
                    <span>Fund &amp; Lock {amountUSDC} USDC</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
