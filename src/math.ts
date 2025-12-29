import BN from 'bn.js';
import { NEWTON_ITERATIONS } from './constants';

/**
 * StableSwap math for off-chain simulation
 * All calculations use BN for precision
 */

const ONE = new BN(1);
const TWO = new BN(2);
const THREE = new BN(3);
const FOUR = new BN(4);
const FEE_DENOMINATOR = new BN(10000);

/**
 * Calculate invariant D for 2-token pool
 * Uses Newton's method iteration
 */
export function calcD(x: BN, y: BN, amp: BN): BN | null {
  // Guard against division by zero
  if (x.isZero() || y.isZero()) return new BN(0);

  const s = x.add(y);
  if (s.isZero()) return new BN(0);

  let d = s.clone();
  const ann = amp.mul(FOUR); // A * n^n where n=2

  // Guard against zero amp
  if (ann.isZero()) return null;

  for (let i = 0; i < NEWTON_ITERATIONS; i++) {
    // d_p = d^3 / (4 * x * y)
    let dP = d.mul(d).div(x.mul(TWO));
    dP = dP.mul(d).div(y.mul(TWO));

    const dPrev = d.clone();

    // d = (ann * s + d_p * 2) * d / ((ann - 1) * d + 3 * d_p)
    const num = ann.mul(s).add(dP.mul(TWO)).mul(d);
    const denom = ann.sub(ONE).mul(d).add(dP.mul(THREE));
    d = num.div(denom);

    // Check convergence
    if (d.gt(dPrev)) {
      if (d.sub(dPrev).lte(ONE)) return d;
    } else {
      if (dPrev.sub(d).lte(ONE)) return d;
    }
  }

  return null; // Failed to converge
}

/**
 * Calculate output amount y given input x for swap
 */
export function calcY(xNew: BN, d: BN, amp: BN): BN | null {
  // Guard against division by zero
  if (xNew.isZero()) return null;

  const ann = amp.mul(FOUR);

  // Guard against zero amp
  if (ann.isZero()) return null;

  // c = d^3 / (4 * x_new * ann)
  let c = d.mul(d).div(xNew.mul(TWO));
  c = c.mul(d).div(ann.mul(TWO));

  // b = x_new + d / ann
  const b = xNew.add(d.div(ann));

  let y = d.clone();

  for (let i = 0; i < NEWTON_ITERATIONS; i++) {
    const yPrev = y.clone();

    // y = (y^2 + c) / (2y + b - d)
    const num = y.mul(y).add(c);
    const denom = y.mul(TWO).add(b).sub(d);
    y = num.div(denom);

    // Check convergence
    if (y.gt(yPrev)) {
      if (y.sub(yPrev).lte(ONE)) return y;
    } else {
      if (yPrev.sub(y).lte(ONE)) return y;
    }
  }

  return null;
}

/**
 * Simulate a swap and return output amount
 */
export function simulateSwap(
  balIn: BN,
  balOut: BN,
  amountIn: BN,
  amp: BN,
  feeBps: BN,
): BN | null {
  const d = calcD(balIn, balOut, amp);
  if (!d) return null;

  const newBalIn = balIn.add(amountIn);
  const newBalOut = calcY(newBalIn, d, amp);
  if (!newBalOut) return null;

  let amountOut = balOut.sub(newBalOut);

  // Apply fee
  const fee = amountOut.mul(feeBps).div(FEE_DENOMINATOR);
  amountOut = amountOut.sub(fee);

  return amountOut;
}

/**
 * Calculate LP tokens for deposit (2-token pool)
 */
export function calcLpTokens(
  amt0: BN,
  amt1: BN,
  bal0: BN,
  bal1: BN,
  lpSupply: BN,
  amp: BN,
): BN | null {
  if (lpSupply.isZero()) {
    // Initial deposit: LP = sqrt(amt0 * amt1)
    const product = amt0.mul(amt1);
    return sqrt(product);
  }

  const d0 = calcD(bal0, bal1, amp);
  const d1 = calcD(bal0.add(amt0), bal1.add(amt1), amp);

  if (!d0 || !d1 || d0.isZero()) return null;

  // LP tokens = lp_supply * (d1 - d0) / d0
  return lpSupply.mul(d1.sub(d0)).div(d0);
}

