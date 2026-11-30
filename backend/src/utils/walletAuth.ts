import {
  Address,
  Hex,
  isAddress,
  keccak256,
  recoverMessageAddress,
  toHex,
} from "viem";

export const DEFAULT_AUTH_WINDOW_MS = 5 * 60 * 1000;

/**
 * Returns the lowercase Escrow contract address bound into EIP-191 auth challenges.
 */
export function getNormalizedEscrowContractAddress(): string {
  return (
    process.env.ESCROW_CONTRACT_ADDRESS ||
    "0x0000000000000000000000000000000000000000"
  ).toLowerCase();
}

/**
 * Deterministically hashes a payload object with sorted keys so off-chain updates
 * cannot be altered after signing.
 */
export function hashStructuredPayload(
  payload?: Record<string, unknown> | null
): Hex | null {
  if (!payload) return null;
  const sortedEntries = Object.keys(payload)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = payload[key] ?? null;
      return acc;
    }, {});
  return keccak256(toHex(JSON.stringify(sortedEntries)));
}

/**
 * Verifies replay freshness and recovers the EIP-191 signer of a canonical message.
 */
export async function recoverSignedPayloadAddress(input: {
  address: string;
  signature: string;
  issuedAt: number;
  message: string;
  maxWindowMs?: number;
}): Promise<Address | null> {
  if (!isAddress(input.address) || !Number.isSafeInteger(input.issuedAt)) {
    return null;
  }

  const maxAge = input.maxWindowMs ?? DEFAULT_AUTH_WINDOW_MS;
  if (Math.abs(Date.now() - input.issuedAt) > maxAge) {
    return null;
  }

  try {
    return await recoverMessageAddress({
      message: input.message,
      signature: input.signature as Hex,
    });
  } catch {
    return null;
  }
}
