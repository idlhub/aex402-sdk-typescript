import {
  PublicKey,
  TransactionInstruction,
  SystemProgram,
} from '@solana/web3.js';
import BN from 'bn.js';
import { PROGRAM_ID, VPOOL_DISCRIMINATORS, deriveGlobalPDA } from './constants';
import {
  CreateVPoolArgs,
  VPoolBuyArgs,
  VPoolSellArgs,
  VPoolGraduateArgs,
  VPoolClaimArgs,
  VPoolFlushArgs,
} from './types';

// =============================================================================
// Buffer Helpers
// =============================================================================

function writeU8(buf: Buffer, value: number, offset: number): number {
  buf.writeUInt8(value, offset);
  return offset + 1;
}

function writeU32(buf: Buffer, value: number, offset: number): number {
  buf.writeUInt32LE(value, offset);
  return offset + 4;
}

function writeU64(buf: Buffer, value: BN, offset: number): number {
  const bytes = value.toArray('le', 8);
  for (let i = 0; i < 8; i++) {
    buf[offset + i] = bytes[i] || 0;
  }
  return offset + 8;
}

function writeString(buf: Buffer, value: string, offset: number, maxLen: number): number {
  const strBuf = Buffer.from(value.slice(0, maxLen));
  strBuf.copy(buf, offset);
  return offset + maxLen;
}

// =============================================================================
// initglobal - Initialize Global PDA (one-time)
// =============================================================================

/**
 * Create instruction to initialize the global virtual pool PDA
 * This is called once at deployment
 */
export function initGlobalInstruction(
  payer: PublicKey,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId,
    data: VPOOL_DISCRIMINATORS.INITGLOBAL,
  });
}

// =============================================================================
// vpcreate - Create Virtual Pool
// =============================================================================

/**
 * Create instruction to create a new virtual pool
 * Returns the slot_index in transaction return data
 */
export function createVPoolInstruction(
  creator: PublicKey,
  args: CreateVPoolArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);

  // Data: disc(8) + name(32) + symbol(8) + uri(128) + basePrice(8) + slope(8) + totalSupply(8)
  const data = Buffer.alloc(200);
  VPOOL_DISCRIMINATORS.VPCREATE.copy(data, 0);

  let offset = 8;
  offset = writeString(data, args.name, offset, 32);
  offset = writeString(data, args.symbol, offset, 8);
  offset = writeString(data, args.uri, offset, 128);
  offset = writeU64(data, args.basePrice, offset);
  offset = writeU64(data, args.slope, offset);
  writeU64(data, args.totalSupply, offset);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// vpbuy - Buy Virtual Tokens
// =============================================================================

/**
 * Create instruction to buy tokens from a virtual pool
 */
export function vpBuyInstruction(
  user: PublicKey,
  args: VPoolBuyArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);

  // Data: disc(8) + slot_index(4) + sol_amount(8)
  const data = Buffer.alloc(20);
  VPOOL_DISCRIMINATORS.VPBUY.copy(data, 0);
  writeU32(data, args.slotIndex, 8);
  writeU64(data, args.solAmount, 12);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// vpsell - Sell Virtual Tokens
// =============================================================================

/**
 * Create instruction to sell tokens back to a virtual pool
 */
export function vpSellInstruction(
  user: PublicKey,
  args: VPoolSellArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);

  // Data: disc(8) + slot_index(4) + token_amount(8)
  const data = Buffer.alloc(20);
  VPOOL_DISCRIMINATORS.VPSELL.copy(data, 0);
  writeU32(data, args.slotIndex, 8);
  writeU64(data, args.tokenAmount, 12);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// vpgrad - Graduate Pool
// =============================================================================

/**
 * Create instruction to graduate a virtual pool to a real AMM pool
 * Creates Token-2022 mint and initializes farming
 */
export function vpGraduateInstruction(
  triggerer: PublicKey,
  mintPDA: PublicKey,
  ammPool: PublicKey,
  farmingState: PublicKey,
  args: VPoolGraduateArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);
  const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

  // Data: disc(8) + slot_index(4)
  const data = Buffer.alloc(12);
  VPOOL_DISCRIMINATORS.VPGRAD.copy(data, 0);
  writeU32(data, args.slotIndex, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: triggerer, isSigner: true, isWritable: true },
      { pubkey: mintPDA, isSigner: false, isWritable: true },
      { pubkey: ammPool, isSigner: false, isWritable: true },
      { pubkey: farmingState, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_2022_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// vpclaim - Claim Vested Tokens
// =============================================================================

/**
 * Create instruction to claim vested tokens post-graduation
 */
export function vpClaimInstruction(
  user: PublicKey,
  claimPDA: PublicKey,
  realMint: PublicKey,
  userTokenAccount: PublicKey,
  args: VPoolClaimArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);
  const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

  // Data: disc(8) + slot_index(4)
  const data = Buffer.alloc(12);
  VPOOL_DISCRIMINATORS.VPCLAIM.copy(data, 0);
  writeU32(data, args.slotIndex, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: claimPDA, isSigner: false, isWritable: true },
      { pubkey: realMint, isSigner: false, isWritable: true },
      { pubkey: userTokenAccount, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// claimcrt - Creator Claim
// =============================================================================

/**
 * Create instruction for creator to claim vested tokens
 */
export function claimCreatorInstruction(
  creator: PublicKey,
  realMint: PublicKey,
  creatorTokenAccount: PublicKey,
  slotIndex: number,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);
  const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

  // Data: disc(8) + slot_index(4)
  const data = Buffer.alloc(12);
  VPOOL_DISCRIMINATORS.CLAIMCRT.copy(data, 0);
  writeU32(data, slotIndex, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: realMint, isSigner: false, isWritable: true },
      { pubkey: creatorTokenAccount, isSigner: false, isWritable: true },
      { pubkey: creator, isSigner: true, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}

// =============================================================================
// vpflush - Flush Stale Pool
// =============================================================================

/**
 * Create instruction to flush a stale virtual pool
 * Caller gets 0.1% reward, rest goes to fee_balance
 */
export function vpFlushInstruction(
  caller: PublicKey,
  args: VPoolFlushArgs,
  programId: PublicKey = PROGRAM_ID,
): TransactionInstruction {
  const [globalPDA] = deriveGlobalPDA(programId);

  // Data: disc(8) + slot_index(4)
  const data = Buffer.alloc(12);
  VPOOL_DISCRIMINATORS.VPFLUSH.copy(data, 0);
  writeU32(data, args.slotIndex, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: globalPDA, isSigner: false, isWritable: true },
      { pubkey: caller, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId,
    data,
  });
}
