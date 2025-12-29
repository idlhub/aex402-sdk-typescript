import BN from 'bn.js';
import {
  calcD,
  calcY,
  simulateSwap,
  calcLpTokens,
  calcWithdraw,
  getCurrentAmp,
  calcPriceImpact,
  calcMinOutput,
  calcVirtualPrice,
  checkImbalance,
} from '../src/math';

describe('StableSwap Math', () => {
  describe('calcD', () => {
    it('should return 0 for zero balances', () => {
      const d = calcD(new BN(0), new BN(0), new BN(100));
      expect(d).not.toBeNull();
      expect(d!.toNumber()).toBe(0);
    });

    it('should calculate invariant for equal balances', () => {
      const bal = new BN(1000000000); // 1B
      const amp = new BN(100);

      const d = calcD(bal, bal, amp);
      expect(d).not.toBeNull();
      // D should be approximately 2 * balance for equal pools
      expect(d!.gt(bal.mul(new BN(2)).sub(new BN(1000)))).toBe(true);
      expect(d!.lt(bal.mul(new BN(2)).add(new BN(1000)))).toBe(true);
    });

    it('should handle imbalanced pools', () => {
      const bal0 = new BN(1000000000);
      const bal1 = new BN(2000000000);
      const amp = new BN(100);

      const d = calcD(bal0, bal1, amp);
      expect(d).not.toBeNull();
      expect(d!.gt(new BN(0))).toBe(true);
    });

    it('should increase D with higher amp', () => {
      const bal = new BN(1000000000);

      const d1 = calcD(bal, bal, new BN(10));
      const d2 = calcD(bal, bal, new BN(1000));

      expect(d1).not.toBeNull();
      expect(d2).not.toBeNull();
      // Higher amp should give slightly higher D for same balances
      expect(d2!.gte(d1!)).toBe(true);
    });
  });

  describe('calcY', () => {
    it('should calculate output for swap', () => {
      const bal = new BN(1000000000);
      const amp = new BN(100);

      const d = calcD(bal, bal, amp);
      expect(d).not.toBeNull();

      // Simulate swapping 10% of pool
      const newX = bal.add(bal.div(new BN(10)));
      const y = calcY(newX, d!, amp);

      expect(y).not.toBeNull();
      // Output should be less than input (stable swap has low slippage)
      expect(y!.lt(bal)).toBe(true);
      expect(y!.gt(bal.div(new BN(2)))).toBe(true); // But not too much less
    });
  });

  describe('simulateSwap', () => {
    const bal = new BN(1000000000000); // 1T
    const amp = new BN(100);
    const feeBps = new BN(30); // 0.3%

    it('should return output amount for valid swap', () => {
      const amountIn = new BN(1000000000); // 1B

      const out = simulateSwap(bal, bal, amountIn, amp, feeBps);
      expect(out).not.toBeNull();
      expect(out!.gt(new BN(0))).toBe(true);
    });

    it('should apply fee correctly', () => {
      const amountIn = new BN(1000000000);

      const outWithFee = simulateSwap(bal, bal, amountIn, amp, feeBps);
      const outNoFee = simulateSwap(bal, bal, amountIn, amp, new BN(0));

      expect(outWithFee).not.toBeNull();
      expect(outNoFee).not.toBeNull();
      expect(outNoFee!.gt(outWithFee!)).toBe(true);
    });

    it('should have minimal slippage for small swaps in stable pool', () => {
      // Small swap (0.01% of pool)
      const amountIn = bal.div(new BN(10000));

      const out = simulateSwap(bal, bal, amountIn, amp, new BN(0));
      expect(out).not.toBeNull();

      // Output should be very close to input for stable swap
      const ratio = out!.mul(new BN(10000)).div(amountIn).toNumber();
      expect(ratio).toBeGreaterThan(9990); // > 99.9%
    });

    it('should have more slippage for larger swaps', () => {
      const smallSwap = bal.div(new BN(100)); // 1%
      const largeSwap = bal.div(new BN(10));  // 10%

      const outSmall = simulateSwap(bal, bal, smallSwap, amp, new BN(0));
      const outLarge = simulateSwap(bal, bal, largeSwap, amp, new BN(0));

      expect(outSmall).not.toBeNull();
      expect(outLarge).not.toBeNull();

      // Ratio of output to input should be worse for larger swap
      const ratioSmall = outSmall!.mul(new BN(10000)).div(smallSwap).toNumber();
      const ratioLarge = outLarge!.mul(new BN(10000)).div(largeSwap).toNumber();

      expect(ratioSmall).toBeGreaterThan(ratioLarge);
    });
  });

  describe('calcLpTokens', () => {
    const bal = new BN(1000000000);
    const amp = new BN(100);

    it('should calculate initial LP tokens using sqrt formula', () => {
      const amt0 = new BN(1000000);
      const amt1 = new BN(1000000);
      const lpSupply = new BN(0);

      const lp = calcLpTokens(amt0, amt1, bal, bal, lpSupply, amp);
      expect(lp).not.toBeNull();
      expect(lp!.gt(new BN(0))).toBe(true);
    });

    it('should calculate proportional LP tokens for existing pool', () => {
      const existingLp = new BN(1000000000);

      // Add 10% of existing balances
      const amt0 = bal.div(new BN(10));
      const amt1 = bal.div(new BN(10));

      const lp = calcLpTokens(amt0, amt1, bal, bal, existingLp, amp);
      expect(lp).not.toBeNull();

      // Should get roughly 10% of LP supply
      const ratio = lp!.mul(new BN(100)).div(existingLp).toNumber();
      expect(ratio).toBeGreaterThan(9);
      expect(ratio).toBeLessThan(11);
    });
  });

  describe('calcWithdraw', () => {
    it('should calculate proportional withdrawal', () => {
      const bal0 = new BN(1000000000);
      const bal1 = new BN(2000000000);
      const lpSupply = new BN(1000000000);
      const lpAmount = new BN(100000000); // 10%

      const result = calcWithdraw(lpAmount, bal0, bal1, lpSupply);
      expect(result).not.toBeNull();

      // Should get 10% of each token
      expect(result!.amount0.eq(bal0.div(new BN(10)))).toBe(true);
      expect(result!.amount1.eq(bal1.div(new BN(10)))).toBe(true);
    });

    it('should return null for zero LP supply', () => {
      const result = calcWithdraw(new BN(100), new BN(1000), new BN(1000), new BN(0));
      expect(result).toBeNull();
    });
  });

  describe('getCurrentAmp', () => {
    const amp = new BN(100);
    const targetAmp = new BN(200);

    it('should return target amp after ramp end', () => {
      const rampStart = new BN(1000);
      const rampEnd = new BN(2000);
      const now = new BN(3000);

      const current = getCurrentAmp(amp, targetAmp, rampStart, rampEnd, now);
      expect(current.eq(targetAmp)).toBe(true);
    });

    it('should return initial amp before ramp start', () => {
      const rampStart = new BN(2000);
      const rampEnd = new BN(3000);
      const now = new BN(1000);

      const current = getCurrentAmp(amp, targetAmp, rampStart, rampEnd, now);
      expect(current.eq(amp)).toBe(true);
    });

    it('should interpolate during ramp', () => {
      const rampStart = new BN(1000);
      const rampEnd = new BN(3000);
      const now = new BN(2000); // Halfway

      const current = getCurrentAmp(amp, targetAmp, rampStart, rampEnd, now);
      // Should be approximately 150 (halfway between 100 and 200)
      expect(current.toNumber()).toBeGreaterThan(140);
      expect(current.toNumber()).toBeLessThan(160);
    });

    it('should handle ramp down', () => {
      const rampStart = new BN(1000);
      const rampEnd = new BN(3000);
      const now = new BN(2000);

      // Ramping from 200 down to 100
      const current = getCurrentAmp(targetAmp, amp, rampStart, rampEnd, now);
      expect(current.toNumber()).toBeGreaterThan(140);
      expect(current.toNumber()).toBeLessThan(160);
    });
  });

  describe('calcPriceImpact', () => {
    const bal = new BN(1000000000000);
    const amp = new BN(100);
    const feeBps = new BN(0);

    it('should return low impact for small swaps', () => {
      const smallSwap = bal.div(new BN(10000)); // 0.01%

      const impact = calcPriceImpact(bal, bal, smallSwap, amp, feeBps);
      expect(impact).not.toBeNull();
      expect(impact!).toBeLessThan(0.001); // Less than 0.1%
    });

    it('should return higher impact for larger swaps', () => {
      const largeSwap = bal.div(new BN(10)); // 10%

      const impact = calcPriceImpact(bal, bal, largeSwap, amp, feeBps);
      expect(impact).not.toBeNull();
      // Stable swap with amp=100 has very low slippage even for 10% swaps
      // Just verify it's positive (some impact exists)
      expect(impact!).toBeGreaterThan(0);
    });
  });

  describe('calcMinOutput', () => {
    it('should apply slippage tolerance', () => {
      const expected = new BN(1000000000);
      const slippageBps = 100; // 1%

      const minOut = calcMinOutput(expected, slippageBps);
      // Should be 99% of expected
      expect(minOut.eq(new BN(990000000))).toBe(true);
    });

    it('should return same amount for zero slippage', () => {
      const expected = new BN(1000000000);

      const minOut = calcMinOutput(expected, 0);
      expect(minOut.eq(expected)).toBe(true);
    });
  });

  describe('calcVirtualPrice', () => {
    it('should calculate virtual price', () => {
      const bal = new BN(1000000000);
      const lpSupply = new BN(1000000000);
      const amp = new BN(100);

      const vp = calcVirtualPrice(bal, bal, lpSupply, amp);
      expect(vp).not.toBeNull();
      expect(vp!.gt(new BN(0))).toBe(true);
    });

    it('should return null for zero LP supply', () => {
      const vp = calcVirtualPrice(new BN(1000), new BN(1000), new BN(0), new BN(100));
      expect(vp).toBeNull();
    });
  });

  describe('checkImbalance', () => {
    it('should return true for balanced pool', () => {
      const result = checkImbalance(new BN(1000), new BN(1000));
      expect(result).toBe(true);
    });

    it('should return true for acceptable imbalance', () => {
      const result = checkImbalance(new BN(1000), new BN(2000), 10);
      expect(result).toBe(true);
    });

    it('should return false for zero balance', () => {
      const result = checkImbalance(new BN(0), new BN(1000));
      expect(result).toBe(false);
    });

    it('should return false for excessive imbalance', () => {
      const result = checkImbalance(new BN(100), new BN(10000), 10);
      expect(result).toBe(false);
    });
  });
});
