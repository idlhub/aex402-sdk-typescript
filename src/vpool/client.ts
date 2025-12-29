import {
  Connection,
  PublicKey,
  Transaction,
  Signer,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import BN from 'bn.js';
import {
  GlobalHeader,
  VPoolSlot,
  VPoolClaimPDA,
  VPoolStats,
  BuySimulation,
  SellSimulation,
  CreateVPoolArgs,
  SlotStatus,
} from './types';
import {
  PROGRAM_ID,
  deriveGlobalPDA,
  deriveMintPDA,
  deriveClaimPDA,
  deriveFarmingStatePDA,
} from './constants';
import * as accounts from './accounts';
import * as instructions from './instructions';
import * as math from './math';

/**
 * High-level client for interacting with Virtual Pools
 */
export class VPoolClient {
  readonly connection: Connection;
  readonly programId: PublicKey;
  readonly globalPDA: PublicKey;

  constructor(
    connection: Connection,
    programId: PublicKey = PROGRAM_ID,
  ) {
    this.connection = connection;
    this.programId = programId;
    [this.globalPDA] = deriveGlobalPDA(programId);
  }

  // ===========================================================================
  // Read Operations
  // ===========================================================================

  /**
   * Get the global header with pool counts and fee balance
   */
  async getGlobalHeader(): Promise<GlobalHeader | null> {
    return accounts.fetchGlobalHeader(this.connection, this.programId);
  }

  /**
   * Get a specific slot by index
   */
  async getSlot(slotIndex: number): Promise<VPoolSlot | null> {
    return accounts.fetchVPoolSlot(this.connection, slotIndex, this.programId);
  }

  /**
   * Get all active virtual pools
   */
  async getActiveSlots(): Promise<VPoolSlot[]> {
    return accounts.fetchActiveSlots(this.connection, this.programId);
  }

  /**
   * Find first available slot (free or flushed)
   */
  async findFreeSlot(): Promise<number | null> {
    return accounts.findFreeSlot(this.connection, this.programId);
  }

  /**
   * Get claim PDA for a holder
   */
  async getClaimPDA(
    poolId: number,
    wallet: PublicKey,
  ): Promise<VPoolClaimPDA | null> {
    return accounts.fetchClaimPDA(
      this.connection,
      poolId,
      wallet,
      this.programId,
    );
  }

  /**
   * Get pool statistics for a slot
   */
  async getPoolStats(slotIndex: number): Promise<VPoolStats | null> {
    const slot = await this.getSlot(slotIndex);
    if (!slot || slot.status !== SlotStatus.Active) return null;
    return math.calcPoolStats(slot);
  }

  // ===========================================================================
  // Simulation
  // ===========================================================================

  /**
   * Simulate a buy and get expected tokens out
   */
  async simulateBuy(
    slotIndex: number,
    solAmount: BN,
  ): Promise<BuySimulation | null> {
    const slot = await this.getSlot(slotIndex);
    if (!slot || slot.status !== SlotStatus.Active) return null;
    return math.simulateBuy(slot, solAmount);
  }

  /**
   * Simulate a sell and get expected SOL out
   */
  async simulateSell(
    slotIndex: number,
    tokenAmount: BN,
  ): Promise<SellSimulation | null> {
    const slot = await this.getSlot(slotIndex);
    if (!slot || slot.status !== SlotStatus.Active) return null;
    return math.simulateSell(slot, tokenAmount);
  }

  /**
   * Check if a pool can graduate
   */
  async canGraduate(slotIndex: number): Promise<boolean> {
    const slot = await this.getSlot(slotIndex);
    if (!slot || slot.status !== SlotStatus.Active) return false;
    return math.canGraduate(slot);
  }

  /**
   * Get graduation target for a pool
   */
  async getGraduationTarget(slotIndex: number): Promise<BN | null> {
    const slot = await this.getSlot(slotIndex);
    if (!slot) return null;
    return math.calcGraduationTarget(slot.totalBuySol, slot.totalSellSol);
  }

  // ===========================================================================
  // Write Operations
  // ===========================================================================

  /**
   * Create a new virtual pool
   * @returns Transaction signature and assigned slot index
   */
  async createPool(
    creator: Signer,
    args: CreateVPoolArgs,
  ): Promise<{ signature: string; slotIndex: number }> {
    const ix = instructions.createVPoolInstruction(
      creator.publicKey,
      args,
      this.programId,
    );

    const tx = new Transaction().add(ix);
    const signature = await sendAndConfirmTransaction(
      this.connection,
      tx,
      [creator],
    );

    // Find the newly created slot
    const header = await this.getGlobalHeader();
    const slotIndex = header ? header.activePools - 1 : 0;

    return { signature, slotIndex };
  }

  /**
   * Buy tokens from a virtual pool
   */
  async buy(
    user: Signer,
    slotIndex: number,
    solAmount: BN,
  ): Promise<string> {
    const ix = instructions.vpBuyInstruction(
      user.publicKey,
      { slotIndex, solAmount },
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  /**
   * Sell tokens back to a virtual pool
   */
  async sell(
    user: Signer,
    slotIndex: number,
    tokenAmount: BN,
  ): Promise<string> {
    const ix = instructions.vpSellInstruction(
      user.publicKey,
      { slotIndex, tokenAmount },
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  /**
   * Graduate a pool to real AMM
   */
  async graduate(
    triggerer: Signer,
    slotIndex: number,
    ammPool: PublicKey,
  ): Promise<string> {
    const slot = await this.getSlot(slotIndex);
    if (!slot) throw new Error('Slot not found');

    const [mintPDA] = deriveMintPDA(slot.poolId, this.programId);
    const [farmingState] = deriveFarmingStatePDA(ammPool, this.programId);

    const ix = instructions.vpGraduateInstruction(
      triggerer.publicKey,
      mintPDA,
      ammPool,
      farmingState,
      { slotIndex },
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [triggerer]);
  }

  /**
   * Claim vested tokens post-graduation
   */
  async claim(
    user: Signer,
    slotIndex: number,
    userTokenAccount: PublicKey,
  ): Promise<string> {
    const slot = await this.getSlot(slotIndex);
    if (!slot) throw new Error('Slot not found');
    if (slot.status !== SlotStatus.Graduated) {
      throw new Error('Pool not graduated');
    }

    const [claimPDA] = deriveClaimPDA(
      slot.poolId,
      user.publicKey,
      this.programId,
    );

    const ix = instructions.vpClaimInstruction(
      user.publicKey,
      claimPDA,
      slot.realMint,
      userTokenAccount,
      { slotIndex },
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [user]);
  }

  /**
   * Claim creator tokens post-graduation
   */
  async claimCreator(
    creator: Signer,
    slotIndex: number,
    creatorTokenAccount: PublicKey,
  ): Promise<string> {
    const slot = await this.getSlot(slotIndex);
    if (!slot) throw new Error('Slot not found');
    if (slot.status !== SlotStatus.Graduated) {
      throw new Error('Pool not graduated');
    }

    const ix = instructions.claimCreatorInstruction(
      creator.publicKey,
      slot.realMint,
      creatorTokenAccount,
      slotIndex,
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [creator]);
  }

  /**
   * Flush a stale pool and earn 0.1% reward
   */
  async flush(
    caller: Signer,
    slotIndex: number,
  ): Promise<string> {
    const ix = instructions.vpFlushInstruction(
      caller.publicKey,
      { slotIndex },
      this.programId,
    );

    const tx = new Transaction().add(ix);
    return sendAndConfirmTransaction(this.connection, tx, [caller]);
  }

  // ===========================================================================
  // Utility Methods
  // ===========================================================================

  /**
   * Get mint PDA for a pool
   */
  getMintPDA(poolId: number): PublicKey {
    const [pda] = deriveMintPDA(poolId, this.programId);
    return pda;
  }

  /**
   * Get claim PDA address for a holder
   */
  getClaimPDAAddress(poolId: number, wallet: PublicKey): PublicKey {
    const [pda] = deriveClaimPDA(poolId, wallet, this.programId);
    return pda;
  }

  /**
   * Get farming state PDA for an AMM pool
   */
  getFarmingStatePDA(ammPool: PublicKey): PublicKey {
    const [pda] = deriveFarmingStatePDA(ammPool, this.programId);
    return pda;
  }
}

/**
 * Create a VPoolClient instance
 */
export function createVPoolClient(
  connection: Connection,
  programId?: PublicKey,
): VPoolClient {
  return new VPoolClient(connection, programId);
}
