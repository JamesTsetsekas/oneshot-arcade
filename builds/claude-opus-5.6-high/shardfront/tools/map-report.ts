import { mapReport } from '../src/world/mapReport';
import { buildGlassRavine } from '../src/world/glassRavine';

const map = buildGlassRavine();
const r = mapReport(map);
console.log(r.ascii);
console.table(r.metrics);
console.log(r.problems.length ? r.problems : 'Map valid: every metric within 3%.');
process.exit(r.problems.length ? 1 : 0);
