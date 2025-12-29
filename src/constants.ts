import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

// ============================================================================
// Program ID
// ============================================================================
export const PROGRAM_ID = new PublicKey('3AMM53MsJZy2Jvf7PeHHga3bsGjWV4TSaYz29WUtcdje');

// ============================================================================
// Token Programs
// ============================================================================
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

// ============================================================================
// Pool Constants
// ============================================================================
export const MIN_AMP = new BN(1);
export const MAX_AMP = new BN(100000);
export const DEFAULT_FEE_BPS = new BN(30);
export const ADMIN_FEE_PCT = new BN(50);
export const MIN_SWAP = new BN(100000);
export const MIN_DEPOSIT = new BN(100000000);
export const NEWTON_ITERATIONS = 255;
export const RAMP_MIN_DURATION = 86400; // 1 day
export const COMMIT_DELAY = 3600; // 1 hour
export const MIGRATION_FEE_BPS = new BN(1337);
export const MAX_TOKENS = 8;

// ============================================================================
// Analytics Constants
// ============================================================================
export const BLOOM_SIZE = 128;
export const OHLCV_24H = 24;
export const OHLCV_7D = 7;
export const SLOTS_PER_HOUR = 9000;  // ~400ms * 9000 = 1 hour
export const SLOTS_PER_DAY = 216000; // 24 hours

