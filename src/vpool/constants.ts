import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

// =============================================================================
// Program & PDAs
// =============================================================================

export const PROGRAM_ID = new PublicKey('3AMM53MsJZy2Jvf7PeHHga3bsGjWV4TSaYz29WUtcdje');

/**
 * Derive global virtual pool PDA
 */
export function deriveGlobalPDA(programId: PublicKey = PROGRAM_ID): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('global_vpool')],
    programId,
  );
}

/**
 * Derive mint PDA for a virtual pool
 * Uses pool_id (not slot_index) since slots can be reused
 */
export function deriveMintPDA(
  poolId: number,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  const poolIdBuf = Buffer.alloc(4);
  poolIdBuf.writeUInt32LE(poolId, 0);
  return PublicKey.findProgramAddressSync(
    [Buffer.from('vpmint'), poolIdBuf],
    programId,
  );
}

/**
 * Derive claim PDA for a holder
 * Uses pool_id (not slot_index) since slots can be reused
 */
export function deriveClaimPDA(
  poolId: number,
  wallet: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  const poolIdBuf = Buffer.alloc(4);
  poolIdBuf.writeUInt32LE(poolId, 0);
  return PublicKey.findProgramAddressSync(
    [Buffer.from('vpclaim'), poolIdBuf, wallet.toBuffer()],
    programId,
  );
}

/**
 * Derive farming state PDA
 */
export function deriveFarmingStatePDA(
  ammPool: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('farmstate'), ammPool.toBuffer()],
    programId,
  );
}

// =============================================================================
// Instruction Discriminators
// =============================================================================

// Discriminators as u64 LE - must match aex402.c exactly
// Solana reads these as little-endian u64, so bytes are reversed from hex
function u64LEBuffer(hex: bigint): Buffer {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(hex, 0);
  return buf;
}

export const VPOOL_DISCRIMINATORS = {
  // Global PDA - D_INITGLOBAL = 0x696e6974676c6f62UL ("initglob" BE)
  INITGLOBAL: u64LEBuffer(0x696e6974676c6f62n),

  // Virtual Pool
  VPCREATE:   u64LEBuffer(0x7670637265617465n), // "vpcreate" BE
  VPBUY:      u64LEBuffer(0x7670627579000000n), // "vpbuy" + padding
  VPSELL:     u64LEBuffer(0x767073656c6c0000n), // "vpsell" + padding
  VPGRAD:     u64LEBuffer(0x7670677261640000n), // "vpgrad" + padding
  VPCLAIM:    u64LEBuffer(0x7670636c61696d00n), // "vpclaim" + padding
  CLAIMCRT:   u64LEBuffer(0x636c61696d637274n), // "claimcrt"
  VPFLUSH:    u64LEBuffer(0x7670666c75736800n), // "vpflush" + padding

  // Farming (to be implemented)
  VPFCMT:     u64LEBuffer(0x7670666d63740000n), // "vpfcmt" + padding (placeholder)
  VPFREV:     u64LEBuffer(0x7670667265760000n), // "vpfrev" + padding (placeholder)
} as const;

// =============================================================================
// Account Discriminators
// =============================================================================

export const VPOOL_ACCOUNT_DISCRIMINATORS = {
  GLOBAL_HEADER: Buffer.from('GPVOOLS!'),  // 0x4750564f4f4c5321
  VPOOL_CLAIM:   Buffer.from('VPCLAIM!'),  // 0x5650434c41494d21
  FARMING_STATE: Buffer.from('FARMSTAT'),  // 0x4641524d53544154
} as const;

// =============================================================================
// Bonding Curve Constants
// =============================================================================

export const SCALE = new BN('1000000000');           // 1e9 for price precision
export const MIN_BUY = new BN('1000000');            // 0.001 SOL minimum buy
export const MIN_SELL = new BN('1');                 // 1 token minimum sell

// =============================================================================
// Fee Constants
// =============================================================================

export const VPOOL_FEE_BPS = 100;                    // 1% total fee
export const FEE_BALANCE_BPS = 50;                   // 0.5% to fee_balance
export const FEE_POOL_BPS = 50;                      // 0.5% stays in pool
export const GRADUATION_REWARD_BPS = 10;            // 0.1% to triggerer
export const FLUSH_REWARD_BPS = 10;                 // 0.1% to flusher
export const VPOOL_CREATION_FEE = new BN('100000000'); // 0.1 SOL

// =============================================================================
// Graduation Constants
// =============================================================================

export const TARGET_BASE_SOL = new BN('100000000000');   // 100 SOL
export const TARGET_MIN_SOL = new BN('10000000000');     // 10 SOL minimum
export const TARGET_MAX_SOL = new BN('200000000000');    // 200 SOL maximum
export const CHURN_PENALTY_SOL = new BN('5000000000');   // 5 SOL per churn unit

// =============================================================================
// Timing Constants
// =============================================================================

export const VPOOL_FLUSH_SECS = 3600;               // 1 hour until flush
export const VESTING_HOUR_SECS = 3600;              // 1 hour between claims
export const VESTING_DUST = 1000;                   // Claim all if <= 1000 tokens

// =============================================================================
// Error Codes (reuses AeX402Error codes in different contexts)
// =============================================================================

export enum VPoolError {
  WalletLimit = 6020,    // 2.5% limit exceeded (same code as RateLimit in AMM)
  SlotFull = 6017,       // Holder slots full (same code as Full in AMM)
  NotGraduated = 6008,   // Pool not graduated yet (same code as Expired)
  AlreadyGraduated = 6009, // Pool already graduated (same code as AlreadyInitialized)
}

export const VPOOL_ERROR_MESSAGES: Record<VPoolError, string> = {
  [VPoolError.WalletLimit]: 'Wallet 2.5% limit exceeded',
  [VPoolError.SlotFull]: 'Holder slots full or no free slot available',
  [VPoolError.NotGraduated]: 'Virtual pool not yet graduated',
  [VPoolError.AlreadyGraduated]: 'Virtual pool already graduated',
};
