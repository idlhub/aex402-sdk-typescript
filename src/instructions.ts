import {
  PublicKey,
  TransactionInstruction,
  SystemProgram,
} from '@solana/web3.js';
import BN from 'bn.js';
import { PROGRAM_ID, DISCRIMINATORS, TOKEN_PROGRAM_ID, TwapWindow } from './constants';
import {
  CreatePoolArgs, SwapArgs, SwapSimpleArgs, SwapNArgs,
  AddLiqArgs, AddLiq1Args, RemLiqArgs, UpdateFeeArgs,
  CommitAmpArgs, RampAmpArgs, CreateFarmArgs, StakeArgs,
  LockLpArgs, EnterLotteryArgs, DrawLotteryArgs,
} from './types';

// ============================================================================
// Helper Functions
// ============================================================================

function writeU8(buf: Buffer, value: number, offset: number): number {
  buf.writeUInt8(value, offset);
  return offset + 1;
}

function writeU64(buf: Buffer, value: BN, offset: number): number {
  const bytes = value.toArray('le', 8);
  for (let i = 0; i < 8; i++) {
    buf[offset + i] = bytes[i] || 0;
  }
  return offset + 8;
}

function writeI64(buf: Buffer, value: BN, offset: number): number {
  return writeU64(buf, value, offset);
}

// ============================================================================
// Pool Creation Instructions
// ============================================================================

export function createPoolInstruction(
  pool: PublicKey,
  mint0: PublicKey,
  mint1: PublicKey,
  authority: PublicKey,
  args: CreatePoolArgs,
): TransactionInstruction {
  const data = Buffer.alloc(17);
  DISCRIMINATORS.CREATEPOOL.copy(data, 0);
  writeU64(data, args.amp, 8);
  writeU8(data, args.bump, 16);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: mint0, isSigner: false, isWritable: false },
      { pubkey: mint1, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function initT0VaultInstruction(
  pool: PublicKey,
  vault: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.INITT0V,
  });
}

export function initT1VaultInstruction(
  pool: PublicKey,
  vault: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.INITT1V,
  });
}

export function initLpMintInstruction(
  pool: PublicKey,
  lpMint: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: lpMint, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.INITLPM,
  });
}

// ============================================================================
// Swap Instructions
// ============================================================================