// ============================================================================
// Instruction Discriminators (little-endian byte order)
// ============================================================================
export const DISCRIMINATORS = {
  // Pool creation - matches C D_CREATEPOOL etc
  CREATEPOOL: Buffer.from([0xf9, 0xe3, 0xa7, 0xc8, 0xd1, 0xe4, 0xb9, 0xf2]), // 0xf2b9e4d1c8a7e3f9
  CREATEPN:   Buffer.from([0x1b, 0x7c, 0xc5, 0xe5, 0xbc, 0x33, 0x9c, 0x27]), // 0x27c933bce5c77c1b
  INITT0V:    Buffer.from([0x9f, 0x4a, 0x3e, 0x0f, 0x0d, 0x3b, 0x8c, 0x5e]), // 0x5e8c3b0d0f3e4a9f
  INITT1V:    Buffer.from([0x8a, 0x5e, 0x2d, 0x3b, 0x1c, 0x9f, 0x4e, 0x7a]), // 0x7a4e9f1c3b2d5e8a
  INITLPM:    Buffer.from([0xf2, 0xe7, 0xb8, 0xc5, 0xa3, 0xe9, 0xd1, 0xf4]), // 0xf4d1e9a3c5b8e7f2

  // Swaps
  SWAP:       Buffer.from([0xc8, 0x87, 0x75, 0xe1, 0x91, 0x9e, 0xc6, 0x82]), // 0x82c69e91e17587c8
  SWAPT0T1:   Buffer.from([0x2a, 0x4e, 0xf1, 0xe0, 0xb7, 0xf2, 0x2a, 0x64]), // 0x642af2b7e0f14e2a
  SWAPT1T0:   Buffer.from([0xc8, 0xc4, 0x75, 0xac, 0x1b, 0x13, 0x0e, 0x3a]), // 0x3a0e131bac75c4c8
  SWAPN:      Buffer.from([0xf8, 0xe5, 0xd9, 0xb2, 0xc7, 0xe3, 0xa8, 0xf1]), // 0xf1a8e3c7b2d9e5f8
  MIGT0T1:    Buffer.from([0xd5, 0xe9, 0xb7, 0xc3, 0xa8, 0xf1, 0xe4, 0xd2]), // 0xd2e4f1a8c3b7e9d5
  MIGT1T0:    Buffer.from([0xb8, 0x3d, 0x39, 0x26, 0x94, 0x77, 0x88, 0x18]), // 0x1888779426393db8

  // Liquidity
  ADDLIQ:     Buffer.from([0xa9, 0xe5, 0xd1, 0xb3, 0xf8, 0xc4, 0xe7, 0xa2]), // 0xa2e7c4f8b3d1e5a9
  ADDLIQ1:    Buffer.from([0xe6, 0x12, 0x2e, 0x3c, 0x4e, 0x8b, 0xc9, 0x51]), // 0x51c98b4e3c2e12e6
  ADDLIQN:    Buffer.from([0xf6, 0xe4, 0xe9, 0xb1, 0xa8, 0xc2, 0xf7, 0xe3]), // 0xe3f7a2c8d1b9e4f6
  REMLIQ:     Buffer.from([0x02, 0xf9, 0xc5, 0x75, 0x2c, 0xbc, 0x54, 0x2e]), // 0x2e54bc2c75c9f902
  REMLIQN:    Buffer.from([0xb4, 0xb1, 0xe9, 0xd7, 0xc5, 0xa2, 0xe8, 0xb3]), // 0xb3f8e2a5c7d9e1b4

  // Admin
  SETPAUSE:   Buffer.from([0xc9, 0x6e, 0x0d, 0x7e, 0x2b, 0x76, 0x75, 0xe0]), // 0xe075762b7e0d6ec9
  UPDFEE:     Buffer.from([0x4a, 0x1f, 0x9d, 0x7c, 0x5b, 0x2e, 0x3a, 0x8f]), // 0x8f3a2e5b7c9d1f4a
  WDRAWFEE:   Buffer.from([0xf8, 0xe7, 0xb1, 0xc8, 0xa2, 0xd3, 0xe5, 0xf9]), // 0xf9e5d3a2c8b1e7f8
  COMMITAMP:  Buffer.from([0xc4, 0xe2, 0xb8, 0xa5, 0xf7, 0xe3, 0xd9, 0xc1]), // 0xc1d9e3f7a5b8e2c4
  RAMPAMP:    Buffer.from([0x6a, 0x8e, 0x2d, 0x7b, 0x3f, 0x5e, 0x1c, 0x9a]), // 0x9a1c5e3f7b2d8e6a
  STOPRAMP:   Buffer.from([0x53, 0x10, 0xa2, 0x15, 0xbb, 0x27, 0x94, 0x3c]), // 0x3c9427bb15a21053
  INITAUTH:   Buffer.from([0xf4, 0xf8, 0xe1, 0xb3, 0xc9, 0xa7, 0xe2, 0xf5]), // 0xf5e2a7c9d3b1e8f4
  COMPLAUTH:  Buffer.from([0xf5, 0xe1, 0xe9, 0xb7, 0xa4, 0xd2, 0xe8, 0xf6]), // 0xf6e8d2a4c7b9e1f5
  CANCELAUTH: Buffer.from([0xf6, 0xe8, 0xb2, 0xd5, 0xc1, 0xa9, 0xe3, 0xf7]), // 0xf7e3a9c1d5b2e8f6

  // Farming
  CREATEFARM: Buffer.from([0x5c, 0x5d, 0x1a, 0x2f, 0x8e, 0x0c, 0x7b, 0x6d]), // 0x6d7b0c8e2f1a3d5c
  STAKELP:    Buffer.from([0xf7, 0xe2, 0xb9, 0xb3, 0xa7, 0xe1, 0xd4, 0xf8]), // 0xf8d4e1a7c3b9e2f7
  UNSTAKELP:  Buffer.from([0xbc, 0xf8, 0x34, 0x4e, 0x65, 0xbf, 0x66, 0x41]), // 0x4166bf654e34f8bc
  CLAIMFARM:  Buffer.from([0x9b, 0xec, 0xd6, 0xe0, 0xb7, 0x62, 0x75, 0x07]), // 0x075762b7e0d6ec9b
  LOCKLP:     Buffer.from([0xec, 0x8c, 0x02, 0x5f, 0x01, 0x83, 0xfb, 0xfe]), // 0xfefb83015f028cec
  CLAIMULP:   Buffer.from([0x1e, 0x8b, 0xe8, 0x5c, 0xf4, 0x93, 0x85, 0xca]), // 0xca8593f45ce88b1e

  // Lottery
  CREATELOT:  Buffer.from([0xd4, 0xe2, 0xb8, 0xa3, 0xf5, 0xe7, 0xc9, 0xd1]), // 0xd1c9e7f5a3b8e2d4
  ENTERLOT:   Buffer.from([0xfc, 0x48, 0xef, 0x4e, 0x3a, 0x38, 0x95, 0xe7]), // 0xe795383a4eef48fc
  DRAWLOT:    Buffer.from([0x11, 0xbc, 0x7c, 0x4d, 0x5a, 0x22, 0x61, 0x13]), // 0x1361225a4d7cbc11
  CLAIMLOT:   Buffer.from([0xf4, 0x3c, 0x9f, 0x15, 0x3f, 0x5e, 0x7b, 0x7e]), // 0x7e7b5e3f15f93cf4

  // Registry
  INITREG:    Buffer.from([0x18, 0x07, 0x60, 0xf5, 0xd4, 0xc3, 0xb2, 0xa1]), // 0xa1b2c3d4e5f60718
  REGPOOL:    Buffer.from([0x29, 0x18, 0x07, 0xf6, 0xe5, 0xd4, 0xc3, 0xb2]), // 0xb2c3d4e5f6071829
  UNREGPOOL:  Buffer.from([0x30, 0x29, 0x18, 0x07, 0xf6, 0xe5, 0xd4, 0xc3]), // 0xc3d4e5f607182930

  // Oracle
  GETTWAP:    Buffer.from([0x01, 0x74, 0x65, 0x67, 0x61, 0x70, 0x77, 0x74]), // 0x7477617067657401

  // Circuit Breaker
  SETCB:      Buffer.from([0x01, 0xcb, 0x01, 0xcb, 0x01, 0xcb, 0x01, 0xcb]), // 0xcb01cb01cb01cb01
  RESETCB:    Buffer.from([0x02, 0xcb, 0x02, 0xcb, 0x02, 0xcb, 0x02, 0xcb]), // 0xcb02cb02cb02cb02

  // Rate Limiting
  SETRL:      Buffer.from([0x6c, 0x72, 0x01, 0x6c, 0x72, 0x01, 0x6c, 0x72]), // 0x726c01726c01726c

  // Oracle Config
  SETORACLE:  Buffer.from([0x04, 0x03, 0x02, 0x01, 0x6c, 0x63, 0x72, 0x6f]), // 0x6f72636c01020304

  // Governance
  GOVPROP:    Buffer.from([0x00, 0x70, 0x6f, 0x72, 0x70, 0x76, 0x6f, 0x67]), // 0x676f7670726f7000
  GOVVOTE:    Buffer.from([0x00, 0x65, 0x74, 0x6f, 0x76, 0x76, 0x6f, 0x67]), // 0x676f76766f746500
  GOVEXEC:    Buffer.from([0x63, 0x65, 0x78, 0x65, 0x76, 0x6f, 0x67, 0x00]), // 0x00676f7665786563
  GOVCNCL:    Buffer.from([0x6c, 0x63, 0x6e, 0x63, 0x76, 0x6f, 0x67, 0x00]), // 0x00676f76636e636c

  // Orderbook
  INITBOOK:   Buffer.from([0x6b, 0x6f, 0x6f, 0x62, 0x74, 0x69, 0x6e, 0x69]), // 0x696e6974626f6f6b
  PLACEORD:   Buffer.from([0x64, 0x72, 0x6f, 0x65, 0x63, 0x61, 0x6c, 0x70]), // 0x706c6163656f7264
  CANCELORD:  Buffer.from([0x72, 0x6f, 0x6c, 0x65, 0x63, 0x6e, 0x61, 0x63]), // 0x63616e63656c6f72
  FILLORD:    Buffer.from([0x65, 0x64, 0x72, 0x6f, 0x6c, 0x6c, 0x69, 0x66]), // 0x66696c6c6f726465

  // Concentrated Liquidity
  INITCLPL:   Buffer.from([0x01, 0x01, 0x6c, 0x6f, 0x6f, 0x70, 0x6c, 0x63]), // 0x636c706f6f6c0101
  CLMINT:     Buffer.from([0x01, 0x01, 0x74, 0x6e, 0x69, 0x6d, 0x6c, 0x63]), // 0x636c6d696e740101
  CLBURN:     Buffer.from([0x01, 0x01, 0x6e, 0x72, 0x75, 0x62, 0x6c, 0x63]), // 0x636c6275726e0101
  CLCOLLECT:  Buffer.from([0x63, 0x65, 0x6c, 0x6c, 0x6f, 0x63, 0x6c, 0x63]), // 0x636c636f6c6c6563
  CLSWAP:     Buffer.from([0x01, 0x01, 0x70, 0x61, 0x77, 0x73, 0x6c, 0x63]), // 0x636c737761700101

  // Flash Loans
  FLASHLOAN:  Buffer.from([0x61, 0x6f, 0x6c, 0x68, 0x73, 0x61, 0x6c, 0x66]), // 0x666c6173686c6f61
  FLASHREPY:  Buffer.from([0x70, 0x65, 0x72, 0x68, 0x73, 0x61, 0x6c, 0x66]), // 0x666c617368726570

  // Multi-hop
  MULTIHOP:   Buffer.from([0x70, 0x6f, 0x68, 0x69, 0x74, 0x6c, 0x75, 0x6d]), // 0x6d756c7469686f70

  // ML Brain
  INITML:     Buffer.from([0x72, 0x62, 0x6c, 0x6d, 0x74, 0x69, 0x6e, 0x69]), // 0x696e69746d6c6272
  CFGML:      Buffer.from([0x61, 0x72, 0x62, 0x6c, 0x6d, 0x67, 0x66, 0x63]), // 0x6366676d6c627261
  TRAINML:    Buffer.from([0x00, 0x6c, 0x6d, 0x6e, 0x69, 0x61, 0x72, 0x74]), // 0x747261696e6d6c00
  APPLYML:    Buffer.from([0x00, 0x6c, 0x6d, 0x79, 0x6c, 0x70, 0x70, 0x61]), // 0x6170706c796d6c00
  LOGML:      Buffer.from([0x61, 0x74, 0x73, 0x6c, 0x6d, 0x67, 0x6f, 0x6c]), // 0x6c6f676d6c737461

  // Transfer Hook
  TH_EXEC:    Buffer.from([0x69, 0x25, 0x65, 0xc5, 0x4b, 0xfb, 0x66, 0x1a]), // 0x1a66fb4bc5652569
  TH_INIT:    Buffer.from([0x2b, 0x22, 0x0d, 0x31, 0xa7, 0x58, 0xeb, 0xeb]), // 0xebeb58a7310d222b
} as const;

