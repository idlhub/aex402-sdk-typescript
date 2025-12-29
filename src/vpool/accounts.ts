import { PublicKey, Connection } from '@solana/web3.js';
import BN from 'bn.js';
import {
  GlobalHeader,
  VPoolSlot,
  VPoolHolder,
  VPoolClaimPDA,
  SlotStatus,
  HEADER_SIZE,
  SLOT_SIZE,
  SLOT_HEADER_SIZE,
  HOLDER_SIZE,
} from './types';
import { VPOOL_ACCOUNT_DISCRIMINATORS, deriveGlobalPDA } from './constants';

// =============================================================================
// Buffer Helpers
// =============================================================================

function readU8(data: Buffer, offset: number): number {
  return data.readUInt8(offset);
}

function readU32(data: Buffer, offset: number): number {
  return data.readUInt32LE(offset);
}

function readU64(data: Buffer, offset: number): BN {
  return new BN(data.slice(offset, offset + 8), 'le');
}

function readI64(data: Buffer, offset: number): BN {
  return new BN(data.slice(offset, offset + 8), 'le');
}

function readPubkey(data: Buffer, offset: number): PublicKey {
  return new PublicKey(data.slice(offset, offset + 32));
}

function readString(data: Buffer, offset: number, len: number): string {
  return data.slice(offset, offset + len).toString('utf8').replace(/\0/g, '');
}

// =============================================================================
// GlobalHeader Parsing
// =============================================================================

/**
 * Parse GlobalHeader from account data
 */
export function parseGlobalHeader(data: Buffer): GlobalHeader | null {
  if (data.length < HEADER_SIZE) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(VPOOL_ACCOUNT_DISCRIMINATORS.GLOBAL_HEADER)) return null;

  return {
    discriminator: disc,
    numSlots: readU32(data, 8),
    nextPoolId: readU32(data, 12),
    feeBalance: readU64(data, 16),
    totalVolume: readU64(data, 24),
    activePools: readU32(data, 32),
    graduatedCount: readU32(data, 36),
    flushedCount: readU32(data, 40),
  };
}

// =============================================================================
// VPoolSlot Parsing
// =============================================================================

/**
 * Parse a single VPoolSlot from global PDA data
 */
export function parseVPoolSlot(
  data: Buffer,
  slotIndex: number,
): VPoolSlot | null {
  const offset = HEADER_SIZE + slotIndex * SLOT_SIZE;
  if (data.length < offset + SLOT_HEADER_SIZE) return null;

  const slotData = data.slice(offset, offset + SLOT_SIZE);
  let pos = 0;

  const status = readU8(slotData, pos) as SlotStatus;
  pos += 4; // status(1) + padding(3)

  const poolId = readU32(slotData, pos); pos += 4;
  const creator = readPubkey(slotData, pos); pos += 32;
  const name = readString(slotData, pos, 32); pos += 32;
  const symbol = readString(slotData, pos, 8); pos += 8;
  const uri = readString(slotData, pos, 128); pos += 128;
  const basePrice = readU64(slotData, pos); pos += 8;
  const slope = readU64(slotData, pos); pos += 8;
  const totalSupply = readU64(slotData, pos); pos += 8;
  const tokensSold = readU64(slotData, pos); pos += 8;
  const solRaised = readU64(slotData, pos); pos += 8;
  const totalBuySol = readU64(slotData, pos); pos += 8;
  const totalSellSol = readU64(slotData, pos); pos += 8;
  const createdAt = readI64(slotData, pos).toNumber(); pos += 8;
  const lastTradeAt = readI64(slotData, pos).toNumber(); pos += 8;
  const realPool = readPubkey(slotData, pos); pos += 32;
  const realMint = readPubkey(slotData, pos); pos += 32;
  const creatorUnclaimed = readU64(slotData, pos); pos += 8;
  const creatorLastClaim = readI64(slotData, pos).toNumber(); pos += 8;
  const graduationTriggerer = readPubkey(slotData, pos); pos += 32;
  const holderCount = readU32(slotData, pos); pos += 4;
  const mintBump = readU8(slotData, pos); pos += 1;

  const hashPositions: number[] = [];
  for (let i = 0; i < 6; i++) {
    hashPositions.push(readU8(slotData, pos + i));
  }

  return {
    slotIndex,
    status,
    poolId,
    creator,
    name,
    symbol,
    uri,
    basePrice,
    slope,
    totalSupply,
    tokensSold,
    solRaised,
    totalBuySol,
    totalSellSol,
    createdAt,
    lastTradeAt,
    realPool,
    realMint,
    creatorUnclaimed,
    creatorLastClaim,
    graduationTriggerer,
    holderCount,
    mintBump,
    hashPositions,
  };
}

