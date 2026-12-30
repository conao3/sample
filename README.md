<p align="center"><img src="docs/assets/banner.png" alt="sample: Interactive browser playgrounds for proved Lean 4 libraries" width="880"></p>
<p align="center"><strong>Interactive browser playgrounds for proved Lean 4 libraries</strong></p>
<p align="center"><a href="https://github.com/conao3/sample/actions/workflows/ci.yml"><img src="https://github.com/conao3/sample/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI"></a> <a href="LICENSE"><img src="https://img.shields.io/github/license/conao3/sample" alt="License: Apache-2.0"></a> <a href="https://github.com/conao3/sample/stargazers"><img src="https://img.shields.io/github/stars/conao3/sample?style=flat" alt="GitHub stars"></a></p>
<p align="center"><a href="#quick-start">Quick start</a> | <a href="#before-and-after">Before and after</a> | <a href="#live-examples">Live examples</a> | <a href="#architecture">Architecture</a> | <a href="#add-an-example">Add an example</a> | <a href="#license">License</a> | <a href="https://sample.conao3.com/">Live site</a></p>
<h1>sample</h1>

Trying a Lean 4 library usually means installing a toolchain and building the project before you can test 1 input. `sample` hosts 5 playgrounds at [sample.conao3.com](https://sample.conao3.com/) that run proved Lean 4 code in your browser, compiled to TypeScript or WebAssembly.

## Quick start

Open https://sample.conao3.com/ and edit any input. You need no install or account.

To serve the whole site locally with [Nix](https://nixos.org/) (flakes enabled), run 1 command and open http://127.0.0.1:4173:

```sh
nix run github:conao3/sample
```

With Node.js 24 and npm, build from a checkout and serve `dist/`:

```sh
node scripts/build.mjs
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

![Interactive Lean 4 playground at sample.conao3.com](docs/assets/screenshot.png)

## Before and after

| | Local Lean setup | `sample` |
| --- | --- | --- |
| Install | `elan` and a Lean toolchain of about 3 GB | A web browser |
| Build | Clone and compile each library | Open a page |
| Test an input | Write a Lean file and run it | Edit a form and read the result |
| Execution | Native Lean on your machine | TypeScript from [leanfran](https://github.com/conao3/lean-leanfran) or WebAssembly in your browser, with no backend server |

## Live examples

| Playground | What you can try | Source | Target |
| --- | --- | --- | --- |
| [leanact](https://sample.conao3.com/leanact/) | Add, search, and filter tasks, and see how the app handles repeated submits and late replies | [conao3/lean-leanact](https://github.com/conao3/lean-leanact) | TypeScript |
| [leancent](https://sample.conao3.com/leancent/) | Split USD or JPY evenly or by weight and account for the last cent | [conao3/lean-leancent](https://github.com/conao3/lean-leancent) | TypeScript |
| [leandantic](https://sample.conao3.com/leandantic/) | Validate a JSON record in strict or flexible mode and see which fields fail | [conao3/lean-leandantic](https://github.com/conao3/lean-leandantic) | WebAssembly |
| [leanpact](https://sample.conao3.com/leanpact/) | Compare 2 JSON schemas and get a concrete input that the new one rejects | [conao3/lean-leanpact](https://github.com/conao3/lean-leanpact) | WebAssembly |
| [leanquill](https://sample.conao3.com/leanquill/) | Compile typed queries and schema migrations to SQLite or PostgreSQL SQL | [conao3/lean-leanquill](https://github.com/conao3/lean-leanquill) | TypeScript |

## Architecture

- **Static delivery**: Cloudflare serves prerendered HTML and assets. Your inputs stay in the browser.
- **Isolated builds**: each directory under `demos/` owns its dependencies and lockfile, and Nix builds each page in its own sandbox. [shared/](shared) supplies the common page files.
- **TypeScript pages**: `leanact`, `leancent`, and `leanquill` call modules that `leanfran` generates from Lean.
- **WebAssembly pages**: `leandantic` and `leanpact` run in a Web Worker. The page rejects requests over 65,536 UTF-16 code units and stops the worker after 15 seconds.

The proofs cover the Lean source. For the WebAssembly pages, [wasm/build.sh](wasm/build.sh) also compares each engine with native Lean on the same inputs; those comparisons are tests, and the compiler and runtime remain unproved.

## Add an example

1. Create a lowercase directory at `demos/<slug>/` and copy the package files and `about.json` from an existing example. In `about.json`, set `name` to match the directory (ignoring case), then set `title`, `description`, `version`, `repo`, and `runtime` (`Lean → TypeScript` or `Lean → C → WebAssembly`).
2. Export a React component as the default from `Demo.tsx`. Start it with `PageHead` from `Page.tsx`, show the Lean statement it relies on, import its stylesheet, and add tests in `*.test.mjs`.
3. From `demos/<slug>/`, update `package-lock.json` and `deps.hash`:

   ```sh
   npm install --package-lock-only
   nix develop --command prefetch-npm-deps package-lock.json > deps.hash
   ```

4. From the repository root, install the metadata tools with the `npm install` command at the top of [scripts/metadata.mjs](scripts/metadata.mjs). Then regenerate the sitemap, headers, and social images, and check them:

   ```sh
   node scripts/metadata.mjs
   node scripts/metadata.mjs --check
   ```

5. Stage the new files so Nix can see them, then build the site and run its tests with `nix build`.

## License

Licensed under the [Apache License 2.0](LICENSE).
