import { assertSafePublicUrl } from "../utils/urlGuard.js";

export type WebhookEventName =
  | "MilestoneCreated"
  | "WorkSubmitted"
  | "PaymentReleased"
  | "ClientRefunded"
  | "AiAuditCompleted"
  | "RevisionRequested"
  | "MessagePosted";

export interface MilestoneWebhookPayload {
  app: "ArcPay";
  chainId: 5042002;
  event: WebhookEventName;
  milestoneId: number;
  title?: string;
  status?: string;
  amount?: string;
  txHash?: string;
  deliverableUrl?: string;
  summary?: string;
  sender?: string;
  timestamp: string;
}

const WEBHOOK_TIMEOUT_MS = 5000;

/**
 * Sends a non-blocking, SSRF-protected JSON webhook alert for a milestone lifecycle event.
 * Disables automatic redirects to prevent SSRF bypass via 3xx responses.
 */
export async function dispatchMilestoneWebhook(
  webhookUrl: string | null | undefined,
  payload: Omit<MilestoneWebhookPayload, "app" | "chainId" | "timestamp">
): Promise<boolean> {
  if (!webhookUrl || typeof webhookUrl !== "string") {
    return false;
  }

  const trimmed = webhookUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    await assertSafePublicUrl(parsed);

    const body: MilestoneWebhookPayload = {
      app: "ArcPay",
      chainId: 5042002,
      timestamp: new Date().toISOString(),
      ...payload,
    };

    const res = await fetch(parsed.toString(), {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "ArcPay-Webhook-Dispatcher/1.0",
        "X-ArcPay-Event": payload.event,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });

    if (!res.ok) {
      console.warn(
        `[Webhook] Target returned HTTP ${res.status} for Milestone #${payload.milestoneId} (${payload.event})`
      );
      return false;
    }

    return true;
  } catch (err: any) {
    console.warn(
      `[Webhook] Failed delivering ${payload.event} for Milestone #${payload.milestoneId}:`,
      err?.message || err
    );
    return false;
  }
}
