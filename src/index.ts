/**
 * AeX402 SDK - Hybrid StableSwap AMM with Virtual Pools on Solana
 *
 * @packageDocumentation
 */

// =============================================================================
// Core AMM (StableSwap)
// =============================================================================

// Constants
export * from './constants';

// Types
export * from './types';

// Instructions
export * from './instructions';

// Account parsing
export * from './accounts';

// Math utilities
export * as math from './math';

// High-level client
export { AeX402Client, StableSwapClient, createClient } from './client';
export type { SwapParams, AddLiquidityParams, RemoveLiquidityParams } from './client';

// =============================================================================
// Virtual Pools (Graduation System)
// =============================================================================

// Re-export entire vpool module
export * as vpool from './vpool';

// Convenience re-exports for common vpool usage
export { VPoolClient, createVPoolClient } from './vpool/client';
export type {
  GlobalHeader,
  VPoolSlot,
  VPoolHolder,
  VPoolClaimPDA,
  VPoolStats,
  BuySimulation,
  SellSimulation,
  SlotStatus,
  CreateVPoolArgs,
} from './vpool/types';
