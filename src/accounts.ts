import { PublicKey, Connection } from '@solana/web3.js';
import BN from 'bn.js';
import { PROGRAM_ID, ACCOUNT_DISCRIMINATORS, BLOOM_SIZE, OHLCV_24H, OHLCV_7D, MAX_TOKENS } from './constants';
import { Pool, NPool, Farm, UserFarm, Lottery, LotteryEntry, Registry, Candle } from './types';

// ============================================================================
// Buffer Reading Helpers
// ============================================================================

function readPubkey(data: Buffer, offset: number): PublicKey {
  return new PublicKey(data.slice(offset, offset + 32));
}

function readU8(data: Buffer, offset: number): number {
  return data.readUInt8(offset);
}

function readU16(data: Buffer, offset: number): number {
  return data.readUInt16LE(offset);
}

function readI16(data: Buffer, offset: number): number {
  return data.readInt16LE(offset);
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

function readCandle(data: Buffer, offset: number): Candle {
  return {
    open: readU32(data, offset),
    highD: readU16(data, offset + 4),
    lowD: readU16(data, offset + 6),
    closeD: readI16(data, offset + 8),
    volume: readU16(data, offset + 10),
  };
}

// ============================================================================
// Pool Parsing - matches C struct in aex402.c lines 236-281
// ============================================================================

export function parsePool(data: Buffer): Pool | null {
  if (data.length < 900) return null; // Minimum size check

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.POOL)) return null;

  let offset = 8;

  // Pubkeys (6 * 32 = 192 bytes)
  const authority = readPubkey(data, offset); offset += 32;
  const mint0 = readPubkey(data, offset); offset += 32;
  const mint1 = readPubkey(data, offset); offset += 32;
  const vault0 = readPubkey(data, offset); offset += 32;
  const vault1 = readPubkey(data, offset); offset += 32;
  const lpMint = readPubkey(data, offset); offset += 32;

  // Amp fields (5 * 8 = 40 bytes)
  const amp = readU64(data, offset); offset += 8;
  const initAmp = readU64(data, offset); offset += 8;
  const targetAmp = readU64(data, offset); offset += 8;
  const rampStart = readI64(data, offset); offset += 8;
  const rampStop = readI64(data, offset); offset += 8;

  // Fee fields (2 * 8 = 16 bytes)
  const feeBps = readU64(data, offset); offset += 8;
  const adminFeePct = readU64(data, offset); offset += 8;

  // Balance fields (5 * 8 = 40 bytes)
  const bal0 = readU64(data, offset); offset += 8;
  const bal1 = readU64(data, offset); offset += 8;
  const lpSupply = readU64(data, offset); offset += 8;
  const adminFee0 = readU64(data, offset); offset += 8;
  const adminFee1 = readU64(data, offset); offset += 8;

  // Volume fields (2 * 8 = 16 bytes)
  const vol0 = readU64(data, offset); offset += 8;
  const vol1 = readU64(data, offset); offset += 8;

  // Flags (5 bytes + 3 padding)
  const paused = readU8(data, offset) !== 0; offset += 1;
  const bump = readU8(data, offset); offset += 1;
  const vault0Bump = readU8(data, offset); offset += 1;
  const vault1Bump = readU8(data, offset); offset += 1;
  const lpMintBump = readU8(data, offset); offset += 1;
  offset += 3; // _pad[3]

  // Pending authority (32 + 8 = 40 bytes)
  const pendingAuth = readPubkey(data, offset); offset += 32;
  const authTime = readI64(data, offset); offset += 8;

  // Pending amp (8 + 8 = 16 bytes)
  const pendingAmp = readU64(data, offset); offset += 8;
  const ampTime = readI64(data, offset); offset += 8;

  // Analytics section
  const tradeCount = readU64(data, offset); offset += 8;
  const tradeSum = readU64(data, offset); offset += 8;
  const maxPrice = readU32(data, offset); offset += 4;
  const minPrice = readU32(data, offset); offset += 4;
  const hourSlot = readU32(data, offset); offset += 4;
  const daySlot = readU32(data, offset); offset += 4;
  const hourIdx = readU8(data, offset); offset += 1;
  const dayIdx = readU8(data, offset); offset += 1;
  offset += 6; // _pad2[6]

  // Bloom filter (128 bytes)
  const bloom = data.slice(offset, offset + BLOOM_SIZE);
  offset += BLOOM_SIZE;

  // Hourly candles (24 * 12 = 288 bytes)
  const hourlyCandles: Candle[] = [];
  for (let i = 0; i < OHLCV_24H; i++) {
    hourlyCandles.push(readCandle(data, offset));
    offset += 12;
  }

  // Daily candles (7 * 12 = 84 bytes)
  const dailyCandles: Candle[] = [];
  for (let i = 0; i < OHLCV_7D; i++) {
    dailyCandles.push(readCandle(data, offset));
    offset += 12;
  }

  return {
    discriminator: disc,
    authority,
    mint0,
    mint1,
    vault0,
    vault1,
    lpMint,
    amp,
    initAmp,
    targetAmp,
    rampStart,
    rampStop,
    feeBps,
    adminFeePct,
    bal0,
    bal1,
    lpSupply,
    adminFee0,
    adminFee1,
    vol0,
    vol1,
    paused,
    bump,
    vault0Bump,
    vault1Bump,
    lpMintBump,
    pendingAuth,
    authTime,
    pendingAmp,
    ampTime,
    tradeCount,
    tradeSum,
    maxPrice,
    minPrice,
    hourSlot,
    daySlot,
    hourIdx,
    dayIdx,
    bloom,
    hourlyCandles,
    dailyCandles,
  };
}

