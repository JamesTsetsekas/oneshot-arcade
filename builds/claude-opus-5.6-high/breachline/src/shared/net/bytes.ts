/** Growable little-endian writer and bounds-checked reader. */
export class Writer {
  private buf = new ArrayBuffer(2048); private v = new DataView(this.buf); n = 0;
  reset() { this.n = 0; return this; }
  private need(k: number) { if (this.n + k > this.buf.byteLength) { const b = new ArrayBuffer(this.buf.byteLength * 2 + k); new Uint8Array(b).set(new Uint8Array(this.buf)); this.buf = b; this.v = new DataView(b); } }
  u8(x: number) { this.need(1); this.v.setUint8(this.n, x); this.n += 1; } i8(x: number) { this.need(1); this.v.setInt8(this.n, x); this.n += 1; }
  u16(x: number) { this.need(2); this.v.setUint16(this.n, x, true); this.n += 2; } i16(x: number) { this.need(2); this.v.setInt16(this.n, Math.max(-32768, Math.min(32767, Math.round(x))), true); this.n += 2; }
  u32(x: number) { this.need(4); this.v.setUint32(this.n, x >>> 0, true); this.n += 4; } f32(x: number) { this.need(4); this.v.setFloat32(this.n, x, true); this.n += 4; }
  pos(x: number) { this.i16(x * 200); } ang(a: number) { this.u16(qAngle(a)); }
  done(): ArrayBuffer { return this.buf.slice(0, this.n); }
}
export class Reader {
  private v: DataView; n = 0;
  constructor(b: ArrayBuffer) { this.v = new DataView(b); }
  get left() { return this.v.byteLength - this.n; }
  u8() { return this.v.getUint8(this.n++); } i8() { return this.v.getInt8(this.n++); }
  u16() { const x = this.v.getUint16(this.n, true); this.n += 2; return x; } i16() { const x = this.v.getInt16(this.n, true); this.n += 2; return x; }
  u32() { const x = this.v.getUint32(this.n, true); this.n += 4; return x; } f32() { const x = this.v.getFloat32(this.n, true); this.n += 4; return x; }
  pos() { return this.i16() / 200; } ang() { return uAngle(this.u16()); }
}
const T = Math.PI * 2;
export const qAngle = (a: number) => Math.round((((a % T) + T) % T) / T * 65536) & 0xffff;
export const uAngle = (q: number) => { const a = (q / 65536) * T; return a > Math.PI ? a - T : a; };
