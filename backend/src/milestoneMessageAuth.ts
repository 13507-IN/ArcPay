import { Address } from "viem";
import { MilestoneMessageKind } from "./types.js";
import {
  getNormalizedEscrowContractAddress,
  hashStructuredPayload,
  recoverSignedPayloadAddress,
} from "./utils/walletAuth.js";

/**
 * Builds the canonical EIP-191 signing challenge for posting a milestone note or revision request.
 */
export function buildMilestoneMessageAuthorization(input: {
  address: Address;
  milestoneId: number;
  issuedAt: number;
  kind: MilestoneMessageKind;
  body: string;
}): string {
  return JSON.stringify({
    app: "ArcPay",
    action: "post-milestone-message",
    chainId: 5042002,
    contractAddress: getNormalizedEscrowContractAddress(),
    milestoneId: input.milestoneId,
    payloadHash: hashStructuredPayload({
      kind: input.kind,
      body: input.body,
    }),
    wallet: input.address.toLowerCase(),
    issuedAt: input.issuedAt,
  });
}

/**
 * Recovers the signer for an authenticated counterparty milestone message.
 */
export async function recoverMilestoneMessageSigner(input: {
  address: string;
  signature: string;
  issuedAt: number;
  milestoneId: number;
  kind: MilestoneMessageKind;
  body: string;
}): Promise<Address | null> {
  return recoverSignedPayloadAddress({
    address: input.address,
    signature: input.signature,
    issuedAt: input.issuedAt,
    message: buildMilestoneMessageAuthorization({
      address: input.address as Address,
      milestoneId: input.milestoneId,
      issuedAt: input.issuedAt,
      kind: input.kind,
      body: input.body,
    }),
  });
}
