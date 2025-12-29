# @aex402/sdk

TypeScript SDK for AeX402 AMM - Hybrid StableSwap with Virtual Pools on Solana.

## Features

- **StableSwap AMM**: Full support for 2-token and N-token stable pools
- **Virtual Pools**: Zero-rent token launches with bonding curves
- **Graduation System**: Automatic graduation to real AMM pools
- **On-chain Analytics**: OHLCV candles, TWAP oracle
- **Farming**: LP staking with time-locked rewards
- **Type-safe**: Full TypeScript support with comprehensive types

## Installation

```bash
npm install @aex402/sdk @solana/web3.js
```

## Quick Start

### StableSwap AMM

```typescript
import { Connection } from '@solana/web3.js';
import { createClient } from '@aex402/sdk';

const connection = new Connection('https://api.devnet.solana.com');
const client = createClient(connection);

// Get pool info
const pool = await client.getPool(poolAddress);
console.log('TVL:', pool.bal0.toString(), pool.bal1.toString());

// Simulate swap
const amountOut = await client.simulateSwap(
  poolAddress,
  new BN(1_000_000_000), // 1 SOL
  'token0to1'
);

// Execute swap
const sig = await client.swap({
  pool: poolAddress,
  userToken0: userToken0Account,
  userToken1: userToken1Account,
  amountIn: new BN(1_000_000_000),
  minOut: amountOut.mul(new BN(99)).div(new BN(100)), // 1% slippage
  direction: 'token0to1',
}, user);
```

### Virtual Pools (Token Launch)

```typescript
import { Connection } from '@solana/web3.js';
import { createVPoolClient } from '@aex402/sdk';
import BN from 'bn.js';

const connection = new Connection('https://api.devnet.solana.com');
const vpool = createVPoolClient(connection);

// Create a new token with bonding curve
const { signature, slotIndex } = await vpool.createPool(creator, {
  name: 'My Token',
  symbol: 'MTK',
  uri: 'https://arweave.net/...',
  basePrice: new BN(1000),        // Starting price in lamports
  slope: new BN(100),             // Price increase per token
  totalSupply: new BN(1_000_000_000_000_000), // 1B tokens
});

// Buy tokens
const buyResult = await vpool.simulateBuy(slotIndex, new BN(100_000_000)); // 0.1 SOL
console.log('Tokens out:', buyResult.tokensOut.toString());
console.log('Price impact:', buyResult.priceImpact, '%');

await vpool.buy(user, slotIndex, new BN(100_000_000));

// Check graduation progress
const stats = await vpool.getPoolStats(slotIndex);
console.log('Progress:', stats.graduationProgress, '%');
console.log('Can graduate:', stats.canGraduate);

// Graduate when ready (creates real token + AMM pool)
if (stats.canGraduate) {
  await vpool.graduate(triggerer, slotIndex, ammPoolAddress);
}

// Claim vested tokens post-graduation
await vpool.claim(user, slotIndex, userTokenAccount);
```

## API Reference

### StableSwap Client

```typescript
class AeX402Client {
  // Account fetching
  getPool(address: PublicKey): Promise<Pool | null>
  getNPool(address: PublicKey): Promise<NPool | null>
  getFarm(address: PublicKey): Promise<Farm | null>

  // Trading
  swap(params: SwapParams, user: Signer): Promise<string>
  simulateSwap(pool: PublicKey, amount: BN, direction): Promise<BN | null>
  getPriceImpact(pool: PublicKey, amount: BN, direction): Promise<number | null>

  // Liquidity
  addLiquidity(params: AddLiquidityParams, user: Signer): Promise<string>
  removeLiquidity(params: RemoveLiquidityParams, user: Signer): Promise<string>
  simulateAddLiquidity(pool: PublicKey, amt0: BN, amt1: BN): Promise<BN | null>

  // Admin
  pause(pool: PublicKey, authority: Signer, paused: boolean): Promise<string>
  updateFee(pool: PublicKey, authority: Signer, feeBps: BN): Promise<string>
  rampAmp(pool: PublicKey, authority: Signer, target: BN, duration: BN): Promise<string>

  // Analytics
  getPoolStats(pool: PublicKey): Promise<PoolStats | null>
  getCandles(pool: PublicKey, type: 'hourly' | 'daily'): Promise<Candle[] | null>
}
```

### Virtual Pool Client

```typescript
class VPoolClient {
  // Read
  getGlobalHeader(): Promise<GlobalHeader | null>
  getSlot(slotIndex: number): Promise<VPoolSlot | null>
  getActiveSlots(): Promise<VPoolSlot[]>
  findFreeSlot(): Promise<number | null>
  getPoolStats(slotIndex: number): Promise<VPoolStats | null>

  // Simulation
  simulateBuy(slotIndex: number, solAmount: BN): Promise<BuySimulation | null>
  simulateSell(slotIndex: number, tokenAmount: BN): Promise<SellSimulation | null>
  canGraduate(slotIndex: number): Promise<boolean>
  getGraduationTarget(slotIndex: number): Promise<BN | null>

  // Write
  createPool(creator: Signer, args: CreateVPoolArgs): Promise<{ signature: string; slotIndex: number }>
  buy(user: Signer, slotIndex: number, solAmount: BN): Promise<string>
  sell(user: Signer, slotIndex: number, tokenAmount: BN): Promise<string>
  graduate(triggerer: Signer, slotIndex: number, ammPool: PublicKey): Promise<string>
  claim(user: Signer, slotIndex: number, tokenAccount: PublicKey): Promise<string>
  flush(caller: Signer, slotIndex: number): Promise<string>
}
```

## Math Utilities

```typescript
import { math, vpool } from '@aex402/sdk';

// StableSwap math
const d = math.calcD(bal0, bal1, amp);
const y = math.calcY(xNew, d, amp);
const lpTokens = math.calcLpTokens(amt0, amt1, bal0, bal1, lpSupply, amp);
const virtualPrice = math.calcVirtualPrice(bal0, bal1, lpSupply, amp);

// Bonding curve math
const tokensOut = vpool.vpoolMath.calcTokensOut(basePrice, slope, sold, solIn);
const solOut = vpool.vpoolMath.calcSolOut(basePrice, slope, sold, tokensIn);
const target = vpool.vpoolMath.calcGraduationTarget(buyVol, sellVol);
```

## Program ID

- **Devnet**: `3AMM53MsJZy2Jvf7PeHHga3bsGjWV4TSaYz29WUtcdje`

## Architecture

### Global PDA Design

Virtual pools use a single global PDA to hold all pools:

```
GlobalHeader (64 bytes) + VPoolSlot[0] (10KB) + VPoolSlot[1] (10KB) + ...
```

- Max 1024 concurrent pools
- ~1,400 holders per pool
- Self-funding via 0.5% fee → realloc
- Flushed slots recycle instantly

### Graduation Flow

1. User creates virtual pool (0.1 SOL fee)
2. Users buy/sell on bonding curve
3. Pool reaches SOL target (dynamic, 10-200 SOL)
4. Triggerer calls `graduate()`:
   - Creates Token-2022 mint
   - Transfers SOL to AMM pool
   - Starts 90-day farming period
5. Holders claim vested tokens hourly

## License

MIT
