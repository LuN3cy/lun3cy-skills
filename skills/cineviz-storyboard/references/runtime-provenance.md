# Runtime provenance

This folder is a narrow public export of the CineViz Storyboard Skill, not a copy of the CineViz application or its data. The runtime is prebuilt so installation needs no package manager, browser download or model download. Node.js 20+ and a locally installed Chrome are still required.

The independently checked local source archive has SHA-256:

```
ec60f8b7663641d6006b7465bc63c60731f9579f72f811ef25d2a86336d31e37
```

An explicit allowlist selected its Google Sans Latin WOFF2, OFL, MP4Box and ONNX Runtime licenses, model metadata, and Playwright Core 1.62.1 distribution. Playwright's embedded agent-skill documentation is omitted to avoid exposing unrelated installable Skills. No weights, source films, frame images, project backups, local paths, private notes or application samples were selected.

The public entry was rebuilt with CineViz's own project parser and source reattachment checks. It adds `--project` and external `CINECUT_MODEL_DIR` handling. The public build removes the unused rule detector and unused framing/motion workers; it contains only `run.js`, the CineCut worker, and the required ONNX Runtime WASM loader/binary. Its application-specific runtime text contains no private sample identifiers.

Bundled runtime versions: MP4Box 2.3.0, ONNX Runtime Web 1.23.2, Playwright Core 1.62.1. The renderer/build source snapshots under `sources/` document the corresponding CineViz entry. They depend on CineViz's engine modules and are not presented as a standalone application source tree. The generated files are the runnable public interface.

For maintainers with the matching CineViz source checkout and its locked dependencies, reproduce the selection from a fresh output directory:

```sh
python3 tools/film-skills/export-public.py \
  --node /path/to/node \
  --archive /path/to/the-verified-cineviz-storyboard.zip \
  --output /path/to/new-public-skill
```

The exporter verifies the archive checksum, rebuilds the public entry, extracts only the allowlist, rejects model/video/archive files and symlinks, and creates `runtime-integrity.json`. The original local ZIP remains unchanged. Documentation and `scripts/verify-runtime.mjs` are maintained alongside that export.

Run `node scripts/verify-runtime.mjs` to verify all selected files against the recorded SHA-256 inventory. This verifies package integrity and weight exclusion; it does not claim a model accuracy benchmark or a completed film analysis.

## Full-resolution storyboard export

The original archive digest identifies the base distribution. For the gallery update, the matching checkout reproduced the original run.js byte-for-byte before replacing tools/film-skills/storyboard.ts with the source snapshot in sources/. Run node tools/film-skills/build.mjs storyboard OUTPUT --public there and use the generated run.js. The worker, model manifest, sheet fonts and runtime dependencies remain unchanged. The Node runner uses the vendored Playwright bundle's yazl to stream PNGs to ZIP. The HTML template and gallery writer live in scripts/. Refresh their inventory entries and run the integrity check before packaging.

The offline viewer uses the CineViz wordmark and CVBoard, a renamed subset of Douyin Sans Bold for fixed headings (see licenses/DouyinSans-OFL.txt). Shot colors come from the matching film project.
