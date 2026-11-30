import { formatUnits } from "viem";
import {
  DojoHonorTier,
  GigApplicationRecord,
  GigRecord,
  MilestoneRecord,
  WalletReputationStats,
} from "../types.js";

export function resolveHonorTier(score: number): DojoHonorTier {
  if (score >= 250) return "Shogun";
  if (score >= 120) return "Shadow Master";
  if (score >= 50) return "Blademaster";
  if (score >= 15) return "Apprentice";
  return "Initiate";
}

/**
 * Computes tamper-evident on-chain escrow & AI verification reputation stats
 * for a single wallet address across both Patron (client) and Ronin (freelancer) roles.
 */
export function computeWalletReputation(
  rawAddress: string,
  milestones: MilestoneRecord[],
  gigs: GigRecord[],
  applications: GigApplicationRecord[]
): WalletReputationStats {
  const addr = rawAddress.toLowerCase();

  let patronMilestones = 0;
  let patronCompleted = 0;
  let patronLockedWei = 0n;
  let patronPaidOutWei = 0n;

  let roninMilestones = 0;
  let roninCompleted = 0;
  let roninRefunded = 0;
  let roninActiveWei = 0n;
  let roninEarnedWei = 0n;

  let aiScoreSum = 0;
  let auditedDeliveries = 0;

  for (const m of milestones) {
    const amt = BigInt(m.amount || "0");
    const isPatron = m.client.toLowerCase() === addr;
    const isRonin = m.freelancer.toLowerCase() === addr;

    if (isPatron) {
      patronMilestones += 1;
      if (m.status === "Funded" || m.status === "Submitted") {
        patronLockedWei += amt;
      } else if (m.status === "Released") {
        patronCompleted += 1;
        patronPaidOutWei += amt;
      }
    }

    if (isRonin) {
      roninMilestones += 1;
      if (m.status === "Funded" || m.status === "Submitted") {
        roninActiveWei += amt;
      } else if (m.status === "Released") {
        roninCompleted += 1;
        roninEarnedWei += amt;
      } else if (m.status === "Refunded") {
        roninRefunded += 1;
      }

      if (m.ai_audit && typeof m.ai_audit.overallScore === "number") {
        aiScoreSum += m.ai_audit.overallScore;
        auditedDeliveries += 1;
      }
    }
  }

  let patronGigsPosted = 0;
  for (const g of gigs) {
    if (g.client.toLowerCase() === addr) {
      patronGigsPosted += 1;
    }
  }

  let roninApplications = 0;
  let roninAcceptedApplications = 0;
  for (const a of applications) {
    if (a.freelancer.toLowerCase() === addr) {
      roninApplications += 1;
      if (a.status === "Accepted") {
        roninAcceptedApplications += 1;
      }
    }
  }

  const averageAiScore =
    auditedDeliveries > 0 ? Math.round(aiScoreSum / auditedDeliveries) : null;

  const finalizedCount = roninCompleted + roninRefunded + patronCompleted;
  const totalCompleted = roninCompleted + patronCompleted;
  const completionRatePct =
    finalizedCount > 0
      ? Math.round((totalCompleted / finalizedCount) * 100)
      : patronMilestones + roninMilestones > 0
      ? 100
      : 0;

  const paidPlusEarnedUsdc =
    parseFloat(formatUnits(patronPaidOutWei + roninEarnedWei, 18)) || 0;
  const volumePoints = Math.floor(Math.min(paidPlusEarnedUsdc, 5000) / 25);
  const aiPoints = averageAiScore !== null ? Math.round(averageAiScore * 0.4) : 0;

  const rawScore =
    roninCompleted * 25 +
    patronCompleted * 15 +
    patronGigsPosted * 5 +
    roninAcceptedApplications * 10 +
    volumePoints +
    aiPoints -
    roninRefunded * 10;

  const honorScore = Math.max(0, rawScore);

  return {
    patronMilestones,
    patronCompleted,
    patronLockedUSDC: formatUnits(patronLockedWei, 18),
    patronPaidOutUSDC: formatUnits(patronPaidOutWei, 18),
    patronGigsPosted,
    roninMilestones,
    roninCompleted,
    roninRefunded,
    roninActiveUSDC: formatUnits(roninActiveWei, 18),
    roninEarnedUSDC: formatUnits(roninEarnedWei, 18),
    roninApplications,
    roninAcceptedApplications,
    averageAiScore,
    auditedDeliveries,
    completionRatePct,
    honorScore,
    honorTier: resolveHonorTier(honorScore),
  };
}
