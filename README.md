# Semantic Atlas models

Embedding models converted for [Semantic Atlas](https://github.com/SemanticAtlas), published as release assets. The plugin downloads them **only after the user agrees**, from a fixed release, and checks every file's SHA-256 before use. They can also be put in place by hand, with no network.

## Models

| Release | Model | License | Files |
|---|---|---|---|
| [`granite-r2-q8_0-v1`](https://github.com/SemanticAtlas/semantic-atlas-models/releases/tag/granite-r2-q8_0-v1) | [granite-embedding-97m-multilingual-r2](https://huggingface.co/ibm-granite/granite-embedding-97m-multilingual-r2) (IBM): 384 dimensions, 512 tokens, CLS pooling, no prefix | Apache-2.0 | `granite-r2-q8_0.gguf` (103.6 MB), `granite-r2-tokenizer.json` (25.3 MB), `granite-r2-config.json` |

Why this model: in a vault that mixes French and English, granite keeps notes on the same subject together whatever their language. See spike S2 in [semantic-atlas-core](https://github.com/SemanticAtlas/semantic-atlas-core/tree/main/spikes/s2-quality).

## How a release is made

Nothing is uploaded by hand. Pushing a tag equal to a `release` of [`models.json`](models.json) runs [the release workflow](.github/workflows/release.yml), which:

1. downloads the source files from Hugging Face at the pinned revision and checks their size and SHA-256;
2. converts the weights with `semantic-atlas-convert`, from [semantic-atlas-engine](https://github.com/SemanticAtlas/semantic-atlas-engine) at a pinned tag. The conversion is deterministic: Q8_0 quantization, with the source repository, revision and SHA-256 recorded in the file;
3. checks that every asset has the size and SHA-256 written in `models.json`;
4. attests the build provenance and publishes the assets, with the license text, a `NOTICE.txt` and `SHA256SUMS`.

To rebuild locally, run `node scripts/build.mjs granite-r2-q8_0`; the SHA-256 should be the same.

## Site for web applications

Release assets cannot be downloaded by a web page from another site: GitHub sends them without CORS headers. The same files are therefore served, **unchanged**, on this repository's GitHub Pages site, which allows cross-origin requests:

- `https://semanticatlas.github.io/semantic-atlas-models/index.json`: the published models;
- `https://semanticatlas.github.io/semantic-atlas-models/<release>/manifest.json`: for each file its name, size and SHA-256, and, for files over 50 MiB, the ordered list of parts (each under 100 MB, the limit of GitHub Pages) with their size and SHA-256; plus the license, the source and the converter;
- the files themselves, and the release's `LICENSE-*.txt`, `NOTICE.txt` and `SHA256SUMS`.

For `granite-r2-q8_0-v1`, the weights are `granite-r2-q8_0.gguf.part-000` (52,428,800 bytes) and `granite-r2-q8_0.gguf.part-001` (51,137,152 bytes). Concatenated in order they give `granite-r2-q8_0.gguf` (SHA-256 `719ab1b3…caf29`): a client must check the SHA-256 of the reassembled file, as pinned in its own code, before use.

[The site workflow](.github/workflows/pages.yml) builds it with `node scripts/build-site.mjs site` from the release assets (checked against `models.json`, parts checked to reassemble), on demand and whenever a release is published. No tracking, no cookies, no external resources.

## Maintenance

Dependabot checks GitHub Actions dependencies weekly. Model sources and converter revisions are pinned in `models.json` and are updated deliberately with their checksums.

## Licenses

- **Model files**: each model's weights keep their own license, recorded in `models.json` and included in its release. granite-embedding-97m-multilingual-r2 is Copyright IBM Corp., under the Apache License 2.0. The converted files are a modification (format and 8-bit quantization), as `NOTICE.txt` states.
- **Scripts and documentation of this repository**: [MIT](LICENSE).
