import { Router, Request, Response } from "express";
import { isAddress } from "viem";
import {
  getLeaderboard,
  getWalletProfile,
  upsertWalletProfile,
} from "../db.js";
import { recoverProfileSigner } from "../profileAuth.js";
import { DojoPreferredRole } from "../types.js";
import { assertSafePublicUrl } from "../utils/urlGuard.js";
import { createRateLimiter } from "../middleware/security.js";

const router = Router();

const profileWriteLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: "Too many profile updates. Please slow down.",
});

const VALID_ROLES: DojoPreferredRole[] = ["patron", "ronin", "both"];

/**
 * GET /api/profiles/leaderboard
 * Returns ranked wallets by Shadow Dojo Honor Score and verified on-chain volume.
 */
router.get("/leaderboard", async (req: Request, res: Response): Promise<void> => {
  try {
    const rawLimit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 20;
    const entries = await getLeaderboard(limit);
    res.json({ success: true, data: { leaderboard: entries } });
  } catch (err: any) {
    console.error("Error in GET /api/profiles/leaderboard:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Failed to compute Dojo leaderboard",
    });
  }
});

/**
 * GET /api/profiles/:address
 * Returns wallet-level reputation stats and customizable Dojo profile.
 */
router.get("/:address", async (req: Request, res: Response): Promise<void> => {
  try {
    const rawAddr = Array.isArray(req.params.address)
      ? req.params.address[0]
      : req.params.address;
    if (!rawAddr || !isAddress(rawAddr)) {
      res.status(400).json({ success: false, error: "Invalid wallet address" });
      return;
    }

    const profile = await getWalletProfile(rawAddr);
    res.json({ success: true, data: profile });
  } catch (err: any) {
    console.error("Error in GET /api/profiles/:address:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Failed to load Dojo profile",
    });
  }
});

/**
 * POST /api/profiles
 * Saves wallet-signed Dojo identity metadata (display name, bio, GitHub, skills, role).
 */
router.post("/", profileWriteLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: "JSON object required" });
      return;
    }

    const {
      displayName,
      bio,
      githubHandle,
      websiteUrl,
      skills,
      preferredRole,
      address,
      signature,
      issuedAt,
    } = req.body;

    if (typeof address !== "string" || !isAddress(address)) {
      res.status(400).json({ success: false, error: "Valid wallet address required" });
      return;
    }

    if (displayName !== undefined && (typeof displayName !== "string" || displayName.trim().length > 48)) {
      res.status(400).json({ success: false, error: "Display name must be 0–48 characters" });
      return;
    }

    if (bio !== undefined && (typeof bio !== "string" || bio.trim().length > 600)) {
      res.status(400).json({ success: false, error: "Bio must be 0–600 characters" });
      return;
    }

    let cleanGithub: string | undefined;
    if (githubHandle !== undefined) {
      if (typeof githubHandle !== "string") {
        res.status(400).json({ success: false, error: "Invalid GitHub handle" });
        return;
      }
      cleanGithub = githubHandle.trim().replace(/^@/, "");
      if (cleanGithub && !/^[a-zA-Z0-9-]{1,39}$/.test(cleanGithub)) {
        res.status(400).json({
          success: false,
          error: "GitHub handle may only contain alphanumeric characters and hyphens",
        });
        return;
      }
    }

    let cleanWebsite: string | undefined;
    if (websiteUrl !== undefined) {
      if (typeof websiteUrl !== "string" || websiteUrl.trim().length > 300) {
        res.status(400).json({ success: false, error: "Website URL must be under 300 characters" });
        return;
      }
      cleanWebsite = websiteUrl.trim();
      if (cleanWebsite) {
        try {
          const parsed = new URL(cleanWebsite);
          await assertSafePublicUrl(parsed);
        } catch (urlErr: any) {
          res.status(400).json({
            success: false,
            error: urlErr?.message || "Invalid or unsafe website URL",
          });
          return;
        }
      }
    }

    const roleValue: DojoPreferredRole = VALID_ROLES.includes(preferredRole)
      ? preferredRole
      : "both";

    const normalizedSkills = Array.isArray(skills)
      ? Array.from(
          new Set(
            skills
              .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
              .map((s) => s.trim().slice(0, 32))
          )
        ).slice(0, 10)
      : undefined;

    const normalizedInput = {
      displayName: displayName !== undefined ? displayName.trim() : undefined,
      bio: bio !== undefined ? bio.trim() : undefined,
      githubHandle: cleanGithub,
      websiteUrl: cleanWebsite,
      skills: normalizedSkills,
      preferredRole: roleValue,
    };

    const signer = await recoverProfileSigner({
      address,
      signature,
      issuedAt,
      profile: normalizedInput,
    });

    if (!signer || signer.toLowerCase() !== address.toLowerCase()) {
      res.status(401).json({
        success: false,
        error: "Valid wallet signature required to update your Dojo profile",
      });
      return;
    }

    await upsertWalletProfile(address, normalizedInput);
    const enriched = await getWalletProfile(address);

    res.json({
      success: true,
      message: "Dojo warrior profile updated",
      data: enriched,
    });
  } catch (err: any) {
    console.error("Error in POST /api/profiles:", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Failed to save Dojo profile",
    });
  }
});

export default router;
