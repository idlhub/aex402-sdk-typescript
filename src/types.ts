import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

// ============================================================================
// Candle (12 bytes, delta-encoded OHLCV)
// ============================================================================
export interface Candle {
  open: number;     // Base price (scaled 1e6)
  highD: number;    // High delta (high = open + highD)
  lowD: number;     // Low delta (low = open - lowD)
  closeD: number;   // Close delta signed (close = open + closeD)
  volume: number;   // Volume in 1e9 units
}

export interface CandleDecoded {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function decodeCandle(candle: Candle): CandleDecoded {
  return {
    open: candle.open,
    high: candle.open + candle.highD,
    low: candle.open - candle.lowD,
    close: candle.open + candle.closeD,
    volume: candle.volume,
  };
}

// ============================================================================
// Pool (2-token) - matches C struct in aex402.c lines 236-281
// Size: 8 + 32*6 + 8*13 + 1*5 + 3 + 32 + 8*3 + 8*2 + 4*4 + 1*2 + 6 + 128 + 12*24 + 12*7
//     = 8 + 192 + 104 + 8 + 32 + 24 + 16 + 16 + 8 + 128 + 288 + 84 = 908 bytes (+ padding)
// ============================================================================
export interface Pool {
  discriminator: Buffer;      // 8 bytes "POOLSWAP"
  authority: PublicKey;       // 32 bytes
  mint0: PublicKey;           // 32 bytes (t0_mint)
  mint1: PublicKey;           // 32 bytes (t1_mint)
  vault0: PublicKey;          // 32 bytes (t0_vault)
  vault1: PublicKey;          // 32 bytes (t1_vault)
  lpMint: PublicKey;          // 32 bytes
  amp: BN;                    // 8 bytes - current amp
  initAmp: BN;                // 8 bytes - initial amp for ramping
  targetAmp: BN;              // 8 bytes (tgt_amp)
  rampStart: BN;              // 8 bytes (i64)
  rampStop: BN;               // 8 bytes (i64)
  feeBps: BN;                 // 8 bytes
  adminFeePct: BN;            // 8 bytes (admin_pct)
  bal0: BN;                   // 8 bytes
  bal1: BN;                   // 8 bytes
  lpSupply: BN;               // 8 bytes
  adminFee0: BN;              // 8 bytes (admin0)
  adminFee1: BN;              // 8 bytes (admin1)
  vol0: BN;                   // 8 bytes - volume token0
  vol1: BN;                   // 8 bytes - volume token1
  paused: boolean;            // 1 byte
  bump: number;               // 1 byte
  vault0Bump: number;         // 1 byte (v0_bump)
  vault1Bump: number;         // 1 byte (v1_bump)
  lpMintBump: number;         // 1 byte (lp_bump)
  // _pad[3]
  pendingAuth: PublicKey;     // 32 bytes
  authTime: BN;               // 8 bytes (i64)
  pendingAmp: BN;             // 8 bytes
  ampTime: BN;                // 8 bytes (i64)
  // Analytics section
  tradeCount: BN;             // 8 bytes (trade_cnt)
  tradeSum: BN;               // 8 bytes (sum_trade)
  maxPrice: number;           // 4 bytes
  minPrice: number;           // 4 bytes
  hourSlot: number;           // 4 bytes
  daySlot: number;            // 4 bytes
  hourIdx: number;            // 1 byte
  dayIdx: number;             // 1 byte
  // _pad2[6]
  bloom: Buffer;              // 128 bytes
  hourlyCandles: Candle[];    // 24 * 12 = 288 bytes
  dailyCandles: Candle[];     // 7 * 12 = 84 bytes
}

// ============================================================================
// NPool (N-token, 2-8 tokens) - matches C struct in aex402.c lines 284-304
// ============================================================================
export interface NPool {
  discriminator: Buffer;      // 8 bytes "NPOOLSWA"
  authority: PublicKey;       // 32 bytes
  nTokens: number;            // 1 byte
  paused: boolean;            // 1 byte
  bump: number;               // 1 byte
  // _pad[5]
  amp: BN;                    // 8 bytes
  feeBps: BN;                 // 8 bytes
  adminFeePct: BN;            // 8 bytes
  lpSupply: BN;               // 8 bytes
  mints: PublicKey[];         // 8 * 32 = 256 bytes
  vaults: PublicKey[];        // 8 * 32 = 256 bytes
  lpMint: PublicKey;          // 32 bytes
  balances: BN[];             // 8 * 8 = 64 bytes
  adminFees: BN[];            // 8 * 8 = 64 bytes
  totalVolume: BN;            // 8 bytes
  tradeCount: BN;             // 8 bytes
  lastTradeSlot: BN;          // 8 bytes
}

// ============================================================================
// Lottery - matches C struct in aex402.c lines 307-320
// ============================================================================
export interface Lottery {
  discriminator: Buffer;      // 8 bytes "LOTTERY!"
  pool: PublicKey;            // 32 bytes
  authority: PublicKey;       // 32 bytes
  lotteryVault: PublicKey;    // 32 bytes (lottery_vault)
  ticketPrice: BN;            // 8 bytes
  totalTickets: BN;           // 8 bytes
  prizePool: BN;              // 8 bytes (prize_pool)
  endTime: BN;                // 8 bytes (i64)
  winningTicket: BN;          // 8 bytes
  drawn: boolean;             // 1 byte
  claimed: boolean;           // 1 byte
  // _pad[6]
}

// ============================================================================
// LotteryEntry - matches C struct in aex402.c lines 323-329
// ============================================================================
export interface LotteryEntry {
  discriminator: Buffer;      // 8 bytes "LOTENTRY"
  owner: PublicKey;           // 32 bytes
  lottery: PublicKey;         // 32 bytes
  ticketStart: BN;            // 8 bytes
  ticketCount: BN;            // 8 bytes
}

// ============================================================================
// Farm - matches C struct in aex402.c lines 332-342
// ============================================================================
export interface Farm {
  discriminator: Buffer;      // 8 bytes "FARMSWAP"
  pool: PublicKey;            // 32 bytes
  rewardMint: PublicKey;      // 32 bytes
  rewardRate: BN;             // 8 bytes
  startTime: BN;              // 8 bytes (i64)
  endTime: BN;                // 8 bytes (i64)
  totalStaked: BN;            // 8 bytes
  accReward: BN;              // 8 bytes
  lastUpdate: BN;             // 8 bytes (i64)
}

// ============================================================================
// UserFarm - matches C struct in aex402.c lines 345-352
// Size: 8 + 32 + 32 + 8 + 8 + 8 = 96 bytes
// ============================================================================
export interface UserFarm {
  discriminator: Buffer;      // 8 bytes "UFARMSWA"
  owner: PublicKey;           // 32 bytes
  farm: PublicKey;            // 32 bytes
  staked: BN;                 // 8 bytes
  rewardDebt: BN;             // 8 bytes
  lockEnd: BN;                // 8 bytes (i64) - lock expiration timestamp
}

// ============================================================================
// Registry - for pool enumeration
// ============================================================================
export interface Registry {
  discriminator: Buffer;
  authority: PublicKey;
  pendingAuth: PublicKey;
  authTime: BN;
  count: number;
  pools: PublicKey[];
}

// ============================================================================
// TWAP Result
// ============================================================================
export interface TwapResult {
  price: number;        // Scaled 1e6
  samples: number;      // Number of candles used
  confidence: number;   // 0-10000 (0-100%)
}

export function decodeTwapResult(encoded: BN): TwapResult {
  const val = encoded.toArray('le', 8);
  const price = val[0] | (val[1] << 8) | (val[2] << 16) | (val[3] << 24);
  const samples = val[4] | (val[5] << 8);
  const confidence = val[6] | (val[7] << 8);

  return { price, samples, confidence };
}

export function twapPriceAsFloat(result: TwapResult): number {
  return result.price / 1e6;
}

export function twapConfidencePercent(result: TwapResult): number {
  return result.confidence / 100;
}

// ============================================================================
// Instruction Args
// ============================================================================
export interface CreatePoolArgs {
  amp: BN;
  bump: number;
}

export interface CreateNPoolArgs {
  amp: BN;
  nTokens: number;
  bump: number;
}

export interface SwapArgs {
  from: number;
  to: number;
  amountIn: BN;
  minOut: BN;
  deadline: BN;
}

export interface SwapSimpleArgs {
  amountIn: BN;
  minOut: BN;
}

export interface SwapNArgs {
  fromIdx: number;
  toIdx: number;
  amountIn: BN;
  minOut: BN;
}

export interface AddLiqArgs {
  amount0: BN;
  amount1: BN;
  minLp: BN;
}

export interface AddLiq1Args {
  amountIn: BN;
  minLp: BN;
}

export interface RemLiqArgs {
  lpAmount: BN;
  min0: BN;
  min1: BN;
}

export interface UpdateFeeArgs {
  feeBps: BN;
}

export interface CommitAmpArgs {
  targetAmp: BN;
}

export interface RampAmpArgs {
  targetAmp: BN;
  duration: BN;
}

export interface CreateFarmArgs {
  rewardRate: BN;
  startTime: BN;
  endTime: BN;
}

export interface StakeArgs {
  amount: BN;
}

export interface LockLpArgs {
  amount: BN;
  duration: BN;
}

export interface EnterLotteryArgs {
  ticketCount: BN;
}

export interface DrawLotteryArgs {
  randomSeed: BN;
}

export interface CreateLotteryArgs {
  ticketPrice: BN;
  endTime: BN;
}
