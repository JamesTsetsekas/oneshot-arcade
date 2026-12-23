/** One tick of driver intent. Quantised so input replays are compact and exact. */
export interface DriveInput { throttle: number; brake: number; steer: number; hand: boolean; boost: boolean; reset: boolean; horn: boolean }
export const NO_INPUT: DriveInput = { throttle: 0, brake: 0, steer: 0, hand: false, boost: false, reset: false, horn: false };
export const quantise = (i: DriveInput): DriveInput => ({ ...i, throttle: Math.round(i.throttle * 15) / 15, brake: Math.round(i.brake * 15) / 15, steer: Math.round(i.steer * 63) / 63 });
/** 4 + 4 bits pedals, 7 bits steer, 4 flags = 19 bits. */
export const packInput = (i: DriveInput): number =>
  Math.round(i.throttle * 15) | (Math.round(i.brake * 15) << 4) | ((Math.round(i.steer * 63) + 63) << 8) | (i.hand ? 1 << 15 : 0) | (i.boost ? 1 << 16 : 0) | (i.reset ? 1 << 17 : 0) | (i.horn ? 1 << 18 : 0);
export const unpackInput = (n: number): DriveInput => ({
  throttle: (n & 15) / 15, brake: ((n >> 4) & 15) / 15, steer: (((n >> 8) & 127) - 63) / 63, hand: !!(n & (1 << 15)), boost: !!(n & (1 << 16)), reset: !!(n & (1 << 17)), horn: !!(n & (1 << 18)),
});
