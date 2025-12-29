import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';
import {
  parsePool,
  parseNPool,
  parseFarm,
  parseUserFarm,
  parseLottery,
  parseLotteryEntry,
  derivePoolPda,
  deriveFarmPda,
  deriveUserFarmPda,
  deriveLotteryPda,
  deriveLotteryEntryPda,
} from '../src/accounts';
import { ACCOUNT_DISCRIMINATORS, PROGRAM_ID, BLOOM_SIZE, OHLCV_24H, OHLCV_7D } from '../src/constants';

describe('Account Parsing', () => {
  // Helper to create a buffer with discriminator
  const createAccountBuffer = (disc: Buffer, size: number): Buffer => {
    const buf = Buffer.alloc(size);
    disc.copy(buf, 0);
    return buf;
  };

  // Helper to write pubkey at offset
  const writePubkey = (buf: Buffer, offset: number, key: PublicKey) => {
    key.toBuffer().copy(buf, offset);
  };

  // Helper to write u64 at offset
  const writeU64 = (buf: Buffer, offset: number, value: number | BN) => {
    const bn = typeof value === 'number' ? new BN(value) : value;
    const bytes = bn.toArray('le', 8);
    Buffer.from(bytes).copy(buf, offset);
  };

  // Helper to write u8 at offset
  const writeU8 = (buf: Buffer, offset: number, value: number) => {
    buf.writeUInt8(value, offset);
  };

  describe('parsePool', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(100);
      expect(parsePool(buf)).toBeNull();
    });

    it('should return null for wrong discriminator', () => {
      const buf = Buffer.alloc(1024);
      Buffer.from('WRONGDSC').copy(buf, 0);
      expect(parsePool(buf)).toBeNull();
    });

    it('should parse valid Pool account', () => {
      // Pool size: ~920 bytes minimum
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.POOL, 1024);

      const authority = PublicKey.unique();
      const mint0 = PublicKey.unique();
      const mint1 = PublicKey.unique();
      const vault0 = PublicKey.unique();
      const vault1 = PublicKey.unique();
      const lpMint = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, authority); offset += 32;
      writePubkey(buf, offset, mint0); offset += 32;
      writePubkey(buf, offset, mint1); offset += 32;
      writePubkey(buf, offset, vault0); offset += 32;
      writePubkey(buf, offset, vault1); offset += 32;
      writePubkey(buf, offset, lpMint); offset += 32;

      // Amp fields
      writeU64(buf, offset, 100); offset += 8;  // amp
      writeU64(buf, offset, 100); offset += 8;  // initAmp
      writeU64(buf, offset, 200); offset += 8;  // targetAmp
      writeU64(buf, offset, 1000000); offset += 8;  // rampStart
      writeU64(buf, offset, 2000000); offset += 8;  // rampStop

      // Fee fields
      writeU64(buf, offset, 30); offset += 8;   // feeBps
      writeU64(buf, offset, 50); offset += 8;   // adminFeePct

      // Balance fields
      writeU64(buf, offset, 1000000000); offset += 8;  // bal0
      writeU64(buf, offset, 1000000000); offset += 8;  // bal1
      writeU64(buf, offset, 1000000000); offset += 8;  // lpSupply
      writeU64(buf, offset, 0); offset += 8;           // adminFee0
      writeU64(buf, offset, 0); offset += 8;           // adminFee1

      // Volume fields
      writeU64(buf, offset, 5000000000); offset += 8;  // vol0
      writeU64(buf, offset, 5000000000); offset += 8;  // vol1

      // Flags
      writeU8(buf, offset, 0); offset += 1;     // paused
      writeU8(buf, offset, 255); offset += 1;   // bump
      writeU8(buf, offset, 254); offset += 1;   // vault0Bump
      writeU8(buf, offset, 253); offset += 1;   // vault1Bump
      writeU8(buf, offset, 252); offset += 1;   // lpMintBump
      offset += 3;  // _pad[3]

      const pool = parsePool(buf);
      expect(pool).not.toBeNull();
      expect(pool!.authority.equals(authority)).toBe(true);
      expect(pool!.mint0.equals(mint0)).toBe(true);
      expect(pool!.mint1.equals(mint1)).toBe(true);
      expect(pool!.vault0.equals(vault0)).toBe(true);
      expect(pool!.vault1.equals(vault1)).toBe(true);
      expect(pool!.lpMint.equals(lpMint)).toBe(true);
      expect(pool!.amp.toNumber()).toBe(100);
      expect(pool!.feeBps.toNumber()).toBe(30);
      expect(pool!.bal0.toNumber()).toBe(1000000000);
      expect(pool!.paused).toBe(false);
      expect(pool!.bump).toBe(255);
      expect(pool!.hourlyCandles.length).toBe(OHLCV_24H);
      expect(pool!.dailyCandles.length).toBe(OHLCV_7D);
    });
  });

  describe('parseNPool', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(100);
      expect(parseNPool(buf)).toBeNull();
    });

    it('should return null for wrong discriminator', () => {
      const buf = Buffer.alloc(2048);
      Buffer.from('WRONGDSC').copy(buf, 0);
      expect(parseNPool(buf)).toBeNull();
    });

    it('should parse valid NPool account', () => {
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.NPOOL, 2048);

      const authority = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, authority); offset += 32;

      writeU8(buf, offset, 4); offset += 1;    // nTokens
      writeU8(buf, offset, 0); offset += 1;    // paused
      writeU8(buf, offset, 255); offset += 1;  // bump
      offset += 5;  // _pad[5]

      writeU64(buf, offset, 100); offset += 8;  // amp
      writeU64(buf, offset, 30); offset += 8;   // feeBps
      writeU64(buf, offset, 50); offset += 8;   // adminFeePct
      writeU64(buf, offset, 1000000); offset += 8;  // lpSupply

      const npool = parseNPool(buf);
      expect(npool).not.toBeNull();
      expect(npool!.authority.equals(authority)).toBe(true);
      expect(npool!.nTokens).toBe(4);
      expect(npool!.paused).toBe(false);
      expect(npool!.bump).toBe(255);
      expect(npool!.amp.toNumber()).toBe(100);
      expect(npool!.mints.length).toBe(8);  // MAX_TOKENS
      expect(npool!.vaults.length).toBe(8);
      expect(npool!.balances.length).toBe(8);
      expect(npool!.adminFees.length).toBe(8);
    });
  });

  describe('parseFarm', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(50);
      expect(parseFarm(buf)).toBeNull();
    });

    it('should parse valid Farm account', () => {
      // Farm: 8 + 32 + 32 + 8*6 = 120 bytes
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.FARM, 120);

      const pool = PublicKey.unique();
      const rewardMint = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, pool); offset += 32;
      writePubkey(buf, offset, rewardMint); offset += 32;
      writeU64(buf, offset, 1000000); offset += 8;    // rewardRate
      writeU64(buf, offset, 1700000000); offset += 8; // startTime
      writeU64(buf, offset, 1800000000); offset += 8; // endTime
      writeU64(buf, offset, 5000000000); offset += 8; // totalStaked
      writeU64(buf, offset, 1000000); offset += 8;    // accReward
      writeU64(buf, offset, 1700000000); offset += 8; // lastUpdate

      const farm = parseFarm(buf);
      expect(farm).not.toBeNull();
      expect(farm!.pool.equals(pool)).toBe(true);
      expect(farm!.rewardMint.equals(rewardMint)).toBe(true);
      expect(farm!.rewardRate.toNumber()).toBe(1000000);
      expect(farm!.totalStaked.toNumber()).toBe(5000000000);
    });
  });

  describe('parseUserFarm', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(50);
      expect(parseUserFarm(buf)).toBeNull();
    });

    it('should parse valid UserFarm account (96 bytes)', () => {
      // UserFarm: 8 + 32 + 32 + 8 + 8 + 8 = 96 bytes
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.UFARM, 96);

      const owner = PublicKey.unique();
      const farm = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, owner); offset += 32;
      writePubkey(buf, offset, farm); offset += 32;
      writeU64(buf, offset, 1000000000); offset += 8;  // staked
      writeU64(buf, offset, 500000); offset += 8;      // rewardDebt
      writeU64(buf, offset, 1800000000); offset += 8;  // lockEnd

      const userFarm = parseUserFarm(buf);
      expect(userFarm).not.toBeNull();
      expect(userFarm!.owner.equals(owner)).toBe(true);
      expect(userFarm!.farm.equals(farm)).toBe(true);
      expect(userFarm!.staked.toNumber()).toBe(1000000000);
      expect(userFarm!.rewardDebt.toNumber()).toBe(500000);
      expect(userFarm!.lockEnd.toNumber()).toBe(1800000000);
    });
  });

  describe('parseLottery', () => {
    it('should return null for buffer too small', () => {
      const buf = Buffer.alloc(100);
      expect(parseLottery(buf)).toBeNull();
    });

    it('should parse valid Lottery account', () => {
      // Lottery: 8 + 32*3 + 8*5 + 1*2 + 6 = 152 bytes
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.LOTTERY, 152);

      const pool = PublicKey.unique();
      const authority = PublicKey.unique();
      const lotteryVault = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, pool); offset += 32;
      writePubkey(buf, offset, authority); offset += 32;
      writePubkey(buf, offset, lotteryVault); offset += 32;
      writeU64(buf, offset, 1000000); offset += 8;     // ticketPrice
      writeU64(buf, offset, 100); offset += 8;         // totalTickets
      writeU64(buf, offset, 100000000); offset += 8;   // prizePool
      writeU64(buf, offset, 1800000000); offset += 8;  // endTime
      writeU64(buf, offset, 42); offset += 8;          // winningTicket
      writeU8(buf, offset, 1); offset += 1;            // drawn = true
      writeU8(buf, offset, 0); offset += 1;            // claimed = false

      const lottery = parseLottery(buf);
      expect(lottery).not.toBeNull();
      expect(lottery!.pool.equals(pool)).toBe(true);
      expect(lottery!.authority.equals(authority)).toBe(true);
      expect(lottery!.lotteryVault.equals(lotteryVault)).toBe(true);
      expect(lottery!.ticketPrice.toNumber()).toBe(1000000);
      expect(lottery!.totalTickets.toNumber()).toBe(100);
      expect(lottery!.winningTicket.toNumber()).toBe(42);
      expect(lottery!.drawn).toBe(true);
      expect(lottery!.claimed).toBe(false);
    });
  });

  describe('parseLotteryEntry', () => {
    it('should parse valid LotteryEntry account', () => {
      // LotteryEntry: 8 + 32*2 + 8*2 = 88 bytes
      const buf = createAccountBuffer(ACCOUNT_DISCRIMINATORS.LOTENTRY, 88);

      const owner = PublicKey.unique();
      const lottery = PublicKey.unique();

      let offset = 8;
      writePubkey(buf, offset, owner); offset += 32;
      writePubkey(buf, offset, lottery); offset += 32;
      writeU64(buf, offset, 0); offset += 8;    // ticketStart
      writeU64(buf, offset, 10); offset += 8;   // ticketCount

      const entry = parseLotteryEntry(buf);
      expect(entry).not.toBeNull();
      expect(entry!.owner.equals(owner)).toBe(true);
      expect(entry!.lottery.equals(lottery)).toBe(true);
      expect(entry!.ticketStart.toNumber()).toBe(0);
      expect(entry!.ticketCount.toNumber()).toBe(10);
    });
  });
});

