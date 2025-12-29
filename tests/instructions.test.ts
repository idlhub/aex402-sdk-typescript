import { PublicKey, SystemProgram } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID } from '@solana/spl-token';
import BN from 'bn.js';
import {
  createPoolInstruction,
  swapT0T1Instruction,
  swapT1T0Instruction,
  addLiquidityInstruction,
  removeLiquidityInstruction,
  setPauseInstruction,
  updateFeeInstruction,
  commitAmpInstruction,
  rampAmpInstruction,
  stopRampInstruction,
  initAuthTransferInstruction,
  completeAuthTransferInstruction,
  cancelAuthTransferInstruction,
  createFarmInstruction,
  stakeLpInstruction,
  unstakeLpInstruction,
  claimFarmInstruction,
} from '../src/instructions';
import { DISCRIMINATORS, PROGRAM_ID } from '../src/constants';

describe('Instruction Builders', () => {
  // Test accounts
  const pool = PublicKey.unique();
  const vault0 = PublicKey.unique();
  const vault1 = PublicKey.unique();
  const mint0 = PublicKey.unique();
  const mint1 = PublicKey.unique();
  const lpMint = PublicKey.unique();
  const userToken0 = PublicKey.unique();
  const userToken1 = PublicKey.unique();
  const userLp = PublicKey.unique();
  const user = PublicKey.unique();
  const authority = PublicKey.unique();

  describe('createPoolInstruction', () => {
    it('should build create pool instruction', () => {
      const ix = createPoolInstruction(pool, mint0, mint1, authority, {
        amp: new BN(100),
        bump: 255,
      });

      expect(ix.programId.equals(PROGRAM_ID)).toBe(true);
      expect(ix.keys.length).toBe(5);
      expect(ix.keys[0].pubkey.equals(pool)).toBe(true);
      expect(ix.keys[0].isWritable).toBe(true);
      expect(ix.keys[3].isSigner).toBe(true);

      // Check discriminator
      expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.CREATEPOOL)).toBe(true);
    });
  });

  describe('swapT0T1Instruction', () => {
    it('should build swap t0->t1 instruction', () => {
      const ix = swapT0T1Instruction(
        pool,
        vault0,
        vault1,
        userToken0,
        userToken1,
        user,
        { amountIn: new BN(1000000), minOut: new BN(990000) },
      );

      expect(ix.programId.equals(PROGRAM_ID)).toBe(true);
      expect(ix.keys.length).toBe(7);
      expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.SWAPT0T1)).toBe(true);

      // Check data layout: disc(8) + amountIn(8) + minOut(8)
      expect(ix.data.length).toBe(24);
    });

    it('should set correct account permissions', () => {
      const ix = swapT0T1Instruction(
        pool,
        vault0,
        vault1,
        userToken0,
        userToken1,
        user,
        { amountIn: new BN(1000000), minOut: new BN(990000) },
      );

      // Pool is writable (balance updates)
      expect(ix.keys[0].isWritable).toBe(true);
      // Vaults are writable (token transfers)
      expect(ix.keys[1].isWritable).toBe(true);
      expect(ix.keys[2].isWritable).toBe(true);
      // User token accounts are writable
      expect(ix.keys[3].isWritable).toBe(true);
      expect(ix.keys[4].isWritable).toBe(true);
      // User is signer
      expect(ix.keys[5].isSigner).toBe(true);
    });
  });

  describe('swapT1T0Instruction', () => {
    it('should build swap t1->t0 instruction', () => {
      const ix = swapT1T0Instruction(
        pool,
        vault0,
        vault1,
        userToken0,
        userToken1,
        user,
        { amountIn: new BN(1000000), minOut: new BN(990000) },
      );

      expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.SWAPT1T0)).toBe(true);
    });
  });

  describe('addLiquidityInstruction', () => {
    it('should build add liquidity instruction', () => {
      const ix = addLiquidityInstruction(
        pool,
        vault0,
        vault1,
        lpMint,
        userToken0,
        userToken1,
        userLp,
        user,
        { amount0: new BN(1000000), amount1: new BN(1000000), minLp: new BN(900000) },
      );

      expect(ix.programId.equals(PROGRAM_ID)).toBe(true);
      expect(ix.keys.length).toBe(9);
      expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.ADDLIQ)).toBe(true);

      // Check data layout: disc(8) + amt0(8) + amt1(8) + minLp(8)
      expect(ix.data.length).toBe(32);
    });
  });

  describe('removeLiquidityInstruction', () => {
    it('should build remove liquidity instruction', () => {
      const ix = removeLiquidityInstruction(
        pool,
        vault0,
        vault1,
        lpMint,
        userToken0,
        userToken1,
        userLp,
        user,
        { lpAmount: new BN(1000000), min0: new BN(900000), min1: new BN(900000) },
      );

      expect(ix.programId.equals(PROGRAM_ID)).toBe(true);
      expect(ix.keys.length).toBe(9);
      expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.REMLIQ)).toBe(true);

      // Check data layout: disc(8) + lpAmount(8) + min0(8) + min1(8)
      expect(ix.data.length).toBe(32);
    });
  });

  describe('Admin Instructions', () => {
    describe('setPauseInstruction', () => {
      it('should build pause instruction', () => {
        const ix = setPauseInstruction(pool, authority, true);

        expect(ix.keys.length).toBe(2);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.SETPAUSE)).toBe(true);
        // Check paused byte
        expect(ix.data[8]).toBe(1);
      });

      it('should build unpause instruction', () => {
        const ix = setPauseInstruction(pool, authority, false);
        expect(ix.data[8]).toBe(0);
      });
    });

    describe('updateFeeInstruction', () => {
      it('should build update fee instruction', () => {
        const ix = updateFeeInstruction(pool, authority, { feeBps: new BN(50) });

        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.UPDFEE)).toBe(true);
        expect(ix.data.length).toBe(16); // disc(8) + feeBps(8)
      });
    });

    describe('commitAmpInstruction', () => {
      it('should build commit amp instruction', () => {
        const ix = commitAmpInstruction(pool, authority, { targetAmp: new BN(200) });

        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.COMMITAMP)).toBe(true);
      });
    });

    describe('rampAmpInstruction', () => {
      it('should build ramp amp instruction', () => {
        const ix = rampAmpInstruction(pool, authority, {
          targetAmp: new BN(200),
          duration: new BN(86400),
        });

        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.RAMPAMP)).toBe(true);
        expect(ix.data.length).toBe(24); // disc(8) + targetAmp(8) + duration(8)
      });
    });

    describe('stopRampInstruction', () => {
      it('should build stop ramp instruction', () => {
        const ix = stopRampInstruction(pool, authority);

        expect(ix.keys.length).toBe(2);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.STOPRAMP)).toBe(true);
      });
    });

    describe('Authority Transfer', () => {
      it('should build init auth instruction', () => {
        const newAuth = PublicKey.unique();
        const ix = initAuthTransferInstruction(pool, authority, newAuth);

        expect(ix.keys.length).toBe(3);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.INITAUTH)).toBe(true);
      });

      it('should build complete auth instruction', () => {
        const ix = completeAuthTransferInstruction(pool, authority);

        expect(ix.keys.length).toBe(2);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.COMPLAUTH)).toBe(true);
      });

      it('should build cancel auth instruction', () => {
        const ix = cancelAuthTransferInstruction(pool, authority);

        expect(ix.keys.length).toBe(2);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.CANCELAUTH)).toBe(true);
      });
    });
  });

  describe('Farming Instructions', () => {
    const farm = PublicKey.unique();
    const rewardMint = PublicKey.unique();
    const userPos = PublicKey.unique();
    const lpVault = PublicKey.unique();
    const rewardVault = PublicKey.unique();
    const userReward = PublicKey.unique();

    describe('createFarmInstruction', () => {
      it('should build create farm instruction', () => {
        const ix = createFarmInstruction(farm, pool, rewardMint, authority, {
          rewardRate: new BN(1000000),
          startTime: new BN(1700000000),
          endTime: new BN(1800000000),
        });

        expect(ix.keys.length).toBe(5);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.CREATEFARM)).toBe(true);
        expect(ix.data.length).toBe(32); // disc(8) + rate(8) + start(8) + end(8)
      });
    });

    describe('stakeLpInstruction', () => {
      it('should build stake LP instruction', () => {
        const ix = stakeLpInstruction(userPos, farm, userLp, lpVault, user, {
          amount: new BN(1000000),
        });

        expect(ix.keys.length).toBe(6);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.STAKELP)).toBe(true);
      });
    });

    describe('unstakeLpInstruction', () => {
      it('should build unstake LP instruction', () => {
        const ix = unstakeLpInstruction(userPos, farm, userLp, lpVault, user, {
          amount: new BN(1000000),
        });

        expect(ix.keys.length).toBe(6);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.UNSTAKELP)).toBe(true);
      });
    });

    describe('claimFarmInstruction', () => {
      it('should build claim farm instruction', () => {
        const ix = claimFarmInstruction(userPos, farm, pool, rewardVault, userReward, user);

        expect(ix.keys.length).toBe(7);
        expect(ix.data.slice(0, 8).equals(DISCRIMINATORS.CLAIMFARM)).toBe(true);
      });
    });

  });
});

describe('Instruction Data Encoding', () => {
  it('should encode u64 in little-endian', () => {
    // Use a smaller number that fits in JS number precision
    const ix = swapT0T1Instruction(
      PublicKey.unique(),
      PublicKey.unique(),
      PublicKey.unique(),
      PublicKey.unique(),
      PublicKey.unique(),
      PublicKey.unique(),
      { amountIn: new BN('0102030405060708', 16), minOut: new BN(0) },
    );

    // After discriminator (8 bytes), check amountIn encoding
    const amountBytes = ix.data.slice(8, 16);
    expect(amountBytes[0]).toBe(0x08); // LSB first
    expect(amountBytes[1]).toBe(0x07);
    expect(amountBytes[7]).toBe(0x01); // MSB last
  });
});
