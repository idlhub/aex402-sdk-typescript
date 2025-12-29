import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

// =============================================================================
// Constants
// =============================================================================

export const SLOT_SIZE = 10240;        // 10KB per slot
export const HEADER_SIZE = 64;         // GlobalHeader size
export const SLOT_HEADER_SIZE = 440;   // VPoolSlot header (before holders)
export const MAX_SLOTS = 1024;         // Max concurrent pools
export const HOLDER_SIZE = 7;          // VPoolHolder size
export const MAX_HOLDERS_PER_SLOT = Math.floor((SLOT_SIZE - SLOT_HEADER_SIZE) / HOLDER_SIZE); // ~1400

export const TOKEN_QUANTUM = 100000;   // Balance units (100K tokens)
export const MAX_BALANCE_UNITS = 250;  // 2.5% max per holder

// =============================================================================
// Slot Status
// =============================================================================

export enum SlotStatus {
  Free = 0,
  Active = 1,
  Graduated = 2,
  Flushed = 3,
}

export const SlotStatusNames: Record<SlotStatus, string> = {
  [SlotStatus.Free]: 'free',
  [SlotStatus.Active]: 'active',
  [SlotStatus.Graduated]: 'graduated',
  [SlotStatus.Flushed]: 'flushed',
};

// =============================================================================
// GlobalHeader (64 bytes)
// =============================================================================

/**
 * Global PDA header containing all virtual pools
 * Seeds: ["global_vpool"]
 */
export interface GlobalHeader {
  /** "GPVOOLS!" discriminator */
  discriminator: Buffer;
  /** Currently allocated slots */
  numSlots: number;
  /** Incrementing unique ID counter */
  nextPoolId: number;
  /** SOL collected for realloc (lamports) */
  feeBalance: BN;
  /** Lifetime trading volume (lamports) */
  totalVolume: BN;
  /** Count of ACTIVE status pools */
  activePools: number;
  /** Lifetime graduated pools */
  graduatedCount: number;
  /** Lifetime flushed pools */
  flushedCount: number;
}

// =============================================================================
// VPoolSlot (10KB)
// =============================================================================

/**
 * Virtual pool slot - one per pool in the global PDA
 * Offset: 64 + (slot_index * 10240)
 */
export interface VPoolSlot {
  /** Slot index in global PDA */
  slotIndex: number;
  /** 0=FREE, 1=ACTIVE, 2=GRADUATED, 3=FLUSHED */
  status: SlotStatus;
  /** Unique pool ID (survives slot reuse) */
  poolId: number;
  /** Pool creator */
  creator: PublicKey;
  /** Token name (max 32 chars) */
  name: string;
  /** Token symbol (max 8 chars) */
  symbol: string;
  /** Metadata URI (max 128 chars) */
  uri: string;
  /** Starting price (lamports/token) */
  basePrice: BN;
  /** Price slope for bonding curve */
  slope: BN;
  /** Fixed total supply */
  totalSupply: BN;
  /** Cumulative tokens sold */
  tokensSold: BN;
  /** Current SOL in slot (lamports) */
  solRaised: BN;
  /** Gross buy volume (lamports) */
  totalBuySol: BN;
  /** Gross sell volume (lamports) */
  totalSellSol: BN;
  /** Creation timestamp */
  createdAt: number;
  /** Last trade timestamp */
  lastTradeAt: number;
  /** AMM pool address (post-graduation) */
  realPool: PublicKey;
  /** Token mint address (post-graduation) */
  realMint: PublicKey;
  /** Creator vesting balance */
  creatorUnclaimed: BN;
  /** Creator last claim time */
  creatorLastClaim: number;
  /** Address to receive graduation reward */
  graduationTriggerer: PublicKey;
  /** Number of holders */
  holderCount: number;
  /** Mint PDA bump */
  mintBump: number;
  /** Caesar rotation positions for hash */
  hashPositions: number[];
}

// =============================================================================
// VPoolHolder (7 bytes, packed)
// =============================================================================

/**
 * Holder entry in virtual pool
 * Stored inline in VPoolSlot
 */
