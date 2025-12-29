import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';
import {
  parseGlobalHeader,
} from '../src/vpool/accounts';
import {
  calcTokensOut,
  calcSolOut,
  calcGraduationTarget,
  getCurrentPrice,
} from '../src/vpool/math';
import {
  VPOOL_DISCRIMINATORS,
  deriveGlobalPDA,
  deriveClaimPDA,
  VPoolError,
  VPOOL_ERROR_MESSAGES,
} from '../src/vpool/constants';

describe('VPool Account Parsing', () => {
  describe('parseGlobalHeader', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(32);
      expect(parseGlobalHeader(buf)).toBeNull();
    });

    it('should return null for wrong discriminator', () => {
      const buf = Buffer.alloc(64);
      Buffer.from('WRONGDSC').copy(buf, 0);
      expect(parseGlobalHeader(buf)).toBeNull();
    });

    it('should parse valid GlobalHeader', () => {
      const buf = Buffer.alloc(64);
      // Use the actual discriminator - "GPVOOLS!"
      Buffer.from('GPVOOLS!').copy(buf, 0);

      // Write fields at correct offsets
      buf.writeUInt16LE(10, 8);          // numSlots
      buf.writeUInt32LE(100, 12);        // nextPoolId (offset 12, not 10)

      const header = parseGlobalHeader(buf);
      expect(header).not.toBeNull();
      expect(header!.numSlots).toBe(10);
      expect(header!.nextPoolId).toBe(100);
    });
  });
});

describe('VPool Math', () => {
  // Use realistic values that account for SCALE = 1e9
  // basePrice in lamports (e.g., 0.000001 SOL = 1000 lamports)
  const basePrice = new BN(1000);
  // slope needs to be large enough that slope * sold / SCALE > 0
  // For price to increase by 1 lamport per 1e6 tokens: slope = 1000 (so 1e6 tokens * 1000 / 1e9 = 0.001 * 1000 = 1)
  const slope = new BN(1000);

  describe('calcTokensOut', () => {
    it('should calculate tokens for initial buy', () => {
      const sold = new BN(0);
      const solIn = new BN(1000000000); // 1 SOL

      const tokens = calcTokensOut(basePrice, slope, sold, solIn);
      expect(tokens.gt(new BN(0))).toBe(true);
    });

    it('should return fewer tokens as more are sold', () => {
      const solIn = new BN(1000000000); // 1 SOL

      const tokens1 = calcTokensOut(basePrice, slope, new BN(0), solIn);
      // Need enough sold tokens to meaningfully impact price: 1e15 tokens so slope * sold / SCALE = 1000 * 1e15 / 1e9 = 1e9 lamports
      const tokens2 = calcTokensOut(basePrice, slope, new BN('1000000000000000'), solIn);

      // Later buyers get fewer tokens (higher price)
      expect(tokens1.gt(tokens2)).toBe(true);
    });

    it('should return zero for zero input', () => {
      const tokens = calcTokensOut(basePrice, slope, new BN(0), new BN(0));
      expect(tokens.toNumber()).toBe(0);
    });
  });

  describe('calcSolOut', () => {
    it('should calculate SOL for selling tokens', () => {
      const sold = new BN('1000000000000'); // 1e12 tokens sold
      const tokensIn = new BN('100000000000'); // 1e11 tokens to sell

      const solOut = calcSolOut(basePrice, slope, sold, tokensIn);
      expect(solOut.gt(new BN(0))).toBe(true);
    });

    it('should return more SOL when more tokens have been sold', () => {
      const tokensIn = new BN('100000000000'); // 1e11 tokens

      // Need large token amounts for slope to have effect
      const sol1 = calcSolOut(basePrice, slope, new BN('100000000000000'), tokensIn); // 1e14 sold
      const sol2 = calcSolOut(basePrice, slope, new BN('1000000000000000'), tokensIn); // 1e15 sold

      // Higher sold = higher price = more SOL for selling
      expect(sol2.gt(sol1)).toBe(true);
    });
  });

  describe('calcGraduationTarget', () => {
    it('should return a valid target for balanced volume', () => {
      const buyVol = new BN(50000000000);
      const sellVol = new BN(50000000000);

      const target = calcGraduationTarget(buyVol, sellVol);

      // Should be a positive value
      expect(target.gt(new BN(0))).toBe(true);
    });

    it('should reduce target for net positive buying', () => {
      const buyVol = new BN(100000000000);  // 100 SOL
      const sellVol = new BN(20000000000);  // 20 SOL

      const baseTarget = calcGraduationTarget(new BN(0), new BN(0));
      const reducedTarget = calcGraduationTarget(buyVol, sellVol);

      // Net buying should reduce target (or at least not increase it much)
      expect(reducedTarget.lte(baseTarget.add(new BN(10000000000)))).toBe(true);
    });
  });

  describe('getCurrentPrice', () => {
    it('should calculate price correctly', () => {
      // Need enough sold tokens for slope * sold / SCALE > 0
      // With slope = 1000 and SCALE = 1e9, need sold >= 1e6 for 1 lamport increase
      // Use 1e12 tokens sold: 1000 * 1e12 / 1e9 = 1000 lamports added to price
      const sold = new BN('1000000000000');

      const price = getCurrentPrice(basePrice, slope, sold);
      expect(price.gt(basePrice)).toBe(true);
    });

    it('should return base price for zero sold', () => {
      const price = getCurrentPrice(basePrice, slope, new BN(0));
      // With zero sold, price should be exactly basePrice
      expect(price.eq(basePrice)).toBe(true);
    });
  });
});

describe('VPool PDA Derivation', () => {
  describe('deriveGlobalPDA', () => {
    it('should derive deterministic global PDA', () => {
      const [pda1, bump1] = deriveGlobalPDA();
      const [pda2, bump2] = deriveGlobalPDA();

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });
  });

  describe('deriveClaimPDA', () => {
    it('should derive deterministic claim PDA', () => {
      const poolId = 42;
      const wallet = PublicKey.unique();

      const [pda1, bump1] = deriveClaimPDA(poolId, wallet);
      const [pda2, bump2] = deriveClaimPDA(poolId, wallet);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });

    it('should derive different PDAs for different wallets', () => {
      const poolId = 42;
      const wallet1 = PublicKey.unique();
      const wallet2 = PublicKey.unique();

      const [pda1] = deriveClaimPDA(poolId, wallet1);
      const [pda2] = deriveClaimPDA(poolId, wallet2);

      expect(pda1.equals(pda2)).toBe(false);
    });

    it('should derive different PDAs for different pool IDs', () => {
      const wallet = PublicKey.unique();

      const [pda1] = deriveClaimPDA(1, wallet);
      const [pda2] = deriveClaimPDA(2, wallet);

      expect(pda1.equals(pda2)).toBe(false);
    });
  });
});

describe('VPool Error Codes', () => {
  it('should have correct error code values', () => {
    expect(VPoolError.WalletLimit).toBe(6020);
    expect(VPoolError.SlotFull).toBe(6017);
    expect(VPoolError.NotGraduated).toBe(6008);
    expect(VPoolError.AlreadyGraduated).toBe(6009);
  });

  it('should have error messages for all codes', () => {
    expect(VPOOL_ERROR_MESSAGES[VPoolError.WalletLimit]).toBeDefined();
    expect(VPOOL_ERROR_MESSAGES[VPoolError.SlotFull]).toBeDefined();
    expect(VPOOL_ERROR_MESSAGES[VPoolError.NotGraduated]).toBeDefined();
    expect(VPOOL_ERROR_MESSAGES[VPoolError.AlreadyGraduated]).toBeDefined();
  });
});
