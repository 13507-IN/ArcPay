import { Address } from "viem";
import { DojoProfileInput } from "./types.js";
import {
  getNormalizedEscrowContractAddress,
  hashStructuredPayload,
  recoverSignedPayloadAddress,
} from "./utils/walletAuth.js";

function normalizeProfilePayload(profile: DojoProfileInput) {
  return {
    displayName: profile.displayName ?? null,
    bio: profile.bio ?? null,
    githubHandle: profile.githubHandle ?? null,
    websiteUrl: profile.websiteUrl ?? null,
    skills: profile.skills ?? [],
    preferredRole: profile.preferredRole ?? "both",
  };
}

/**
 * Builds the canonical EIP-191 signing challenge for customizing a Dojo wallet profile.
 */
export function buildProfileAuthorizationMessage(input: {
  address: Address;
  issuedAt: number;
  profile: DojoProfileInput;
}): string {
  return JSON.stringify({
    app: "ArcPay",
    action: "upsert-dojo-profile",
    chainId: 5042002,
    contractAddress: getNormalizedEscrowContractAddress(),
    payloadHash: hashStructuredPayload(normalizeProfilePayload(input.profile)),
    wallet: input.address.toLowerCase(),
    issuedAt: input.issuedAt,
  });
}

/**
 * Recovers and validates the signer for a Dojo profile update request.
 */
export async function recoverProfileSigner(input: {
  address: string;
  signature: string;
  issuedAt: number;
  profile: DojoProfileInput;
}): Promise<Address | null> {
  return recoverSignedPayloadAddress({
    address: input.address,
    signature: input.signature,
    issuedAt: input.issuedAt,
    message: buildProfileAuthorizationMessage({
      address: input.address as Address,
      issuedAt: input.issuedAt,
      profile: input.profile,
    }),
  });
}