export interface VPoolHolder {
  /** Caesar-rotated wallet hash (6 bytes) */
  walletHash: Buffer;
  /** Balance in TOKEN_QUANTUM units (max 250 = 2.5%) */
  balance: number;
}

// =============================================================================
// VPoolClaimPDA (96 bytes)
// =============================================================================

/**
 * Per-holder claim tracking for vested tokens
 * Seeds: ["vpclaim", pool_id(4 bytes), wallet]
 */
export interface VPoolClaimPDA {
  /** "VPCLAIM!" discriminator */
  discriminator: Buffer;
  /** Pool ID (not slot_index) */
  poolId: number;
  /** Holder wallet */
  wallet: PublicKey;
  /** Tokens still vesting */
  unclaimed: BN;
  /** Tokens already claimed */
  claimed: BN;
  /** Last claim timestamp */
  lastClaim: number;
}

// =============================================================================
// FarmingState (664 bytes)
// =============================================================================

/**
 * Post-graduation farming state
 * Seeds: ["farmstate", amm_pool]
 */
export interface FarmingState {
  /** "FARMSTAT" discriminator */
  discriminator: Buffer;
  /** AMM pool this belongs to */
  pool: PublicKey;
  /** Token mint from graduation */
  graduatedMint: PublicKey;
  /** Top 10 buyer hashes (reset each window) */
  topHashes: Buffer[];
  /** SOL spent per buyer */
  topAmounts: BN[];
  /** Commitment hash */
  commitment: Buffer;
  /** Current committer pubkey */
  committer: PublicKey;
  /** Which window was committed */
  commitWindow: number;
  /** Which IDL mint deposited */
  depositMint: PublicKey;
  /** 1M IDL deposit amount */
  depositAmount: BN;
  /** Current window start */
  farmingWindowStart: number;
  /** Graduation time + 90 days */
  farmingEnd: number;
  /** Tokens remaining for rewards */
  farmingRewardsLeft: BN;
  /** Hash positions copied from vpool */
  hashPositions: number[];
  /** Last 10 committers (circular buffer) */
  recentCommitters: PublicKey[];
  /** Circular buffer index */
  cooldownHead: number;
}

// =============================================================================
// Instruction Args
// =============================================================================

export interface CreateVPoolArgs {
  name: string;
  symbol: string;
  uri: string;
  basePrice: BN;
  slope: BN;
  totalSupply: BN;
}

export interface VPoolBuyArgs {
  slotIndex: number;
  solAmount: BN;
}

export interface VPoolSellArgs {
  slotIndex: number;
  tokenAmount: BN;
}

export interface VPoolGraduateArgs {
  slotIndex: number;
}

export interface VPoolClaimArgs {
  slotIndex: number;
}

export interface VPoolFlushArgs {
  slotIndex: number;
}

// =============================================================================
// Computed Types
// =============================================================================

/**
 * Pool statistics computed from slot data
 */
export interface VPoolStats {
  /** Current price based on bonding curve */
  currentPrice: BN;
  /** Market cap in SOL */
  marketCapSol: BN;
  /** Progress to graduation (0-100%) */
  graduationProgress: number;
  /** Can this pool graduate now? */
  canGraduate: boolean;
  /** SOL target for graduation */
  graduationTarget: BN;
  /** Churn ratio (sell_vol / buy_vol) */
  churnRatio: number;
  /** Time since creation (seconds) */
  ageSeconds: number;
  /** Is pool stale (>1hr, can't graduate)? */
  isStale: boolean;
}

/**
 * Result of simulating a buy
 */
export interface BuySimulation {
  /** Tokens to receive */
  tokensOut: BN;
  /** New price after buy */
  newPrice: BN;
  /** Price impact percentage */
  priceImpact: number;
  /** Fee paid (lamports) */
  fee: BN;
}

/**
 * Result of simulating a sell
 */
export interface SellSimulation {
  /** SOL to receive */
  solOut: BN;
  /** New price after sell */
  newPrice: BN;
  /** Price impact percentage */
  priceImpact: number;
  /** Fee paid (lamports) */
  fee: BN;
}