export function swapInstruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  userToken0: PublicKey,
  userToken1: PublicKey,
  user: PublicKey,
  args: SwapArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(34);
  DISCRIMINATORS.SWAP.copy(data, 0);
  let offset = 8;
  offset = writeU8(data, args.from, offset);
  offset = writeU8(data, args.to, offset);
  offset = writeU64(data, args.amountIn, offset);
  offset = writeU64(data, args.minOut, offset);
  writeI64(data, args.deadline, offset);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: userToken0, isSigner: false, isWritable: true },
      { pubkey: userToken1, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function swapT0T1Instruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  userToken0: PublicKey,
  userToken1: PublicKey,
  user: PublicKey,
  args: SwapSimpleArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(24);
  DISCRIMINATORS.SWAPT0T1.copy(data, 0);
  writeU64(data, args.amountIn, 8);
  writeU64(data, args.minOut, 16);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: userToken0, isSigner: false, isWritable: true },
      { pubkey: userToken1, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function swapT1T0Instruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  userToken0: PublicKey,
  userToken1: PublicKey,
  user: PublicKey,
  args: SwapSimpleArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(24);
  DISCRIMINATORS.SWAPT1T0.copy(data, 0);
  writeU64(data, args.amountIn, 8);
  writeU64(data, args.minOut, 16);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: userToken0, isSigner: false, isWritable: true },
      { pubkey: userToken1, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function swapNInstruction(
  pool: PublicKey,
  vaultIn: PublicKey,
  vaultOut: PublicKey,
  userTokenIn: PublicKey,
  userTokenOut: PublicKey,
  user: PublicKey,
  args: SwapNArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(26);
  DISCRIMINATORS.SWAPN.copy(data, 0);
  let offset = 8;
  offset = writeU8(data, args.fromIdx, offset);
  offset = writeU8(data, args.toIdx, offset);
  offset = writeU64(data, args.amountIn, offset);
  writeU64(data, args.minOut, offset);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vaultIn, isSigner: false, isWritable: true },
      { pubkey: vaultOut, isSigner: false, isWritable: true },
      { pubkey: userTokenIn, isSigner: false, isWritable: true },
      { pubkey: userTokenOut, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

// ============================================================================
// Liquidity Instructions
// ============================================================================

export function addLiquidityInstruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  lpMint: PublicKey,
  userToken0: PublicKey,
  userToken1: PublicKey,
  userLp: PublicKey,
  user: PublicKey,
  args: AddLiqArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(32);
  DISCRIMINATORS.ADDLIQ.copy(data, 0);
  writeU64(data, args.amount0, 8);
  writeU64(data, args.amount1, 16);
  writeU64(data, args.minLp, 24);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: lpMint, isSigner: false, isWritable: true },
      { pubkey: userToken0, isSigner: false, isWritable: true },
      { pubkey: userToken1, isSigner: false, isWritable: true },
      { pubkey: userLp, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function addLiquidity1Instruction(
  pool: PublicKey,
  vaultIn: PublicKey,
  lpMint: PublicKey,
  userTokenIn: PublicKey,
  userLp: PublicKey,
  user: PublicKey,
  args: AddLiq1Args,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(24);
  DISCRIMINATORS.ADDLIQ1.copy(data, 0);
  writeU64(data, args.amountIn, 8);
  writeU64(data, args.minLp, 16);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vaultIn, isSigner: false, isWritable: true },
      { pubkey: lpMint, isSigner: false, isWritable: true },
      { pubkey: userTokenIn, isSigner: false, isWritable: true },
      { pubkey: userLp, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function removeLiquidityInstruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  lpMint: PublicKey,
  userToken0: PublicKey,
  userToken1: PublicKey,
  userLp: PublicKey,
  user: PublicKey,
  args: RemLiqArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(32);
  DISCRIMINATORS.REMLIQ.copy(data, 0);
  writeU64(data, args.lpAmount, 8);
  writeU64(data, args.min0, 16);
  writeU64(data, args.min1, 24);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: lpMint, isSigner: false, isWritable: true },
      { pubkey: userToken0, isSigner: false, isWritable: true },
      { pubkey: userToken1, isSigner: false, isWritable: true },
      { pubkey: userLp, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

// ============================================================================
// Admin Instructions
// ============================================================================

export function setPauseInstruction(
  pool: PublicKey,
  authority: PublicKey,
  paused: boolean,
): TransactionInstruction {
  const data = Buffer.alloc(9);
  DISCRIMINATORS.SETPAUSE.copy(data, 0);
  data[8] = paused ? 1 : 0;

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function updateFeeInstruction(
  pool: PublicKey,
  authority: PublicKey,
  args: UpdateFeeArgs,
): TransactionInstruction {
  const data = Buffer.alloc(16);
  DISCRIMINATORS.UPDFEE.copy(data, 0);
  writeU64(data, args.feeBps, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function withdrawFeeInstruction(
  pool: PublicKey,
  vault0: PublicKey,
  vault1: PublicKey,
  dest0: PublicKey,
  dest1: PublicKey,
  authority: PublicKey,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: vault0, isSigner: false, isWritable: true },
      { pubkey: vault1, isSigner: false, isWritable: true },
      { pubkey: dest0, isSigner: false, isWritable: true },
      { pubkey: dest1, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.WDRAWFEE,
  });
}

export function commitAmpInstruction(
  pool: PublicKey,
  authority: PublicKey,
  args: CommitAmpArgs,
): TransactionInstruction {
  const data = Buffer.alloc(16);
  DISCRIMINATORS.COMMITAMP.copy(data, 0);
  writeU64(data, args.targetAmp, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function rampAmpInstruction(
  pool: PublicKey,
  authority: PublicKey,
  args: RampAmpArgs,
): TransactionInstruction {
  const data = Buffer.alloc(24);
  DISCRIMINATORS.RAMPAMP.copy(data, 0);
  writeU64(data, args.targetAmp, 8);
  writeI64(data, args.duration, 16);

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function stopRampInstruction(
  pool: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.STOPRAMP,
  });
}

export function initAuthTransferInstruction(
  pool: PublicKey,
  authority: PublicKey,
  newAuthority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: newAuthority, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.INITAUTH,
  });
}

export function completeAuthTransferInstruction(
  pool: PublicKey,
  newAuthority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: newAuthority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.COMPLAUTH,
  });
}

export function cancelAuthTransferInstruction(
  pool: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.CANCELAUTH,
  });
}