// ============================================================================
// NPool Parsing - matches C struct in aex402.c lines 284-304
// ============================================================================

export function parseNPool(data: Buffer): NPool | null {
  if (data.length < 800) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.NPOOL)) return null;

  let offset = 8;

  const authority = readPubkey(data, offset); offset += 32;

  const nTokens = readU8(data, offset); offset += 1;
  const paused = readU8(data, offset) !== 0; offset += 1;
  const bump = readU8(data, offset); offset += 1;
  offset += 5; // _pad[5]

  const amp = readU64(data, offset); offset += 8;
  const feeBps = readU64(data, offset); offset += 8;
  const adminFeePct = readU64(data, offset); offset += 8;
  const lpSupply = readU64(data, offset); offset += 8;

  // Mints (8 * 32 = 256 bytes)
  const mints: PublicKey[] = [];
  for (let i = 0; i < MAX_TOKENS; i++) {
    mints.push(readPubkey(data, offset));
    offset += 32;
  }

  // Vaults (8 * 32 = 256 bytes)
  const vaults: PublicKey[] = [];
  for (let i = 0; i < MAX_TOKENS; i++) {
    vaults.push(readPubkey(data, offset));
    offset += 32;
  }

  const lpMint = readPubkey(data, offset); offset += 32;

  // Balances (8 * 8 = 64 bytes)
  const balances: BN[] = [];
  for (let i = 0; i < MAX_TOKENS; i++) {
    balances.push(readU64(data, offset));
    offset += 8;
  }

  // Admin fees (8 * 8 = 64 bytes)
  const adminFees: BN[] = [];
  for (let i = 0; i < MAX_TOKENS; i++) {
    adminFees.push(readU64(data, offset));
    offset += 8;
  }

  const totalVolume = readU64(data, offset); offset += 8;
  const tradeCount = readU64(data, offset); offset += 8;
  const lastTradeSlot = readU64(data, offset); offset += 8;

  return {
    discriminator: disc,
    authority,
    nTokens,
    paused,
    bump,
    amp,
    feeBps,
    adminFeePct,
    lpSupply,
    mints,
    vaults,
    lpMint,
    balances,
    adminFees,
    totalVolume,
    tradeCount,
    lastTradeSlot,
  };
}

// ============================================================================
// Farm Parsing - matches C struct in aex402.c lines 332-342
// ============================================================================

export function parseFarm(data: Buffer): Farm | null {
  if (data.length < 120) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.FARM)) return null;

  let offset = 8;

  const pool = readPubkey(data, offset); offset += 32;
  const rewardMint = readPubkey(data, offset); offset += 32;
  const rewardRate = readU64(data, offset); offset += 8;
  const startTime = readI64(data, offset); offset += 8;
  const endTime = readI64(data, offset); offset += 8;
  const totalStaked = readU64(data, offset); offset += 8;
  const accReward = readU64(data, offset); offset += 8;
  const lastUpdate = readI64(data, offset); offset += 8;

  return {
    discriminator: disc,
    pool,
    rewardMint,
    rewardRate,
    startTime,
    endTime,
    totalStaked,
    accReward,
    lastUpdate,
  };
}

// ============================================================================
// UserFarm Parsing - matches C struct in aex402.c lines 345-354
// ============================================================================

