import BN from 'bn.js';
import {
  VPoolSlot,
  VPoolStats,
  BuySimulation,
  SellSimulation,
  TOKEN_QUANTUM,
} from './types';
import {
  SCALE,
  VPOOL_FEE_BPS,
  TARGET_BASE_SOL,
  TARGET_MIN_SOL,
  TARGET_MAX_SOL,
  CHURN_PENALTY_SOL,
  VPOOL_FLUSH_SECS,
} from './constants';

const ONE = new BN(1);
const TWO = new BN(2);
const FEE_DENOMINATOR = new BN(10000);

// =============================================================================
// Bonding Curve Math
// =============================================================================

/**
 * Calculate the current price on the bonding curve
 * price = base_price + (slope * tokens_sold / SCALE)
 */
export function getCurrentPrice(
  basePrice: BN,
  slope: BN,
  tokensSold: BN,
): BN {
  // price = base + (slope * sold) / SCALE
  return basePrice.add(slope.mul(tokensSold).div(SCALE));
}

/**
 * Calculate tokens received for a given SOL input
 * Uses integral of price curve: tokens = (-b + sqrt(b^2 + 2*slope*sol)) / slope * SCALE
 * Simplified: linear approximation for small trades
 */
export function calcTokensOut(
  basePrice: BN,
  slope: BN,
  tokensSold: BN,
  solIn: BN,
): BN {
  if (solIn.isZero() || slope.isZero()) return new BN(0);

  // Current price
  const price = getCurrentPrice(basePrice, slope, tokensSold);

  // For linear bonding curve: tokens = sol / avg_price
  // avg_price = (price_start + price_end) / 2
  // Approximate: tokens ~= sol * SCALE / price (for small trades)

  // More accurate: solve integral
  // Area = base*tokens + slope*tokens^2/(2*SCALE)
  // Given area (sol), solve for tokens using quadratic formula

  // a = slope / (2 * SCALE)
  // b = price_at_sold = base + slope * sold / SCALE
  // c = -sol
  // tokens = (-b + sqrt(b^2 + 4ac)) / (2a)

  const a = slope.div(TWO); // a * SCALE
  const b = price.mul(SCALE);
  const c = solIn.mul(SCALE).mul(SCALE);

  // discriminant = b^2 + 4*a*c = b^2 + 2*slope*sol*SCALE
  const b2 = b.mul(b);
  const fourAC = TWO.mul(slope).mul(solIn).mul(SCALE);
  const discriminant = b2.add(fourAC);

  // sqrt approximation using Newton's method
  const sqrtD = sqrt(discriminant);

  // tokens = (sqrtD - b) * SCALE / slope
  if (sqrtD.lte(b)) return new BN(0);
  const tokens = sqrtD.sub(b).mul(SCALE).div(slope);

  return tokens;
}

/**
 * Calculate SOL received for selling tokens
 * Inverse of buy: sol = integral(price) from (sold - tokens) to sold
 */
export function calcSolOut(
  basePrice: BN,
  slope: BN,
  tokensSold: BN,
  tokensIn: BN,
): BN {
  if (tokensIn.isZero() || tokensSold.lt(tokensIn)) return new BN(0);

  // Area under curve from (sold - tokens) to sold
  // = integral(base + slope*x/SCALE) from (sold-tokens) to sold
  // = base*tokens + slope*(sold^2 - (sold-tokens)^2) / (2*SCALE)
  // = base*tokens + slope*tokens*(2*sold - tokens) / (2*SCALE)

  const basePart = basePrice.mul(tokensIn);

  const twoSoldMinusTokens = tokensSold.mul(TWO).sub(tokensIn);
  const slopePart = slope.mul(tokensIn).mul(twoSoldMinusTokens).div(TWO).div(SCALE);

  return basePart.add(slopePart);
}

/**
 * Integer square root using Newton's method
 */
function sqrt(n: BN): BN {
  if (n.isZero()) return new BN(0);
  if (n.lte(new BN(3))) return ONE;

  let x = n.clone();
  let y = x.add(ONE).div(TWO);

  while (y.lt(x)) {
    x = y;
    y = x.add(n.div(x)).div(TWO);
  }

  return x;
}

// =============================================================================
// Graduation Target
// =============================================================================

/**
 * Calculate the SOL target for graduation
 * target = BASE - penalty * max(0, churn - 3)
 * where churn = sell_vol / buy_vol
 */