describe('PDA Derivation', () => {
  const mint0 = PublicKey.unique();
  const mint1 = PublicKey.unique();

  describe('derivePoolPda', () => {
    it('should derive deterministic pool PDA', () => {
      const [pda1, bump1] = derivePoolPda(mint0, mint1);
      const [pda2, bump2] = derivePoolPda(mint0, mint1);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });

    it('should derive different PDAs for different mints', () => {
      const [pda1] = derivePoolPda(mint0, mint1);
      const [pda2] = derivePoolPda(mint1, mint0);

      expect(pda1.equals(pda2)).toBe(false);
    });
  });

  describe('deriveFarmPda', () => {
    it('should derive deterministic farm PDA', () => {
      const [poolPda] = derivePoolPda(mint0, mint1);
      const [pda1, bump1] = deriveFarmPda(poolPda);
      const [pda2, bump2] = deriveFarmPda(poolPda);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });
  });

  describe('deriveUserFarmPda', () => {
    it('should derive deterministic user farm PDA', () => {
      const farm = PublicKey.unique();
      const user = PublicKey.unique();

      const [pda1, bump1] = deriveUserFarmPda(farm, user);
      const [pda2, bump2] = deriveUserFarmPda(farm, user);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });

    it('should derive different PDAs for different users', () => {
      const farm = PublicKey.unique();
      const user1 = PublicKey.unique();
      const user2 = PublicKey.unique();

      const [pda1] = deriveUserFarmPda(farm, user1);
      const [pda2] = deriveUserFarmPda(farm, user2);

      expect(pda1.equals(pda2)).toBe(false);
    });
  });

  describe('deriveLotteryPda', () => {
    it('should derive deterministic lottery PDA', () => {
      const pool = PublicKey.unique();

      const [pda1, bump1] = deriveLotteryPda(pool);
      const [pda2, bump2] = deriveLotteryPda(pool);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });
  });

  describe('deriveLotteryEntryPda', () => {
    it('should derive deterministic lottery entry PDA', () => {
      const lottery = PublicKey.unique();
      const user = PublicKey.unique();

      const [pda1, bump1] = deriveLotteryEntryPda(lottery, user);
      const [pda2, bump2] = deriveLotteryEntryPda(lottery, user);

      expect(pda1.equals(pda2)).toBe(true);
      expect(bump1).toBe(bump2);
    });
  });
});
