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

## Maintenance

Dependabot checks GitHub Actions dependencies weekly. Model sources and converter revisions are pinned in `models.json` and are updated deliberately with their checksums.

## Licenses

- **Model files**: each model's weights keep their own license, recorded in `models.json` and included in its release. granite-embedding-97m-multilingual-r2 is Copyright IBM Corp., under the Apache License 2.0. The converted files are a modification (format and 8-bit quantization), as `NOTICE.txt` states.
- **Scripts and documentation of this repository**: [MIT](LICENSE).
