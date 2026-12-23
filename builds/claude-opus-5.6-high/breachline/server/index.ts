import { startServer } from './server';
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
const s = await startServer({ port: num(process.env.PORT, 5921), host: process.env.HOST ?? '127.0.0.1', maxRooms: num(process.env.MAX_ROOMS, 8) });
const stop = () => { void s.close().then(() => process.exit(0)); }; process.on('SIGINT', stop); process.on('SIGTERM', stop);
