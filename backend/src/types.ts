export type MilestoneStatus =
  | "Funded"
  | "Submitted"
  | "Released"
  | "Disputed"
  | "Refunded";

export interface MilestoneAiAuditSummary {
  overallScore: number;
  grade: "A+" | "A" | "B" | "C" | "F";
  status: "PASSED" | "REVIEW_RECOMMENDED" | "FAILED";
  deliverableUrl: string;
  summary: string;
  aiEngine?: string;
  inspectedAt: string;
}

export interface PlatformAnalytics {
  uniqueWallets: number;
  uniqueClients: number;
  uniqueFreelancers: number;
  totalMilestones: number;
  activeMilestones: number;
  completedMilestones: number;
  totalLockedUSDC: string;
  totalPaidOutUSDC: string;
  totalGigs: number;
  openGigs: number;
  totalProposals: number;
  auditsCompleted: number;
  auditsFailed: number;
  generatedAt: string;
}

export interface MilestoneRecord {
  id: number;
  client: string;
  freelancer: string;
  amount: string; // Stored as wei / 18 decimals string
  title: string;
  deliverable_url: string;
  deadline: number;
  status: MilestoneStatus;
  created_at: number;
  created_tx_hash: string | null;
  submitted_tx_hash: string | null;
  released_tx_hash: string | null;
  refunded_tx_hash: string | null;
  brief: string | null;
  invoice_notes: string | null;
  freelancer_email: string | null;
  freelancer_webhook: string | null;
  ai_audit?: MilestoneAiAuditSummary | null;
  updated_at: number;
}

export interface MilestoneEventRecord {
  id: number;
  milestone_id: number;
  event_name: string;
  tx_hash: string;
  block_number: number;
  timestamp: number;
  payload: string;
}

export interface MilestoneMetadataInput {
  brief?: string;
  invoiceNotes?: string;
  freelancerEmail?: string;
  freelancerWebhook?: string;
}

export interface MilestoneStats {
  totalLockedUSDC: string; // 18-decimal sum formatted
  totalPaidOutUSDC: string; // 18-decimal sum formatted
  totalEarnedUSDC: string; // 18-decimal sum formatted
  totalRefundedUSDC: string; // 18-decimal sum formatted
  totalMilestones: number;
  activeMilestones: number;
  completedMilestones: number;
  refundedMilestones: number;
}

export type GigStatus = "Open" | "Assigned" | "Closed";

export type GigCategory =
  | "Smart Contracts"
  | "Frontend & UI"
  | "Full-Stack"
  | "Security Audit"
  | "Design"
  | "Other";

export type GigApplicationStatus = "Pending" | "Accepted" | "Rejected";

export interface GigApplicationRecord {
  id: number;
  gig_id: number;
  freelancer: string;
  pitch: string;
  portfolio_url: string | null;
  proposed_usdc: string | null;
  status: GigApplicationStatus;
  created_at: number;
}

export interface GigRecord {
  id: number;
  client: string;
  title: string;
  description: string;
  category: GigCategory;
  budget_usdc: string;
  deadline_days: number;
  skills: string[];
  status: GigStatus;
  selected_freelancer: string | null;
  linked_milestone_id: number | null;
  created_at: number;
  updated_at: number;
}

export interface EnrichedGig extends GigRecord {
  applications_count: number;
  applications: GigApplicationRecord[];
}

export type MilestoneMessageKind = "comment" | "revision_request";

export interface MilestoneMessageRecord {
  id: number;
  milestone_id: number;
  sender: string;
  sender_role: "client" | "freelancer";
  kind: MilestoneMessageKind;
  body: string;
  created_at: number;
}

export type DojoPreferredRole = "patron" | "ronin" | "both";
export type DojoHonorTier =
  | "Initiate"
  | "Apprentice"
  | "Blademaster"
  | "Shadow Master"
  | "Shogun";

export interface DojoProfileInput {
  displayName?: string;
  bio?: string;
  githubHandle?: string;
  websiteUrl?: string;
  skills?: string[];
  preferredRole?: DojoPreferredRole;
}

export interface DojoProfileRecord {
  address: string;
  display_name: string | null;
  bio: string | null;
  github_handle: string | null;
  website_url: string | null;
  skills: string[];
  preferred_role: DojoPreferredRole;
  created_at: number;
  updated_at: number;
}

export interface WalletReputationStats {
  patronMilestones: number;
  patronCompleted: number;
  patronLockedUSDC: string;
  patronPaidOutUSDC: string;
  patronGigsPosted: number;
  roninMilestones: number;
  roninCompleted: number;
  roninRefunded: number;
  roninActiveUSDC: string;
  roninEarnedUSDC: string;
  roninApplications: number;
  roninAcceptedApplications: number;
  averageAiScore: number | null;
  auditedDeliveries: number;
  completionRatePct: number;
  honorScore: number;
  honorTier: DojoHonorTier;
}

export interface EnrichedWalletProfile {
  address: string;
  profile: DojoProfileRecord | null;
  reputation: WalletReputationStats;
  recentMilestones: MilestoneRecord[];
}

export interface LeaderboardEntry {
  address: string;
  display_name: string | null;
  github_handle: string | null;
  preferred_role: DojoPreferredRole;
  skills: string[];
  honorTier: DojoHonorTier;
  honorScore: number;
  completedMilestones: number;
  totalVolumeUSDC: string;
  averageAiScore: number | null;
}