// ============================================================================
// Account Discriminators (8-byte ASCII strings)
// ============================================================================
export const ACCOUNT_DISCRIMINATORS = {
  POOL:      Buffer.from('POOLSWAP'),  // 0x504f4f4c53574150
  NPOOL:     Buffer.from('NPOOLSWA'),  // 0x4e504f4f4c535741
  FARM:      Buffer.from('FARMSWAP'),  // 0x4641524d53574150
  UFARM:     Buffer.from('UFARMSWA'),  // 0x554641524d535741
  LOTTERY:   Buffer.from('LOTTERY!'),  // 0x4c4f545445525921
  LOTENTRY:  Buffer.from('LOTENTRY'),  // 0x4c4f54454e545259
  REGISTRY:  Buffer.from('REGISTRY'),  // 0x5245474953545259
  MLBRAIN:   Buffer.from('MLBRAIN!'),  // 0x4d4c425241494e21
  CLPOOL:    Buffer.from('CLPOOL!!'),  // Concentrated liquidity pool
  CLPOS:     Buffer.from('CLPOSIT!'),  // CL position
  BOOK:      Buffer.from('ORDERBOK'),  // Orderbook
  AIFEE:     Buffer.from('AIFEE!!!'),  // AI fee manager
  THMETA:    Buffer.from('THMETA!!'),  // Transfer hook metadata
  GOVPROP:   Buffer.from('GOVPROP!'),  // Governance proposal
  GOVVOTE:   Buffer.from('GOVVOTE!'),  // Governance vote
} as const;

