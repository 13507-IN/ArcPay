import { Milestone, MilestoneEvent } from "../types";
import { ESCROW_CONTRACT_ADDRESS } from "../config/contracts";
import { formatDate, formatUSDC, toSafeExternalUrl } from "./utils";

type MilestoneReceiptSource = Milestone & {
  events?: MilestoneEvent[];
  explorerLinks?: {
    createdTx: string | null;
    submittedTx: string | null;
    releasedTx: string | null;
    refundedTx: string | null;
  };
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Downloads a structured cryptographic JSON proof file for a milestone escrow.
 */
export function downloadMilestoneReceiptJson(details: MilestoneReceiptSource): void {
  const payload = {
    protocol: "ArcPay",
    network: "Circle Arc Layer-1 Testnet",
    chainId: 5042002,
    escrowContract: ESCROW_CONTRACT_ADDRESS,
    receiptId: `ARCPAY-M#${details.id}`,
    generatedAt: new Date().toISOString(),
    milestone: {
      id: details.id,
      title: details.title,
      status: details.status,
      amountUSDC: formatUSDC(details.amount),
      amountWei: details.amount,
      patronAddress: details.client,
      roninAddress: details.freelancer,
      createdAt: new Date(details.created_at * 1000).toISOString(),
      deadline: new Date(details.deadline * 1000).toISOString(),
      deliverableUrl: details.deliverable_url || null,
      brief: details.brief || null,
      invoiceNotes: details.invoice_notes || null,
      aiAudit: details.ai_audit || null,
      transactions: {
        createdTx: details.created_tx_hash,
        submittedTx: details.submitted_tx_hash,
        releasedTx: details.released_tx_hash,
        refundedTx: details.refunded_tx_hash,
      },
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `arcpay-milestone-${details.id}-receipt.json`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Opens an HTML-escaped, print-ready settlement receipt in a clean isolated tab.
 */
export function openPrintableReceipt(details: MilestoneReceiptSource): void {
  const safeUrl = toSafeExternalUrl(details.deliverable_url);
  const receiptId = `ARCPAY-M#${details.id}`;
  const amountFormatted = `${formatUSDC(details.amount)} USDC`;

  const row = (label: string, value: string, mono = false) =>
    `<div class="row"><span class="label">${escapeHtml(label)}</span><span class="${mono ? "val mono" : "val"}">${escapeHtml(value)}</span></div>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(receiptId)} — ArcPay Settlement Receipt</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; background: #09090B; color: #F4F1EA; font-family: system-ui, -apple-system, sans-serif; }
  .sheet { max-width: 760px; margin: 0 auto; background: #111114; border: 1px solid #27272F; border-radius: 16px; padding: 32px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #27272F; padding-bottom: 20px; margin-bottom: 24px; }
  .brand { font-size: 20px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #F4F1EA; }
  .accent { color: #C8925A; }
  .sub { font-size: 12px; color: #8F8E94; margin-top: 4px; }
  .badge { border: 1px solid #C8925A; color: #C8925A; padding: 6px 14px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
  .hero { background: #09090B; border: 1px solid #27272F; border-radius: 12px; padding: 20px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
  .amount { font-size: 30px; font-weight: 800; color: #C8925A; }
  .sec { margin-bottom: 20px; }
  .sec-title { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #C8925A; margin-bottom: 10px; }
  .box { background: #09090B; border: 1px solid #27272F; border-radius: 12px; padding: 14px 16px; }
  .row { display: flex; justify-content: space-between; gap: 16px; padding: 7px 0; border-bottom: 1px solid #18181D; font-size: 12px; }
  .row:last-child { border-bottom: none; }
  .label { color: #8F8E94; font-weight: 600; flex-shrink: 0; }
  .val { color: #F4F1EA; text-align: right; word-break: break-all; }
  .mono { font-family: ui-monospace, SFMono-Regular, monospace; }
  .note { white-space: pre-wrap; font-size: 12px; line-height: 1.6; color: #F4F1EA; margin: 0; }
  .print-tip { max-width: 760px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #8F8E94; }
  .btn { background: #C8925A; color: #09090B; border: none; border-radius: 999px; padding: 8px 18px; font-weight: 700; font-size: 12px; cursor: pointer; text-transform: uppercase; }
  @media print {
    body { background: #ffffff; color: #111114; padding: 0; }
    .print-tip { display: none; }
    .sheet, .hero, .box { background: #ffffff; border-color: #d4d4d8; color: #111114; }
    .brand, .val, .note { color: #111114; }
    .amount, .sec-title, .badge { color: #8c5a2b; border-color: #8c5a2b; }
  }
</style>
</head>
<body>
  <div class="print-tip">
    <span>Press Ctrl+P / Cmd+P or save page as PDF for tax/accounting records.</span>
    <span class="badge">${escapeHtml(receiptId)}</span>
  </div>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">ArcPay <span class="accent">Settlement Receipt</span></div>
        <div class="sub">Circle Arc Layer-1 Testnet · Chain ID 5042002 · Malachite BFT</div>
      </div>
      <div class="badge">${escapeHtml(details.status)}</div>
    </div>

    <div class="hero">
      <div>
        <div class="sub">Milestone Title</div>
        <div style="font-size:16px;font-weight:700;margin-top:4px;">#${escapeHtml(String(details.id))} · ${escapeHtml(details.title)}</div>
      </div>
      <div style="text-align:right;">
        <div class="sub">Native 18-Dec USDC</div>
        <div class="amount">${escapeHtml(amountFormatted)}</div>
      </div>
    </div>

    <div class="sec">
      <div class="sec-title">Counterparties &amp; Contract</div>
      <div class="box">
        ${row("Escrow Contract", ESCROW_CONTRACT_ADDRESS, true)}
        ${row("Patron (Client)", details.client, true)}
        ${row("Ronin (Freelancer)", details.freelancer, true)}
        ${row("Created", formatDate(details.created_at))}
        ${row("Deadline", formatDate(details.deadline))}
        ${safeUrl ? row("Deliverable URL", safeUrl, true) : ""}
      </div>
    </div>

    <div class="sec">
      <div class="sec-title">On-Chain Transaction Proofs</div>
      <div class="box">
        ${details.created_tx_hash ? row("MilestoneCreated Tx", details.created_tx_hash, true) : ""}
        ${details.submitted_tx_hash ? row("WorkSubmitted Tx", details.submitted_tx_hash, true) : ""}
        ${details.released_tx_hash ? row("PaymentReleased Tx", details.released_tx_hash, true) : ""}
        ${details.refunded_tx_hash ? row("ClientRefunded Tx", details.refunded_tx_hash, true) : ""}
        ${!details.created_tx_hash && !details.submitted_tx_hash && !details.released_tx_hash && !details.refunded_tx_hash ? row("Ledger Status", "Confirmed via Arc Contract View State") : ""}
      </div>
    </div>

    ${
      details.ai_audit
        ? `<div class="sec">
      <div class="sec-title">AI Deliverable Oracle Audit</div>
      <div class="box">
        ${row("Status / Grade", `${details.ai_audit.status} · Grade ${details.ai_audit.grade} (${details.ai_audit.overallScore}/100)`)}
        ${row("Engine", details.ai_audit.aiEngine || "ArcPay AI Oracle")}
        ${row("Inspected At", details.ai_audit.inspectedAt)}
      </div>
    </div>`
        : ""
    }

    ${
      details.invoice_notes || details.brief
        ? `<div class="sec">
      <div class="sec-title">Invoice Notes &amp; Scope</div>
      <div class="box"><p class="note">${escapeHtml(
        [details.invoice_notes, details.brief].filter(Boolean).join("\n\n— Scope —\n")
      )}</p></div>
    </div>`
        : ""
    }
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