export function calcGraduationTarget(
  totalBuySol: BN,
  totalSellSol: BN,
): BN {
  if (totalBuySol.isZero()) return TARGET_BASE_SOL;

  // churn_ratio = sell / buy (scaled by 100 for precision)
  const churnRatio100 = totalSellSol.mul(new BN(100)).div(totalBuySol);

  // penalty kicks in above 300 (3.0)
  if (churnRatio100.lte(new BN(300))) {
    return TARGET_BASE_SOL;
  }

  // penalty = (churn - 3) * CHURN_PENALTY_SOL
  const excessChurn = churnRatio100.sub(new BN(300));
  const penalty = excessChurn.mul(CHURN_PENALTY_SOL).div(new BN(100));

  const target = TARGET_BASE_SOL.sub(penalty);

  // Clamp to min/max
  if (target.lt(TARGET_MIN_SOL)) return TARGET_MIN_SOL;
  if (target.gt(TARGET_MAX_SOL)) return TARGET_MAX_SOL;

  return target;
}

/**
 * Check if a pool can graduate
 */
export function canGraduate(slot: VPoolSlot): boolean {
  const target = calcGraduationTarget(slot.totalBuySol, slot.totalSellSol);
  return slot.solRaised.gte(target);
}

// =============================================================================
// Simulation
// =============================================================================

/**
 * Simulate a buy and return details
 */
export function simulateBuy(
  slot: VPoolSlot,
  solAmount: BN,
): BuySimulation {
  const fee = solAmount.mul(new BN(VPOOL_FEE_BPS)).div(FEE_DENOMINATOR);
  const effectiveSol = solAmount.sub(fee);

  const tokensOut = calcTokensOut(
    slot.basePrice,
    slot.slope,
    slot.tokensSold,
    effectiveSol,
  );

  const newTokensSold = slot.tokensSold.add(tokensOut);
  const oldPrice = getCurrentPrice(slot.basePrice, slot.slope, slot.tokensSold);
  const newPrice = getCurrentPrice(slot.basePrice, slot.slope, newTokensSold);

  const priceImpact = newPrice.isZero()
    ? 0
    : newPrice.sub(oldPrice).mul(new BN(10000)).div(oldPrice).toNumber() / 100;

  return {
    tokensOut,
    newPrice,
    priceImpact,
    fee,
  };
}

/**
 * Simulate a sell and return details
 */
export function simulateSell(
  slot: VPoolSlot,
  tokenAmount: BN,
): SellSimulation {
  const grossSol = calcSolOut(
    slot.basePrice,
    slot.slope,
    slot.tokensSold,
    tokenAmount,
  );

  const fee = grossSol.mul(new BN(VPOOL_FEE_BPS)).div(FEE_DENOMINATOR);
  const solOut = grossSol.sub(fee);

  const newTokensSold = slot.tokensSold.sub(tokenAmount);
  const oldPrice = getCurrentPrice(slot.basePrice, slot.slope, slot.tokensSold);
  const newPrice = getCurrentPrice(slot.basePrice, slot.slope, newTokensSold);

  const priceImpact = oldPrice.isZero()
    ? 0
    : oldPrice.sub(newPrice).mul(new BN(10000)).div(oldPrice).toNumber() / 100;

  return {
    solOut,
    newPrice,
    priceImpact,
    fee,
  };
}

// =============================================================================
// Statistics
// =============================================================================

/**
 * Calculate pool statistics
 */
export function calcPoolStats(slot: VPoolSlot): VPoolStats {
  const currentPrice = getCurrentPrice(slot.basePrice, slot.slope, slot.tokensSold);
  const marketCapSol = currentPrice.mul(slot.tokensSold).div(SCALE);
  const graduationTarget = calcGraduationTarget(slot.totalBuySol, slot.totalSellSol);

  const graduationProgress = graduationTarget.isZero()
    ? 100
    : Math.min(100, slot.solRaised.mul(new BN(100)).div(graduationTarget).toNumber());

  const churnRatio = slot.totalBuySol.isZero()
    ? 0
    : slot.totalSellSol.mul(new BN(100)).div(slot.totalBuySol).toNumber() / 100;

  const now = Math.floor(Date.now() / 1000);
  const ageSeconds = now - slot.createdAt;
  const isStale = ageSeconds >= VPOOL_FLUSH_SECS && !canGraduate(slot);

  return {
    currentPrice,
    marketCapSol,
    graduationProgress,
    canGraduate: canGraduate(slot),
    graduationTarget,
    churnRatio,
    ageSeconds,
    isStale,
  };
}

// =============================================================================
// Holder Utilities
// =============================================================================

/**
 * Convert balance units to token amount
 */
export function unitsToTokens(units: number): BN {
  return new BN(units).mul(new BN(TOKEN_QUANTUM));
}

/**
 * Convert token amount to balance units
 */
export function tokensToUnits(tokens: BN): number {
  return tokens.div(new BN(TOKEN_QUANTUM)).toNumber();
}

/**
 * Calculate max tokens a holder can buy (2.5% limit)
 */
export function maxPurchaseTokens(
  totalSupply: BN,
  currentUnits: number,
): BN {
  const maxUnits = 250; // 2.5%
  const availableUnits = maxUnits - currentUnits;
  if (availableUnits <= 0) return new BN(0);
  return new BN(availableUnits).mul(new BN(TOKEN_QUANTUM));
}