// ============================================================================
// Farming Instructions
// ============================================================================

export function createFarmInstruction(
  farm: PublicKey,
  pool: PublicKey,
  rewardMint: PublicKey,
  authority: PublicKey,
  args: CreateFarmArgs,
): TransactionInstruction {
  const data = Buffer.alloc(32);
  DISCRIMINATORS.CREATEFARM.copy(data, 0);
  writeU64(data, args.rewardRate, 8);
  writeI64(data, args.startTime, 16);
  writeI64(data, args.endTime, 24);

  return new TransactionInstruction({
    keys: [
      { pubkey: farm, isSigner: false, isWritable: true },
      { pubkey: pool, isSigner: false, isWritable: false },
      { pubkey: rewardMint, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function stakeLpInstruction(
  userPosition: PublicKey,
  farm: PublicKey,
  userLp: PublicKey,
  lpVault: PublicKey,
  user: PublicKey,
  args: StakeArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(16);
  DISCRIMINATORS.STAKELP.copy(data, 0);
  writeU64(data, args.amount, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: userPosition, isSigner: false, isWritable: true },
      { pubkey: farm, isSigner: false, isWritable: true },
      { pubkey: userLp, isSigner: false, isWritable: true },
      { pubkey: lpVault, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function unstakeLpInstruction(
  userPosition: PublicKey,
  farm: PublicKey,
  userLp: PublicKey,
  lpVault: PublicKey,
  user: PublicKey,
  args: StakeArgs,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const data = Buffer.alloc(16);
  DISCRIMINATORS.UNSTAKELP.copy(data, 0);
  writeU64(data, args.amount, 8);

  return new TransactionInstruction({
    keys: [
      { pubkey: userPosition, isSigner: false, isWritable: true },
      { pubkey: farm, isSigner: false, isWritable: true },
      { pubkey: userLp, isSigner: false, isWritable: true },
      { pubkey: lpVault, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}

export function claimFarmInstruction(
  userPosition: PublicKey,
  farm: PublicKey,
  pool: PublicKey,
  rewardVault: PublicKey,
  userReward: PublicKey,
  user: PublicKey,
  tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  return new TransactionInstruction({
    keys: [
      { pubkey: userPosition, isSigner: false, isWritable: true },
      { pubkey: farm, isSigner: false, isWritable: true },
      { pubkey: pool, isSigner: false, isWritable: false },
      { pubkey: rewardVault, isSigner: false, isWritable: true },
      { pubkey: userReward, isSigner: false, isWritable: true },
      { pubkey: user, isSigner: true, isWritable: false },
      { pubkey: tokenProgram, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: DISCRIMINATORS.CLAIMFARM,
  });
}

// ============================================================================
// TWAP Oracle Instruction
// ============================================================================

export function getTwapInstruction(
  pool: PublicKey,
  window: TwapWindow,
): TransactionInstruction {
  const data = Buffer.alloc(9);
  DISCRIMINATORS.GETTWAP.copy(data, 0);
  data[8] = window;

  return new TransactionInstruction({
    keys: [
      { pubkey: pool, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data,
  });
}
