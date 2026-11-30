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

export interface Milestone {
  id: number;
  client: string;
  freelancer: string;
  amount: string; // 18-decimal string
  title: string;
  deliverable_url: string;
  deadline: number;
  status: MilestoneStatus;
  created_at: number;
  created_tx_hash: string | null;
  submitted_tx_hash: string | null;
  released_tx_hash: string | null;
  refunded_tx_hash: string | null;
  brief?: string | null;
  invoice_notes?: string | null;
  freelancer_email?: string | null;
  freelancer_webhook?: string | null;
  ai_audit?: MilestoneAiAuditSummary | null;
  updated_at?: number;
}

export interface MilestoneEvent {
  id: number;
  milestone_id: number;
  event_name: string;
  tx_hash: string;
  block_number: number;
  timestamp: number;
  payload: any;
  explorerUrl?: string;
}

export interface MilestoneStats {
  totalLockedUSDC: string;
  totalPaidOutUSDC: string;
  totalEarnedUSDC: string;
  totalRefundedUSDC: string;
  totalMilestones: number;
  activeMilestones: number;
  completedMilestones: number;
  refundedMilestones: number;
}

export type RoleFilter = "all" | "client" | "freelancer";
export type StatusFilter = "all" | "Funded" | "Submitted" | "Released" | "Refunded";

export interface VerificationCheck {
  id: string;
  name: string;
  status: "passed" | "warning" | "failed";
  score: number;
  detail: string;
}

export interface VerificationAuditReport {
  milestoneId?: number;
  deliverableUrl: string;
  deliverableType: "github_pr" | "github_repo" | "figma" | "ipfs" | "deployment" | "generic_url";
  overallScore: number;
  grade: "A+" | "A" | "B" | "C" | "F";
  status: "PASSED" | "REVIEW_RECOMMENDED" | "FAILED";
  recommendation: "SAFE_TO_RELEASE" | "SATISFACTORY" | "MANUAL_REVIEW_REQUIRED";
  summary: string;
  checks: VerificationCheck[];
  metadata: {
    targetMilestone?: string;
    filesInspected?: number;
    testsDetected?: boolean;
    securityFlags?: number;
    inspectedAt: string;
    oracleSignature?: string;
    aiEngine?: string;
    llmConfigured?: boolean;
  };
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

export interface GigApplication {
  id: number;
  gig_id: number;
  freelancer: string;
  pitch: string;
  portfolio_url: string | null;
  proposed_usdc: string | null;
  status: GigApplicationStatus;
  created_at: number;
}

export interface Gig {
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
  applications_count: number;
  applications: GigApplication[];
}

export interface EscrowPrefill {
  gigId?: number;
  freelancer?: string;
  title?: string;
  brief?: string;
  amountUSDC?: string;
  deadlineDays?: number;
}

export type MilestoneMessageKind = "comment" | "revision_request";

export interface MilestoneMessage {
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

export interface DojoProfile {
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
  profile: DojoProfile | null;
  reputation: WalletReputationStats;
  recentMilestones: Milestone[];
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
