/** Taxi tuning sheet. Units: m, s, kg unless named. Versioned with the rules. */
export type TaxiId = "gull" | "breaker" | "tempest";
export interface TaxiSpec {
  id: TaxiId; name: string; blurb: string; mass: number; topKmh: number; accel: number; brake: number;
  /** Tightest radius at walking pace, and lateral grip in m/s^2. */
  radius: number; grip: number; steerRate: number;
  /** Drift: yaw authority, how fast the travel direction follows the nose, speed bleed. */
  driftYaw: number; driftBite: number; driftDrag: number;
  boost: number; half: [number, number, number]; wheelbase: number; track: number; wheelR: number; shove: number;
  bars: { speed: number; accel: number; grip: number; drift: number; weight: number };
}
export const TAXIS: Record<TaxiId, TaxiSpec> = {
  gull: {
    id: "gull", name: "Gull Compact", blurb: "Flicks sideways on a whisper. Loses a shoving match.", mass: 960, topKmh: 152, accel: 7.9, brake: 21,
    radius: 5.4, grip: 20, steerRate: 10, driftYaw: 1.85, driftBite: 2.75, driftDrag: 2.0, boost: 13.5,
    half: [0.86, 0.42, 1.78], wheelbase: 2.35, track: 1.5, wheelR: 0.34, shove: 0.75, bars: { speed: 0.55, accel: 0.9, grip: 0.8, drift: 1, weight: 0.35 },
  },
  breaker: {
    id: "breaker", name: "Breaker Sedan", blurb: "The honest all-rounder. Does everything you ask.", mass: 1250, topKmh: 166, accel: 7.4, brake: 20,
    radius: 6.1, grip: 18.5, steerRate: 8.5, driftYaw: 1.62, driftBite: 2.5, driftDrag: 2.4, boost: 13,
    half: [0.95, 0.43, 2.1], wheelbase: 2.75, track: 1.62, wheelR: 0.36, shove: 1, bars: { speed: 0.78, accel: 0.78, grip: 0.72, drift: 0.72, weight: 0.6 },
  },
  tempest: {
    id: "tempest", name: "Tempest Wagon", blurb: "Slow to wake, hard to stop, impossible to bully.", mass: 1850, topKmh: 178, accel: 6.7, brake: 18.5,
    radius: 7, grip: 17.8, steerRate: 7, driftYaw: 1.42, driftBite: 2.25, driftDrag: 2.7, boost: 12.5,
    half: [1.0, 0.5, 2.35], wheelbase: 3.0, track: 1.7, wheelR: 0.4, shove: 1.6, bars: { speed: 1, accel: 0.6, grip: 0.62, drift: 0.45, weight: 1 },
  },
};
export const TAXI_IDS: TaxiId[] = ["gull", "breaker", "tempest"];