// ============================================================================
// Error Codes - matches C error definitions
// ============================================================================
export enum AeX402Error {
  Paused = 6000,
  InvalidAmp = 6001,
  MathOverflow = 6002,
  ZeroAmount = 6003,
  SlippageExceeded = 6004,
  InvalidInvariant = 6005,
  InsufficientLiquidity = 6006,
  VaultMismatch = 6007,
  Expired = 6008,
  AlreadyInitialized = 6009,
  Unauthorized = 6010,
  RampConstraint = 6011,
  Locked = 6012,
  FarmingError = 6013,
  InvalidOwner = 6014,
  InvalidDiscriminator = 6015,
  CpiFailed = 6016,
  Full = 6017,              // Orderbook/registry full
  CircuitBreaker = 6018,    // Circuit breaker triggered
  OracleError = 6019,       // Oracle price validation failed
  RateLimit = 6020,         // Rate limit exceeded
  GovernanceError = 6021,   // Governance error
  OrderError = 6022,        // Orderbook error
  TickError = 6023,         // CL tick error
  RangeError = 6024,        // CL range error
  FlashError = 6025,        // Flash loan error
  Cooldown = 6026,          // Cooldown not elapsed
  MevProtection = 6027,     // MEV protection triggered
  StaleData = 6028,         // Stale oracle/data
  BiasError = 6029,         // ML bias error
  DurationError = 6030,     // Invalid duration
}

