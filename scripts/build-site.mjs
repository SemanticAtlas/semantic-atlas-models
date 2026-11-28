// Builds the static site that serves the released model files to browsers (GitHub Pages sends
// `Access-Control-Allow-Origin: *`; release assets do not). For each model of models.json, the
// files of its release are downloaded, checked against the pinned size and SHA-256, copied
// unchanged; files over PART_BYTES are split into byte-exact parts (every part under 100 MB, the
// GitHub Pages limit). A manifest gives each file's size and SHA-256 and the ordered parts with
// theirs; the parts are checked to reassemble into the pinned file.
//
// Usage: node scripts/build-site.mjs [out-dir]   (default: site)
// SITE_CACHE=<dir> reuses downloaded files between runs (development only).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'SemanticAtlas/semantic-atlas-models';
const PART_BYTES = 50 * 1024 * 1024;
const MAX_FILE = 100 * 1000 * 1000;
const out = process.argv[2] ?? 'site';
const cache = process.env.SITE_CACHE;
const models = JSON.parse(readFileSync(new URL('../models.json', import.meta.url), 'utf8'));

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function download(release, name) {
	const cached = cache ? join(cache, release, name) : null;
	if (cached && existsSync(cached)) return readFileSync(cached);
	const url = `https://github.com/${REPO}/releases/download/${release}/${name}`;
	const res = await fetch(url, { redirect: 'follow' });
	if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
	const bytes = Buffer.from(await res.arrayBuffer());
	if (cached) {
		mkdirSync(join(cache, release), { recursive: true });
		writeFileSync(cached, bytes);
	}
	return bytes;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const index = [];

for (const [key, m] of Object.entries(models)) {
	const dir = join(out, m.release);
	mkdirSync(dir, { recursive: true });
	const files = [];
	for (const [name, asset] of Object.entries(m.assets)) {
		const bytes = await download(m.release, name);
		if (bytes.length !== asset.size || sha256(bytes) !== asset.sha256) {
			throw new Error(`${m.release}/${name}: size or SHA-256 differs from models.json`);
		}
		const entry = { name, size: asset.size, sha256: asset.sha256 };
		if (bytes.length > PART_BYTES) {
			entry.parts = [];
			for (let start = 0, i = 0; start < bytes.length; start += PART_BYTES, i++) {
				const part = bytes.subarray(start, Math.min(bytes.length, start + PART_BYTES));
				const partName = `${name}.part-${String(i).padStart(3, '0')}`;
				if (part.length >= MAX_FILE) throw new Error(`${partName} is too large for GitHub Pages`);
				writeFileSync(join(dir, partName), part);
				entry.parts.push({ name: partName, size: part.length, sha256: sha256(part) });
			}
			// The parts, in order, must give back the pinned file.
			const whole = Buffer.concat(entry.parts.map((p) => readFileSync(join(dir, p.name))));
			if (sha256(whole) !== asset.sha256) throw new Error(`${name}: the parts do not reassemble into the pinned file`);
		} else {
			if (bytes.length >= MAX_FILE) throw new Error(`${name} is too large for GitHub Pages`);
			writeFileSync(join(dir, name), bytes);
		}
		files.push(entry);
	}
	// License and notice, unchanged from the release.
	const extras = [`LICENSE-${m.license}.txt`, 'NOTICE.txt', 'SHA256SUMS'];
	for (const name of extras) writeFileSync(join(dir, name), await download(m.release, name));
	const manifest = {
		format: 1,
		model: key,
		release: m.release,
		name: m.name,
		license: m.license,
		copyright: m.copyright,
		licenseFile: extras[0],
		notice: 'NOTICE.txt',
		source: { repo: `https://huggingface.co/${m.source.repo}`, revision: m.source.revision },
		converter: m.converter,
		releaseUrl: `https://github.com/${REPO}/releases/tag/${m.release}`,
		files,
	};
	writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, '\t')}\n`);
	index.push({ model: key, release: m.release, name: m.name, license: m.license, manifest: `${m.release}/manifest.json` });
	console.log(`${m.release}: ${files.map((f) => `${f.name}${f.parts ? ` (${f.parts.length} parts)` : ''}`).join(', ')}`);
}

writeFileSync(join(out, 'index.json'), `${JSON.stringify({ format: 1, models: index }, null, '\t')}\n`);
writeFileSync(join(out, '.nojekyll'), '');
const rows = index
	.map((e) => `<li><a href="${escapeHtml(e.manifest)}">${escapeHtml(e.release)}</a>: ${escapeHtml(e.name)} (${escapeHtml(e.license)})</li>`)
	.join('\n');
writeFileSync(
	join(out, 'index.html'),
	`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Semantic Atlas models</title>
</head>
<body>
<h1>Semantic Atlas models</h1>
<p>The model files of the <a href="https://github.com/${REPO}/releases">releases of ${REPO}</a>, unchanged, served with CORS so that web applications can download them, only when their user agrees. Large files are split into parts; each release's <code>manifest.json</code> gives the size and SHA-256 of every file and part. Check the SHA-256 of the reassembled file before use.</p>
<ul>
${rows}
</ul>
<p>No tracking, no cookies, no external resources. Model licenses: see each release's license and NOTICE files. Built by <code>scripts/build-site.mjs</code>.</p>
</body>
</html>
`,
);
console.log(`site written to ${out}`);
