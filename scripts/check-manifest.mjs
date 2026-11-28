// Checks that every model of models.json has the fields the build and the clients rely on.
import { existsSync, readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../models.json', import.meta.url), 'utf8'));
const hex64 = /^[0-9a-f]{64}$/;
const errors = [];
const releases = new Set();
for (const [key, m] of Object.entries(manifest)) {
	const need = (cond, what) => {
		if (!cond) errors.push(`${key}: ${what}`);
	};
	need(/^[a-z0-9_-]+-v\d+$/.test(m.release ?? ''), 'release must look like <name>-v<n>');
	need(!releases.has(m.release), 'release must be unique');
	releases.add(m.release);
	need(existsSync(new URL(`../licenses/${m.license}.txt`, import.meta.url)), `licenses/${m.license}.txt missing`);
	need(m.copyright && m.name && m.pooling && m.dims > 0 && m.maxTokens > 0, 'name, copyright, pooling, dims and maxTokens are required');
	need(/^[0-9a-f]{40}$/.test(m.source?.revision ?? ''), 'source.revision must be a full commit hash');
	for (const [f, s] of Object.entries(m.source?.files ?? {})) need(s.size > 0 && hex64.test(s.sha256), `source file ${f} needs size and sha256`);
	need(m.converter?.repo && m.converter?.tag && m.converter?.package, 'converter repo, tag and package are required');
	for (const [n, a] of Object.entries(m.assets ?? {})) {
		need(a.size > 0 && hex64.test(a.sha256), `asset ${n} needs size and sha256`);
		need(a.from === 'convert' || a.from in (m.source?.files ?? {}), `asset ${n} comes from an unknown file`);
	}
}
if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}
console.log(`models.json: ${Object.keys(manifest).length} model(s) OK`);