/**
 * Parse all holders from a slot
 */
export function parseSlotHolders(
  data: Buffer,
  slotIndex: number,
  holderCount: number,
): VPoolHolder[] {
  const offset = HEADER_SIZE + slotIndex * SLOT_SIZE + SLOT_HEADER_SIZE;
  const holders: VPoolHolder[] = [];

  for (let i = 0; i < holderCount; i++) {
    const holderOffset = offset + i * HOLDER_SIZE;
    if (holderOffset + HOLDER_SIZE > data.length) break;

    holders.push({
      walletHash: data.slice(holderOffset, holderOffset + 6),
      balance: readU8(data, holderOffset + 6),
    });
  }

  return holders;
}

// =============================================================================
// VPoolClaimPDA Parsing
// =============================================================================

/**
 * Parse VPoolClaimPDA from account data
 */
export function parseVPoolClaimPDA(data: Buffer): VPoolClaimPDA | null {
  if (data.length < 96) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(VPOOL_ACCOUNT_DISCRIMINATORS.VPOOL_CLAIM)) return null;

  return {
    discriminator: disc,
    poolId: readU32(data, 8),
    wallet: readPubkey(data, 16),
    unclaimed: readU64(data, 48),
    claimed: readU64(data, 56),
    lastClaim: readI64(data, 64).toNumber(),
  };
}

// =============================================================================
// Fetch Helpers
// =============================================================================

/**
 * Fetch and parse the global header
 */
export async function fetchGlobalHeader(
  connection: Connection,
  programId?: PublicKey,
): Promise<GlobalHeader | null> {
  const [globalPDA] = deriveGlobalPDA(programId);
  const info = await connection.getAccountInfo(globalPDA);
  if (!info) return null;
  return parseGlobalHeader(info.data as Buffer);
}

/**
 * Fetch and parse a specific slot
 */
export async function fetchVPoolSlot(
  connection: Connection,
  slotIndex: number,
  programId?: PublicKey,
): Promise<VPoolSlot | null> {
  const [globalPDA] = deriveGlobalPDA(programId);
  const info = await connection.getAccountInfo(globalPDA);
  if (!info) return null;
  return parseVPoolSlot(info.data as Buffer, slotIndex);
}

/**
 * Fetch all active slots
 */
export async function fetchActiveSlots(
  connection: Connection,
  programId?: PublicKey,
): Promise<VPoolSlot[]> {
  const [globalPDA] = deriveGlobalPDA(programId);
  const info = await connection.getAccountInfo(globalPDA);
  if (!info) return [];

  const header = parseGlobalHeader(info.data as Buffer);
  if (!header) return [];

  const activeSlots: VPoolSlot[] = [];
  for (let i = 0; i < header.numSlots; i++) {
    const slot = parseVPoolSlot(info.data as Buffer, i);
    if (slot && slot.status === SlotStatus.Active) {
      activeSlots.push(slot);
    }
  }

  return activeSlots;
}

/**
 * Find first free or flushed slot
 */
export async function findFreeSlot(
  connection: Connection,
  programId?: PublicKey,
): Promise<number | null> {
  const [globalPDA] = deriveGlobalPDA(programId);
  const info = await connection.getAccountInfo(globalPDA);
  if (!info) return null;

  const header = parseGlobalHeader(info.data as Buffer);
  if (!header) return null;

  for (let i = 0; i < header.numSlots; i++) {
    const slot = parseVPoolSlot(info.data as Buffer, i);
    if (slot && (slot.status === SlotStatus.Free || slot.status === SlotStatus.Flushed)) {
      return i;
    }
  }

  return null;
}

/**
 * Fetch a claim PDA for a holder
 */
export async function fetchClaimPDA(
  connection: Connection,
  poolId: number,
  wallet: PublicKey,
  programId?: PublicKey,
): Promise<VPoolClaimPDA | null> {
  const { deriveClaimPDA } = await import('./constants');
  const [claimPDA] = deriveClaimPDA(poolId, wallet, programId);
  const info = await connection.getAccountInfo(claimPDA);
  if (!info) return null;
  return parseVPoolClaimPDA(info.data as Buffer);
}
