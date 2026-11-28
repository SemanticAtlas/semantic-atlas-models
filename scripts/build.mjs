// Builds the release assets of one model of models.json, reproducibly:
// downloads the pinned source files (checking their SHA-256), converts them with the pinned
// semantic-atlas-convert, and checks that every asset has the expected size and SHA-256.
//
// Usage: node scripts/build.mjs <model key> [out dir]
// Env: SEMANTIC_ATLAS_HF_CACHE (source cache, default ~/.cache/semantic-atlas/hf),
//      CONVERTER (path to a semantic-atlas-convert binary; otherwise it is built with cargo).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const root = new URL('..', import.meta.url).pathname;
const key = process.argv[2];
const manifest = JSON.parse(readFileSync(join(root, 'models.json'), 'utf8'));
const model = manifest[key];
if (!model) {
	console.error(`unknown model "${key}"; known: ${Object.keys(manifest).join(', ')}`);
	process.exit(1);
}
const out = process.argv[3] ?? join(root, 'dist', model.release);
const cache = process.env.SEMANTIC_ATLAS_HF_CACHE ?? join(homedir(), '.cache/semantic-atlas/hf');

const sha256 = (path) =>
	new Promise((resolve, reject) => {
		const h = createHash('sha256');
		createReadStream(path).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
	});

const check = async (path, { size, sha256: expected }, what) => {
	const actual = { size: statSync(path).size, sha256: await sha256(path) };
	if (actual.size !== size || actual.sha256 !== expected) {
		throw new Error(`${what}: expected ${size} B ${expected}, got ${actual.size} B ${actual.sha256}`);
	}
};

const source = async (file) => {
	const { repo, revision } = model.source;
	const path = join(cache, repo.replaceAll('/', '__'), revision, file);
	if (!existsSync(path)) {
		mkdirSync(dirname(path), { recursive: true });
		const url = `https://huggingface.co/${repo}/resolve/${revision}/${file}`;
		console.log(`downloading ${url}`);
		const res = await fetch(url, { headers: { 'User-Agent': 'semantic-atlas-models-build' } });
		if (!res.ok || !res.body) throw new Error(`${url}: HTTP ${res.status}`);
		await pipeline(Readable.fromWeb(res.body), createWriteStream(`${path}.part`));
		renameSync(`${path}.part`, path);
	}
	await check(path, model.source.files[file], `source ${file}`);
	return path;
};

const converter = () => {
	if (process.env.CONVERTER) return process.env.CONVERTER;
	const { repo, tag, package: pkg } = model.converter;
	const tools = join(root, 'tools', `convert-${tag}`);
	const bin = join(tools, 'bin', pkg);
	if (!existsSync(bin)) {
		execFileSync('cargo', ['install', '--locked', '--git', repo, '--tag', tag, '--root', tools, pkg], { stdio: 'inherit' });
	}
	return bin;
};

mkdirSync(out, { recursive: true });
const files = Object.fromEntries(await Promise.all(Object.keys(model.source.files).map(async (f) => [f, await source(f)])));

for (const [name, asset] of Object.entries(model.assets)) {
	const target = join(out, name);
	if (asset.from === 'convert') {
		const src = model.source;
		execFileSync(
			converter(),
			[
				files['model.safetensors'],
				files['config.json'],
				target,
				'--repo', src.repo,
				'--revision', src.revision,
				'--pooling', model.pooling,
				'--expect-sha256', src.files['model.safetensors'].sha256,
			],
			{ stdio: 'inherit' },
		);
	} else {
		copyFileSync(files[asset.from], target);
	}
	await check(target, asset, `asset ${name}`);
}

copyFileSync(join(root, 'licenses', `${model.license}.txt`), join(out, `LICENSE-${model.license}.txt`));
writeFileSync(
	join(out, 'NOTICE.txt'),
	`${model.name}\n\nModel weights: ${model.copyright}, licensed under the ${model.license} license (see LICENSE-${model.license}.txt).\n` +
		`Source: https://huggingface.co/${model.source.repo} at revision ${model.source.revision}.\n` +
		`Modification: the weights were converted to GGUF with Q8_0 quantization by ${model.converter.package} ` +
		`(${model.converter.repo}, tag ${model.converter.tag}); tokenizer and configuration files are unchanged.\n`,
);
const sums = [];
for (const name of [...Object.keys(model.assets), `LICENSE-${model.license}.txt`, 'NOTICE.txt'].sort()) sums.push(`${await sha256(join(out, name))}  ${name}`);
writeFileSync(join(out, 'SHA256SUMS'), `${sums.join('\n')}\n`);
console.log(`${key}: assets in ${out}`);
console.log(readFileSync(join(out, 'SHA256SUMS'), 'utf8'));
