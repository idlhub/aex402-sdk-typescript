import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
  Signer,
} from '@solana/web3.js';
import { getAssociatedTokenAddress, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import BN from 'bn.js';
import { PROGRAM_ID, TwapWindow, DEFAULT_FEE_BPS } from './constants';
import { Pool, NPool, Farm, TwapResult, decodeTwapResult } from './types';
import * as ix from './instructions';
import * as accounts from './accounts';
import * as math from './math';

export interface SwapParams {
  pool: PublicKey;
  userToken0: PublicKey;
  userToken1: PublicKey;
  amountIn: BN;
  minOut: BN;
  direction: 'token0to1' | 'token1to0';
}

export interface AddLiquidityParams {
  pool: PublicKey;
  userToken0: PublicKey;
  userToken1: PublicKey;
  userLp: PublicKey;
  amount0: BN;
  amount1: BN;
  minLp: BN;
}

export interface RemoveLiquidityParams {
  pool: PublicKey;
  userToken0: PublicKey;
  userToken1: PublicKey;
  userLp: PublicKey;
  lpAmount: BN;
  min0: BN;
  min1: BN;
}

/**
 * AeX402 Client
 * High-level interface for interacting with the AMM
 */
export class AeX402Client {
  connection: Connection;
  programId: PublicKey;

  constructor(connection: Connection, programId: PublicKey = PROGRAM_ID) {
    this.connection = connection;
    this.programId = programId;
  }

  // ========== Account Fetching ==========

  async getPool(address: PublicKey): Promise<Pool | null> {
    return accounts.fetchPool(this.connection, address);
  }

  async getNPool(address: PublicKey): Promise<NPool | null> {
    return accounts.fetchNPool(this.connection, address);
  }

  async getFarm(address: PublicKey): Promise<Farm | null> {
    return accounts.fetchFarm(this.connection, address);
  }

  // ========== Swap ==========

  async swap(
    params: SwapParams,
    user: Signer,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
  ): Promise<string> {
    const pool = await this.getPool(params.pool);
    if (!pool) throw new Error('Pool not found');

    const instruction = params.direction === 'token0to1'
      ? ix.swapT0T1Instruction(
          params.pool,
          pool.vault0,
          pool.vault1,
          params.userToken0,
          params.userToken1,
          user.publicKey,
          { amountIn: params.amountIn, minOut: params.minOut },
          tokenProgram,
        )
      : ix.swapT1T0Instruction(
          params.pool,
          pool.vault0,
          pool.vault1,
          params.userToken0,
          params.userToken1,
          user.publicKey,
          { amountIn: params.amountIn, minOut: params.minOut },
          tokenProgram,
        );

    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  /**
   * Simulate swap and return expected output
   */
  async simulateSwap(
    poolAddress: PublicKey,
    amountIn: BN,
    direction: 'token0to1' | 'token1to0',
  ): Promise<BN | null> {
    const pool = await this.getPool(poolAddress);
    if (!pool) return null;

    const [balIn, balOut] = direction === 'token0to1'
      ? [pool.bal0, pool.bal1]
      : [pool.bal1, pool.bal0];

    const now = new BN(Math.floor(Date.now() / 1000));
    const currentAmp = math.getCurrentAmp(
      pool.amp,
      pool.targetAmp,
      pool.rampStart,
      pool.rampStop,
      now,
    );

    return math.simulateSwap(balIn, balOut, amountIn, currentAmp, pool.feeBps);
  }

  // ========== Liquidity ==========

  async addLiquidity(
    params: AddLiquidityParams,
    user: Signer,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
  ): Promise<string> {
    const pool = await this.getPool(params.pool);
    if (!pool) throw new Error('Pool not found');

    const instruction = ix.addLiquidityInstruction(
      params.pool,
      pool.vault0,
      pool.vault1,
      pool.lpMint,
      params.userToken0,
      params.userToken1,
      params.userLp,
      user.publicKey,
      { amount0: params.amount0, amount1: params.amount1, minLp: params.minLp },
      tokenProgram,
    );

    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  async removeLiquidity(
    params: RemoveLiquidityParams,
    user: Signer,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID,
  ): Promise<string> {
    const pool = await this.getPool(params.pool);
    if (!pool) throw new Error('Pool not found');

    const instruction = ix.removeLiquidityInstruction(
      params.pool,
      pool.vault0,
      pool.vault1,
      pool.lpMint,
      params.userToken0,
      params.userToken1,
      params.userLp,
      user.publicKey,
      { lpAmount: params.lpAmount, min0: params.min0, min1: params.min1 },
      tokenProgram,
    );

    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  /**
   * Calculate expected LP tokens for deposit
   */
  async simulateAddLiquidity(
    poolAddress: PublicKey,
    amount0: BN,
    amount1: BN,
  ): Promise<BN | null> {
    const pool = await this.getPool(poolAddress);
    if (!pool) return null;

    const now = new BN(Math.floor(Date.now() / 1000));
    const currentAmp = math.getCurrentAmp(
      pool.amp,
      pool.targetAmp,
      pool.rampStart,
      pool.rampStop,
      now,
    );

    return math.calcLpTokens(
      amount0,
      amount1,
      pool.bal0,
      pool.bal1,
      pool.lpSupply,
      currentAmp,
    );
  }

  // ========== Admin ==========

  async pause(
    pool: PublicKey,
    authority: Signer,
    paused: boolean,
  ): Promise<string> {
    const instruction = ix.setPauseInstruction(pool, authority.publicKey, paused);
    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [authority]);
  }

  async updateFee(
    pool: PublicKey,
    authority: Signer,
    feeBps: BN,
  ): Promise<string> {
    const instruction = ix.updateFeeInstruction(pool, authority.publicKey, { feeBps });
    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [authority]);
  }

  async commitAmpChange(
    pool: PublicKey,
    authority: Signer,
    targetAmp: BN,
  ): Promise<string> {
    const instruction = ix.commitAmpInstruction(pool, authority.publicKey, { targetAmp });
    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [authority]);
  }

  async rampAmp(
    pool: PublicKey,
    authority: Signer,
    targetAmp: BN,
    duration: BN,
  ): Promise<string> {
    const instruction = ix.rampAmpInstruction(pool, authority.publicKey, { targetAmp, duration });
    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [authority]);
  }

  async stopRamp(
    pool: PublicKey,
    authority: Signer,
  ): Promise<string> {
    const instruction = ix.stopRampInstruction(pool, authority.publicKey);
    const tx = new Transaction().add(instruction);
    return sendAndConfirmTransaction(this.connection, tx, [authority]);
  }

  // ========== Analytics ==========

  /**
   * Get pool statistics
   */
  async getPoolStats(poolAddress: PublicKey): Promise<{
    tvl: { token0: BN; token1: BN };
    volume24h: BN;
    swapCount: number;
    feeBps: BN;
    amp: BN;
    virtualPrice: BN | null;
  } | null> {
    const pool = await this.getPool(poolAddress);
    if (!pool) return null;

    const now = new BN(Math.floor(Date.now() / 1000));
    const currentAmp = math.getCurrentAmp(
      pool.amp,
      pool.targetAmp,
      pool.rampStart,
      pool.rampStop,
      now,
    );

    const virtualPrice = math.calcVirtualPrice(
      pool.bal0,
      pool.bal1,
      pool.lpSupply,
      currentAmp,
    );

    return {
      tvl: { token0: pool.bal0, token1: pool.bal1 },
      volume24h: pool.vol0.add(pool.vol1), // Total volume from both tokens
      swapCount: pool.tradeCount.toNumber(),
      feeBps: pool.feeBps,
      amp: currentAmp,
      virtualPrice,
    };
  }

  /**
   * Get OHLCV candles
   */
  async getCandles(
    poolAddress: PublicKey,
    type: 'hourly' | 'daily',
  ): Promise<Array<{ open: number; high: number; low: number; close: number; volume: number }> | null> {
    const pool = await this.getPool(poolAddress);
    if (!pool) return null;

    const candles = type === 'hourly' ? pool.hourlyCandles : pool.dailyCandles;
    
    return candles.map(c => ({
      open: c.open / 1e6,
      high: (c.open + c.highD) / 1e6,
      low: (c.open - c.lowD) / 1e6,
      close: (c.open + c.closeD) / 1e6,
      volume: c.volume,
    }));
  }

  // ========== Utilities ==========

  /**
   * Calculate price impact for a swap
   */
  async getPriceImpact(
    poolAddress: PublicKey,
    amountIn: BN,
    direction: 'token0to1' | 'token1to0',
  ): Promise<number | null> {
    const pool = await this.getPool(poolAddress);
    if (!pool) return null;

    const [balIn, balOut] = direction === 'token0to1'
      ? [pool.bal0, pool.bal1]
      : [pool.bal1, pool.bal0];

    const now = new BN(Math.floor(Date.now() / 1000));
    const currentAmp = math.getCurrentAmp(
      pool.amp,
      pool.targetAmp,
      pool.rampStart,
      pool.rampStop,
      now,
    );

    return math.calcPriceImpact(balIn, balOut, amountIn, currentAmp, pool.feeBps);
  }

  /**
   * Get minimum output with slippage
   */
  getMinOutput(expectedOutput: BN, slippageBps: number): BN {
    return math.calcMinOutput(expectedOutput, slippageBps);
  }
}

// Export singleton factory
export function createClient(
  connection: Connection,
  programId?: PublicKey,
): AeX402Client {
  return new AeX402Client(connection, programId);
}

// Backwards compatibility alias
export const StableSwapClient = AeX402Client;
