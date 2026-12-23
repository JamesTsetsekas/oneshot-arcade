declare module "*?worker&inline" { const W: { new (): Worker }; export default W; }
declare module "*.css";
declare module "*.woff2" { const u: string; export default u; }