/**
 * Calculate tokens received for LP burn
 */
export function calcWithdraw(
  lpAmount: BN,
  bal0: BN,
  bal1: BN,
  lpSupply: BN,
): { amount0: BN; amount1: BN } | null {
  if (lpSupply.isZero()) return null;

  const amount0 = bal0.mul(lpAmount).div(lpSupply);
  const amount1 = bal1.mul(lpAmount).div(lpSupply);

  return { amount0, amount1 };
}

/**
 * Calculate current amp during ramping
 */
export function getCurrentAmp(
  amp: BN,
  targetAmp: BN,
  rampStart: BN,
  rampEnd: BN,
  now: BN,
): BN {
  if (now.gte(rampEnd) || rampEnd.eq(rampStart)) {
    return targetAmp;
  }

  if (now.lte(rampStart)) {
    return amp;
  }

  const elapsed = now.sub(rampStart);
  const duration = rampEnd.sub(rampStart);

  if (targetAmp.gt(amp)) {
    const diff = targetAmp.sub(amp);
    return amp.add(diff.mul(elapsed).div(duration));
  } else {
    const diff = amp.sub(targetAmp);
    return amp.sub(diff.mul(elapsed).div(duration));
  }
}

/**
 * Calculate price impact for a swap
 */
export function calcPriceImpact(
  balIn: BN,
  balOut: BN,
  amountIn: BN,
  amp: BN,
  feeBps: BN,
): number | null {
  // Guard against division by zero
  if (amountIn.isZero()) return null;

  const amountOut = simulateSwap(balIn, balOut, amountIn, amp, feeBps);
  if (!amountOut) return null;

  // Price impact = 1 - (amountOut / amountIn)
  const ratio = amountOut.mul(new BN(1e9)).div(amountIn);
  return 1 - ratio.toNumber() / 1e9;
}

/**
 * Calculate slippage tolerance needed
 */
export function calcMinOutput(
  expectedOutput: BN,
  slippageBps: number,
): BN {
  const slippage = new BN(slippageBps);
  return expectedOutput.mul(FEE_DENOMINATOR.sub(slippage)).div(FEE_DENOMINATOR);
}

/**
 * Integer square root using Newton's method
 */
function sqrt(n: BN): BN {
  if (n.isZero()) return new BN(0);
  if (n.lte(THREE)) return ONE;

  let x = n.clone();
  let y = x.add(ONE).div(TWO);

  while (y.lt(x)) {
    x = y;
    y = x.add(n.div(x)).div(TWO);
  }

  return x;
}

/**
 * Calculate virtual price (LP value relative to underlying)
 */
export function calcVirtualPrice(
  bal0: BN,
  bal1: BN,
  lpSupply: BN,
  amp: BN,
): BN | null {
  if (lpSupply.isZero()) return null;

  const d = calcD(bal0, bal1, amp);
  if (!d) return null;

  // Virtual price = D * 1e18 / lpSupply
  const PRECISION = new BN(10).pow(new BN(18));
  return d.mul(PRECISION).div(lpSupply);
}

/**
 * Check if pool is balanced within acceptable ratio.
 * Returns true if the pool is balanced (ratio within limit).
 * Returns false if pool is imbalanced or has zero balance.
 */
export function isBalanced(
  bal0: BN,
  bal1: BN,
  maxRatio: number = 10,
): boolean {
  if (bal0.isZero() || bal1.isZero()) return false;

  const ratio = bal0.gt(bal1)
    ? bal0.mul(new BN(100)).div(bal1).toNumber() / 100
    : bal1.mul(new BN(100)).div(bal0).toNumber() / 100;

  return ratio <= maxRatio;
}

/**
 * @deprecated Use isBalanced instead. This function name was misleading.
 */
export const checkImbalance = isBalanced;