export function parseUserFarm(data: Buffer): UserFarm | null {
  if (data.length < 96) return null;  // 8 + 32 + 32 + 8 + 8 + 8 = 96 bytes

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.UFARM)) return null;

  let offset = 8;

  const owner = readPubkey(data, offset); offset += 32;
  const farm = readPubkey(data, offset); offset += 32;
  const staked = readU64(data, offset); offset += 8;
  const rewardDebt = readU64(data, offset); offset += 8;
  const lockEnd = readI64(data, offset); offset += 8;

  return {
    discriminator: disc,
    owner,
    farm,
    staked,
    rewardDebt,
    lockEnd,
  };
}

// ============================================================================
// Lottery Parsing - matches C struct in aex402.c lines 307-320
// ============================================================================

export function parseLottery(data: Buffer): Lottery | null {
  if (data.length < 152) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.LOTTERY)) return null;

  let offset = 8;

  const pool = readPubkey(data, offset); offset += 32;
  const authority = readPubkey(data, offset); offset += 32;
  const lotteryVault = readPubkey(data, offset); offset += 32;
  const ticketPrice = readU64(data, offset); offset += 8;
  const totalTickets = readU64(data, offset); offset += 8;
  const prizePool = readU64(data, offset); offset += 8;
  const endTime = readI64(data, offset); offset += 8;
  const winningTicket = readU64(data, offset); offset += 8;
  const drawn = readU8(data, offset) !== 0; offset += 1;
  const claimed = readU8(data, offset) !== 0; offset += 1;
  // _pad[6]

  return {
    discriminator: disc,
    pool,
    authority,
    lotteryVault,
    ticketPrice,
    totalTickets,
    prizePool,
    endTime,
    winningTicket,
    drawn,
    claimed,
  };
}

// ============================================================================
// LotteryEntry Parsing - matches C struct in aex402.c lines 323-329
// ============================================================================

export function parseLotteryEntry(data: Buffer): LotteryEntry | null {
  if (data.length < 88) return null;

  const disc = data.slice(0, 8);
  if (!disc.equals(ACCOUNT_DISCRIMINATORS.LOTENTRY)) return null;

  let offset = 8;

  const owner = readPubkey(data, offset); offset += 32;
  const lottery = readPubkey(data, offset); offset += 32;
  const ticketStart = readU64(data, offset); offset += 8;
  const ticketCount = readU64(data, offset); offset += 8;

  return {
    discriminator: disc,
    owner,
    lottery,
    ticketStart,
    ticketCount,
  };
}

// ============================================================================
// Fetch Helpers
// ============================================================================

export async function fetchPool(
  connection: Connection,
  address: PublicKey,
): Promise<Pool | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parsePool(info.data as Buffer);
}

export async function fetchNPool(
  connection: Connection,
  address: PublicKey,
): Promise<NPool | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parseNPool(info.data as Buffer);
}

export async function fetchFarm(
  connection: Connection,
  address: PublicKey,
): Promise<Farm | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parseFarm(info.data as Buffer);
}

export async function fetchUserFarm(
  connection: Connection,
  address: PublicKey,
): Promise<UserFarm | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parseUserFarm(info.data as Buffer);
}

export async function fetchLottery(
  connection: Connection,
  address: PublicKey,
): Promise<Lottery | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parseLottery(info.data as Buffer);
}

export async function fetchLotteryEntry(
  connection: Connection,
  address: PublicKey,
): Promise<LotteryEntry | null> {
  const info = await connection.getAccountInfo(address);
  if (!info) return null;
  return parseLotteryEntry(info.data as Buffer);
}

// ============================================================================
// PDA Derivation
// ============================================================================

export function derivePoolPda(
  mint0: PublicKey,
  mint1: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('pool'), mint0.toBuffer(), mint1.toBuffer()],
    programId,
  );
}

export function deriveFarmPda(
  pool: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('farm'), pool.toBuffer()],
    programId,
  );
}

export function deriveUserFarmPda(
  farm: PublicKey,
  user: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('user_farm'), farm.toBuffer(), user.toBuffer()],
    programId,
  );
}

export function deriveLotteryPda(
  pool: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('lottery'), pool.toBuffer()],
    programId,
  );
}

export function deriveLotteryEntryPda(
  lottery: PublicKey,
  user: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('lottery_entry'), lottery.toBuffer(), user.toBuffer()],
    programId,
  );
}