export const ERROR_MESSAGES: Record<AeX402Error, string> = {
  [AeX402Error.Paused]: 'Pool is paused',
  [AeX402Error.InvalidAmp]: 'Invalid amplification coefficient',
  [AeX402Error.MathOverflow]: 'Math overflow',
  [AeX402Error.ZeroAmount]: 'Zero amount',
  [AeX402Error.SlippageExceeded]: 'Slippage exceeded',
  [AeX402Error.InvalidInvariant]: 'Invalid invariant or PDA mismatch',
  [AeX402Error.InsufficientLiquidity]: 'Insufficient liquidity',
  [AeX402Error.VaultMismatch]: 'Vault mismatch',
  [AeX402Error.Expired]: 'Expired or ended',
  [AeX402Error.AlreadyInitialized]: 'Already initialized',
  [AeX402Error.Unauthorized]: 'Unauthorized',
  [AeX402Error.RampConstraint]: 'Ramp constraint violated',
  [AeX402Error.Locked]: 'Tokens are locked',
  [AeX402Error.FarmingError]: 'Farming error',
  [AeX402Error.InvalidOwner]: 'Invalid account owner',
  [AeX402Error.InvalidDiscriminator]: 'Invalid account discriminator',
  [AeX402Error.CpiFailed]: 'CPI call failed',
  [AeX402Error.Full]: 'Orderbook/registry is full',
  [AeX402Error.CircuitBreaker]: 'Circuit breaker triggered',
  [AeX402Error.OracleError]: 'Oracle price validation failed',
  [AeX402Error.RateLimit]: 'Rate limit exceeded',
  [AeX402Error.GovernanceError]: 'Governance error',
  [AeX402Error.OrderError]: 'Orderbook error',
  [AeX402Error.TickError]: 'Invalid tick',
  [AeX402Error.RangeError]: 'Invalid price range',
  [AeX402Error.FlashError]: 'Flash loan error',
  [AeX402Error.Cooldown]: 'Cooldown period not elapsed',
  [AeX402Error.MevProtection]: 'MEV protection triggered',
  [AeX402Error.StaleData]: 'Stale data',
  [AeX402Error.BiasError]: 'ML bias error',
  [AeX402Error.DurationError]: 'Invalid duration',
};

// Backwards compatibility alias
export const StableSwapError = AeX402Error;

// ============================================================================
// TWAP Windows
// ============================================================================
export enum TwapWindow {
  Hour1 = 0,
  Hour4 = 1,
  Hour24 = 2,
  Day7 = 3,
}

// ============================================================================
// Circuit Breaker Constants
// ============================================================================
export const CB_PRICE_DEV_BPS = 1000;      // 10% price deviation triggers
export const CB_VOLUME_MULT = 10;          // Volume > 10x avg triggers
export const CB_COOLDOWN_SLOTS = 9000;     // ~1 hour cooldown
export const CB_AUTO_RESUME_SLOTS = 54000; // 6 hour auto-resume

// ============================================================================
// Rate Limiting Constants
// ============================================================================
export const RL_SLOTS_PER_EPOCH = 750;     // ~5 minute epochs (M-1 fix)

// ============================================================================
// Governance Constants
// ============================================================================
export const GOV_VOTE_SLOTS = 518400;      // ~3 days voting
export const GOV_TIMELOCK_SLOTS = 172800;  // ~1 day execution delay
export const GOV_QUORUM_BPS = 1000;        // 10% of LP supply must vote
export const GOV_THRESHOLD_BPS = 5000;     // 50%+ of votes to pass

// ============================================================================
// ML Brain Constants
// ============================================================================
export const ML_GAMMA = 0.9;     // Discount factor
export const ML_ALPHA = 0.1;     // Learning rate
export const ML_EPSILON = 0.1;   // Exploration rate
export const ML_NUM_STATES = 27; // 3^3 states
export const ML_NUM_ACTIONS = 9; // 9 possible actions
