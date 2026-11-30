import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildProfileAuthorizationMessage,
  recoverProfileSigner,
} from "../src/profileAuth.js";
import {
  buildMilestoneMessageAuthorization,
  recoverMilestoneMessageSigner,
} from "../src/milestoneMessageAuth.js";
import { computeWalletReputation, resolveHonorTier } from "../src/db/reputation.js";
import { dispatchMilestoneWebhook } from "../src/services/webhookNotifier.js";
import { MongoAdapter } from "../src/db/mongoAdapter.js";
import { GigApplicationRecord, GigRecord, MilestoneRecord } from "../src/types.js";

const account = privateKeyToAccount(
  `0x${"33".repeat(32)}` as `0x${string}`
);

class LocalMockCollection {
  public docs: any[] = [];
  async createIndex() {
    return "ok";
  }
  async findOne(filter: any, options?: any) {
    const m = this.docs.find((d) => this.matches(d, filter));
    if (!m) return null;
    const copy = { ...m };
    if (options?.projection?._id === 0) delete copy._id;
    return copy;
  }
  find(filter: any = {}, options?: any) {
    const filtered = this.docs.filter((d) => this.matches(d, filter));
    const cursor: any = {
      _sort: null,
      _limit: null,
      sort(s: any) {
        cursor._sort = s;
        return cursor;
      },
      limit(n: number) {
        cursor._limit = n;
        return cursor;
      },
      async next() {
        const arr = cursor.exec();
        return arr.length ? { ...arr[0] } : null;
      },
      async toArray() {
        return cursor.exec();
      },
      exec() {
        let arr = [...filtered];
        if (cursor._sort) {
          arr.sort((a, b) => {
            for (const [k, dir] of Object.entries(cursor._sort)) {
              if (a[k] !== b[k]) {
                return (dir as number) > 0 ? (a[k] > b[k] ? 1 : -1) : a[k] < b[k] ? 1 : -1;
              }
            }
            return 0;
          });
        }
        if (cursor._limit !== null) arr = arr.slice(0, cursor._limit);
        return arr.map((d) => {
          const copy = { ...d };
          if (options?.projection?._id === 0) delete copy._id;
          return copy;
        });
      },
    };
    return cursor;
  }
  async insertOne(doc: any) {
    this.docs.push({ _id: Math.random().toString(), ...doc });
    return { acknowledged: true };
  }
  async updateOne(filter: any, update: any, options?: any) {
    const idx = this.docs.findIndex((d) => this.matches(d, filter));
    if (idx === -1) {
      if (options?.upsert && update.$set) {
        this.docs.push({ ...update.$set });
      }
      return { acknowledged: true };
    }
    if (update.$set) {
      this.docs[idx] = { ...this.docs[idx], ...update.$set };
    }
    return { acknowledged: true };
  }
  private matches(doc: any, filter: any): boolean {
    if (!filter || Object.keys(filter).length === 0) return true;
    if (Array.isArray(filter.$or)) {
      return filter.$or.some((sub: any) => this.matches(doc, sub));
    }
    return Object.entries(filter).every(([k, v]) => k === "$or" || doc[k] === v);
  }
}

class LocalMockDb {
  private cols = new Map<string, LocalMockCollection>();
  collection(name: string): any {
    if (!this.cols.has(name)) this.cols.set(name, new LocalMockCollection());
    return this.cols.get(name);
  }
}

