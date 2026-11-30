import { Router, Request, Response } from "express";
import {
  getMilestones,
  getMilestoneById,
  updateMetadata,
  calculateStats,
  saveMilestoneAudit,
  addMilestoneMessage,
} from "../db.js";
import { recoverMetadataSigner } from "../metadataAuth.js";
import { recoverMilestoneMessageSigner } from "../milestoneMessageAuth.js";
import { isAddress } from "viem";
import { inspectDeliverable } from "../services/aiVerifier.js";
import { assertSafePublicUrl } from "../utils/urlGuard.js";
import { dispatchMilestoneWebhook } from "../services/webhookNotifier.js";
import { createRateLimiter } from "../middleware/security.js";
import { MilestoneMessageKind } from "../types.js";

const router = Router();

const verifyLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: "Too many AI deliverable audits. Please wait a minute before retrying.",
});

const metadataLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  message: "Too many metadata updates. Please slow down.",
});

/**
 * GET /api/milestones
 * Query params: ?address=0x... (optional)
 * Returns filtered milestones and aggregated financial stats (locked, paid, earned).
 */
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const address = req.query.address as string | undefined;

    const milestones = await getMilestones(address);
    const stats = await calculateStats(address);

    res.json({
      success: true,
      data: {
        milestones,
        stats,
      },
    });
  } catch (err: any) {
    console.error("Error in GET /api/milestones:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Internal server error",
    });
  }
});

/**
 * GET /api/milestones/:id
 * Fetches milestone timeline, off-chain notes, and Arc Explorer links.
 */
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = parseInt(rawId, 10);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: "Invalid milestone ID" });
      return;
    }

    const milestone = await getMilestoneById(id);
    if (!milestone) {
      res.status(404).json({ success: false, error: "Milestone not found" });
      return;
    }

    // Append explorer links for convenience
    const explorerBase = "https://explorer.testnet.arc.io/tx";
    const enhancedEvents = milestone.events.map((e) => ({
      ...e,
      explorerUrl: `${explorerBase}/${e.tx_hash}`,
    }));

    res.json({
      success: true,
      data: {
        ...milestone,
        events: enhancedEvents,
        explorerLinks: {
          createdTx: milestone.created_tx_hash
            ? `${explorerBase}/${milestone.created_tx_hash}`
            : null,
          submittedTx: milestone.submitted_tx_hash
            ? `${explorerBase}/${milestone.submitted_tx_hash}`
            : null,
          releasedTx: milestone.released_tx_hash
            ? `${explorerBase}/${milestone.released_tx_hash}`
            : null,
          refundedTx: milestone.refunded_tx_hash
            ? `${explorerBase}/${milestone.refunded_tx_hash}`
            : null,
        },
      },
    });
  } catch (err: any) {
    console.error("Error in GET /api/milestones/:id:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Internal server error",
    });
  }
});

/**
 * POST /api/milestones/:id/metadata
 * Stores off-chain project briefs, invoice notes, or freelancer email/webhook preferences.
 */
router.post("/:id/metadata", metadataLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: "A JSON object is required" });
      return;
    }

    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = parseInt(rawId, 10);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: "Invalid milestone ID" });
      return;
    }

    const {
      brief,
      invoiceNotes,
      freelancerEmail,
      freelancerWebhook,
      address,
      signature,
      issuedAt,
    } = req.body;

    const metadata = { brief, invoiceNotes, freelancerEmail, freelancerWebhook };
    const maxLengths: Record<keyof typeof metadata, number> = {
      brief: 10_000,
      invoiceNotes: 10_000,
      freelancerEmail: 320,
      freelancerWebhook: 2_048,
    };
    for (const [field, value] of Object.entries(metadata)) {
      if (
        value !== undefined &&
        (typeof value !== "string" ||
          value.length > maxLengths[field as keyof typeof metadata])
      ) {
        res.status(400).json({
          success: false,
          error: `Invalid ${field} value`,
        });
        return;
      }
    }

    if (typeof freelancerWebhook === "string" && freelancerWebhook.trim()) {
      try {
        const parsedWebhook = new URL(freelancerWebhook.trim());
        await assertSafePublicUrl(parsedWebhook);
      } catch (webhookErr: any) {
        res.status(400).json({
          success: false,
          error: webhookErr?.message || "Invalid or unsafe webhook URL",
        });
        return;
      }
    }

    const milestone = await getMilestoneById(id);
    if (!milestone) {
      res.status(404).json({
        success: false,
        error: "Milestone not found to attach metadata",
      });
      return;
    }

    if (typeof address !== "string" || !isAddress(address)) {
      res.status(400).json({
        success: false,
        error: "A valid signing wallet address is required",
      });
      return;
    }

    const signer = await recoverMetadataSigner({
      address,
      signature,
      issuedAt,
      milestoneId: id,
      metadata,
    });
    const normalizedAddress = address.toLowerCase();
    const isMilestoneParty =
      milestone.client === normalizedAddress ||
      milestone.freelancer === normalizedAddress;

    if (!signer || signer.toLowerCase() !== normalizedAddress || !isMilestoneParty) {
      res.status(401).json({
        success: false,
        error: "A recent signature from a milestone party is required",
      });
      return;
    }

    const updated = await updateMetadata(id, metadata);
    res.json({
      success: true,
      message: "Milestone metadata saved successfully",
      data: updated,
    });
  } catch (err: any) {
    console.error("Error in POST /api/milestones/:id/metadata:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Internal server error",
    });
  }
});

/**
 * POST /api/milestones/verify
 * Public deliverable inspection endpoint (pre-submission check)
 */
router.post("/verify", verifyLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { deliverableUrl, title, brief, forceRefresh } = req.body;
    if (!deliverableUrl || typeof deliverableUrl !== "string") {
      res.status(400).json({ success: false, error: "A deliverable URL is required" });
      return;
    }

    const report = await inspectDeliverable({
      deliverableUrl,
      title,
      brief,
      forceRefresh: Boolean(forceRefresh),
    });
    res.json({
      success: true,
      data: report,
    });
  } catch (err: any) {
    console.error("Error in POST /api/milestones/verify:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Verification inspection failed",
    });
  }
});

/**
 * POST /api/milestones/:id/verify
 * Audits a specific milestone's submitted deliverable and generates a verifiable audit report
 */
router.post("/:id/verify", verifyLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = parseInt(rawId, 10);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: "Invalid milestone ID" });
      return;
    }

    const milestone = await getMilestoneById(id);
    if (!milestone) {
      res.status(404).json({ success: false, error: "Milestone not found" });
      return;
    }

    const deliverableUrl = req.body?.deliverableUrl || milestone.deliverable_url;
    if (!deliverableUrl) {
      res.status(400).json({
        success: false,
        error: "No deliverable URL has been submitted for this milestone",
      });
      return;
    }

    const report = await inspectDeliverable({
      deliverableUrl,
      title: milestone.title,
      brief: milestone.brief || undefined,
      milestoneId: id,
      forceRefresh: Boolean(req.body?.forceRefresh),
    });

    // Persist audit summary on the milestone so dashboard cards show real verified status
    try {
      await saveMilestoneAudit(id, {
        overallScore: report.overallScore,
        grade: report.grade,
        status: report.status,
        deliverableUrl: report.deliverableUrl,
        summary: report.summary,
        aiEngine: report.metadata.aiEngine,
        inspectedAt: report.metadata.inspectedAt,
      });
    } catch (saveErr) {
      console.warn(`Unable to persist AI audit summary for milestone #${id}:`, saveErr);
    }

    if (milestone.freelancer_webhook) {
      void dispatchMilestoneWebhook(milestone.freelancer_webhook, {
        event: "AiAuditCompleted",
        milestoneId: id,
        title: milestone.title,
        status: milestone.status,
        amount: milestone.amount,
        deliverableUrl: report.deliverableUrl,
        summary: `${report.status} (${report.overallScore}/100, Grade ${report.grade}) — ${report.summary}`.slice(0, 280),
      });
    }

    res.json({
      success: true,
      data: report,
    });
  } catch (err: any) {
    console.error("Error in POST /api/milestones/:id/verify:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Milestone verification audit failed",
    });
  }
});

/**
 * POST /api/milestones/:id/messages
 * Appends a wallet-signed counterparty message or revision request to a milestone scroll.
 */
router.post("/:id/messages", metadataLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: "A JSON object is required" });
      return;
    }

    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = parseInt(rawId, 10);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: "Invalid milestone ID" });
      return;
    }

    const { kind, body, address, signature, issuedAt } = req.body;
    const validKinds: MilestoneMessageKind[] = ["comment", "revision_request"];
    if (!validKinds.includes(kind)) {
      res.status(400).json({
        success: false,
        error: "Message kind must be 'comment' or 'revision_request'",
      });
      return;
    }

    if (typeof body !== "string" || body.trim().length < 2 || body.trim().length > 2000) {
      res.status(400).json({
        success: false,
        error: "Message must be 2–2000 characters",
      });
      return;
    }

    if (typeof address !== "string" || !isAddress(address)) {
      res.status(400).json({
        success: false,
        error: "A valid signing wallet address is required",
      });
      return;
    }

    const milestone = await getMilestoneById(id);
    if (!milestone) {
      res.status(404).json({ success: false, error: "Milestone not found" });
      return;
    }

    const normalizedAddress = address.toLowerCase();
    const isClient = milestone.client.toLowerCase() === normalizedAddress;
    const isFreelancer = milestone.freelancer.toLowerCase() === normalizedAddress;

    if (!isClient && !isFreelancer) {
      res.status(403).json({
        success: false,
        error: "Only the milestone Patron or Ronin can post scroll messages",
      });
      return;
    }

    if (kind === "revision_request" && !isClient) {
      res.status(403).json({
        success: false,
        error: "Only the milestone Patron can issue a formal revision request",
      });
      return;
    }

    const trimmedBody = body.trim();
    const signer = await recoverMilestoneMessageSigner({
      address,
      signature,
      issuedAt,
      milestoneId: id,
      kind,
      body: trimmedBody,
    });

    if (!signer || signer.toLowerCase() !== normalizedAddress) {
      res.status(401).json({
        success: false,
        error: "A recent wallet signature from the sender is required",
      });
      return;
    }

    const message = await addMilestoneMessage({
      milestone_id: id,
      sender: normalizedAddress,
      sender_role: isClient ? "client" : "freelancer",
      kind,
      body: trimmedBody,
    });

    if (milestone.freelancer_webhook) {
      void dispatchMilestoneWebhook(milestone.freelancer_webhook, {
        event: kind === "revision_request" ? "RevisionRequested" : "MessagePosted",
        milestoneId: id,
        title: milestone.title,
        status: milestone.status,
        amount: milestone.amount,
        sender: normalizedAddress,
        summary: trimmedBody.slice(0, 240),
      });
    }

    res.status(201).json({
      success: true,
      data: message,
    });
  } catch (err: any) {
    console.error("Error in POST /api/milestones/:id/messages:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Failed to save milestone message",
    });
  }
});

export default router;