describe("Dojo Profiles, Reputation, Scroll Messages, and Webhooks", () => {
  test("profileAuth recovers signer and rejects tampered fields", async () => {
    const issuedAt = Date.now();
    const profile = {
      displayName: "Lynx of Arc",
      bio: "Smart contract & UI specialist",
      githubHandle: "lynx-arc",
      skills: ["Solidity", "Next.js"],
      preferredRole: "ronin" as const,
    };

    const message = buildProfileAuthorizationMessage({
      address: account.address,
      issuedAt,
      profile,
    });
    const signature = await account.signMessage({ message });

    const valid = await recoverProfileSigner({
      address: account.address,
      signature,
      issuedAt,
      profile,
    });
    assert.equal(valid?.toLowerCase(), account.address.toLowerCase());

    const tampered = await recoverProfileSigner({
      address: account.address,
      signature,
      issuedAt,
      profile: { ...profile, displayName: "Impostor" },
    });
    assert.notEqual(tampered?.toLowerCase(), account.address.toLowerCase());
  });

  test("milestoneMessageAuth recovers signer and binds kind + body", async () => {
    const issuedAt = Date.now();
    const message = buildMilestoneMessageAuthorization({
      address: account.address,
      milestoneId: 12,
      issuedAt,
      kind: "revision_request",
      body: "Please add edge-case tests for refund timeout.",
    });
    const signature = await account.signMessage({ message });

    const valid = await recoverMilestoneMessageSigner({
      address: account.address,
      signature,
      issuedAt,
      milestoneId: 12,
      kind: "revision_request",
      body: "Please add edge-case tests for refund timeout.",
    });
    assert.equal(valid?.toLowerCase(), account.address.toLowerCase());

    const tampered = await recoverMilestoneMessageSigner({
      address: account.address,
      signature,
      issuedAt,
      milestoneId: 12,
      kind: "comment",
      body: "Please add edge-case tests for refund timeout.",
    });
    assert.notEqual(tampered?.toLowerCase(), account.address.toLowerCase());
  });

  test("computeWalletReputation aggregates 18-dec USDC, AI score, and Dojo rank", () => {
    const addr = "0xaaaa000000000000000000000000000000000001";
    const other = "0xbbbb000000000000000000000000000000000002";

    const milestones: MilestoneRecord[] = [
      {
        id: 1,
        client: other,
        freelancer: addr,
        amount: "1000000000000000000000", // 1000 USDC
        title: "Escrow 1",
        deliverable_url: "https://github.com/org/repo",
        deadline: 9999999999,
        status: "Released",
        created_at: 1000,
        created_tx_hash: "0x1",
        submitted_tx_hash: "0x2",
        released_tx_hash: "0x3",
        refunded_tx_hash: null,
        brief: null,
        invoice_notes: null,
        freelancer_email: null,
        freelancer_webhook: null,
        ai_audit: {
          overallScore: 92,
          grade: "A+",
          status: "PASSED",
          deliverableUrl: "https://github.com/org/repo",
          summary: "Clean build",
          inspectedAt: new Date().toISOString(),
        },
        updated_at: 1005,
      },
      {
        id: 2,
        client: addr,
        freelancer: other,
        amount: "500000000000000000000", // 500 USDC
        title: "Escrow 2",
        deliverable_url: "",
        deadline: 9999999999,
        status: "Funded",
        created_at: 1010,
        created_tx_hash: "0x4",
        submitted_tx_hash: null,
        released_tx_hash: null,
        refunded_tx_hash: null,
        brief: null,
        invoice_notes: null,
        freelancer_email: null,
        freelancer_webhook: null,
        updated_at: 1010,
      },
    ];

    const gigs: GigRecord[] = [
      {
        id: 1,
        client: addr,
        title: "Frontend Polish",
        description: "Polish dojo interface",
        category: "Frontend & UI",
        budget_usdc: "250",
        deadline_days: 5,
        skills: ["React"],
        status: "Open",
        selected_freelancer: null,
        linked_milestone_id: null,
        created_at: 1000,
        updated_at: 1000,
      },
    ];

    const apps: GigApplicationRecord[] = [];
    const rep = computeWalletReputation(addr, milestones, gigs, apps);

    assert.equal(rep.roninCompleted, 1);
    assert.equal(rep.roninEarnedUSDC, "1000");
    assert.equal(rep.patronLockedUSDC, "500");
    assert.equal(rep.patronGigsPosted, 1);
    assert.equal(rep.averageAiScore, 92);
    assert.equal(rep.completionRatePct, 100);
    assert.ok(rep.honorScore >= 100);
    assert.equal(rep.honorTier, resolveHonorTier(rep.honorScore));
  });

  test("MongoAdapter stores messages, profiles, and ranks leaderboard", async () => {
    const mockDb = new LocalMockDb();
    const adapter = new MongoAdapter("mongodb://mock:27017", mockDb as any);
    await adapter.initDb();

    const patron = "0x1111111111111111111111111111111111111111";
    const ronin = "0x2222222222222222222222222222222222222222";

    await adapter.upsertMilestone({
      id: 10,
      client: patron,
      freelancer: ronin,
      amount: "250000000000000000000",
      title: "Audit Escrow",
      deadline: 9999999999,
      status: "Released",
      createdAt: 1000,
      txHash: "0xabc",
    });

    await adapter.addMilestoneMessage({
      milestone_id: 10,
      sender: patron,
      sender_role: "client",
      kind: "revision_request",
      body: "Add unit test coverage for webhook validation.",
    });

    const details = await adapter.getMilestoneById(10);
    assert.ok(details);
    assert.equal(details.messages.length, 1);
    assert.equal(details.messages[0].kind, "revision_request");

    await adapter.upsertWalletProfile(ronin, {
      displayName: "RoninZero",
      githubHandle: "ronin-zero",
      skills: ["Solidity", "TypeScript"],
      preferredRole: "ronin",
    });

    const profile = await adapter.getWalletProfile(ronin);
    assert.equal(profile.profile?.display_name, "RoninZero");
    assert.equal(profile.reputation.roninEarnedUSDC, "250");

    const board = await adapter.getLeaderboard(10);
    assert.equal(board.length, 2);
    assert.equal(board[0].address, ronin);
  });

  test("dispatchMilestoneWebhook blocks SSRF internal targets", async () => {
    assert.equal(
      await dispatchMilestoneWebhook("http://127.0.0.1:9999/hook", {
        event: "PaymentReleased",
        milestoneId: 1,
      }),
      false
    );
    assert.equal(
      await dispatchMilestoneWebhook("http://169.254.169.254/latest/meta-data", {
        event: "WorkSubmitted",
        milestoneId: 1,
      }),
      false
    );
    assert.equal(
      await dispatchMilestoneWebhook("http://localhost:3001/internal", {
        event: "MilestoneCreated",
        milestoneId: 1,
      }),
      false
    );
  });
});
