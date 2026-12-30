<p align="center"><img src="docs/assets/banner.png" alt="sample: Interactive browser playgrounds for proved Lean 4 libraries" width="880"></p>
<p align="center"><strong>Interactive browser playgrounds for proved Lean 4 libraries</strong></p>
<p align="center"><a href="https://github.com/conao3/sample/actions/workflows/ci.yml"><img src="https://github.com/conao3/sample/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI"></a> <a href="LICENSE"><img src="https://img.shields.io/github/license/conao3/sample" alt="License: Apache-2.0"></a> <a href="https://github.com/conao3/sample/stargazers"><img src="https://img.shields.io/github/stars/conao3/sample?style=flat" alt="GitHub stars"></a></p>
<p align="center"><a href="#quick-start">Quick start</a> | <a href="#live-examples">Live examples</a> | <a href="#architecture">Architecture</a> | <a href="#license">License</a> | <a href="https://sample.conao3.com/">Live site</a></p>
<h1>sample</h1>

Trying formally verified Lean 4 libraries usually means installing a full Lean toolchain and building each project from source. `sample` hosts five browser-only interactive playgrounds at [sample.conao3.com](https://sample.conao3.com/) where each page executes the proved Lean 4 code compiled to TypeScript (`leanfran`) or WebAssembly directly in your browser.

## Quick Start

Try the hosted pages directly at https://sample.conao3.com/, or build and serve the site locally with Nix flakes:

```bash
git clone https://github.com/conao3/sample.git
cd sample
nix build
nix run
```

## Live Examples

Each playground runs its corresponding Lean 4 library locally in the browser with your own inputs:

| Example | Live Playground | Source Repository | Target |
| --- | --- | --- | --- |
| `leanact` | [sample.conao3.com/leanact/](https://sample.conao3.com/leanact/) | [conao3/lean-leanact](https://github.com/conao3/lean-leanact) | TypeScript |
| `leancent` | [sample.conao3.com/leancent/](https://sample.conao3.com/leancent/) | [conao3/lean-leancent](https://github.com/conao3/lean-leancent) | TypeScript |
| `leandantic` | [sample.conao3.com/leandantic/](https://sample.conao3.com/leandantic/) | [conao3/lean-leandantic](https://github.com/conao3/lean-leandantic) | WebAssembly |
| `leanpact` | [sample.conao3.com/leanpact/](https://sample.conao3.com/leanpact/) | [conao3/lean-leanpact](https://github.com/conao3/lean-leanpact) | WebAssembly |
| `leanquill` | [sample.conao3.com/leanquill/](https://sample.conao3.com/leanquill/) | [conao3/lean-leanquill](https://github.com/conao3/lean-leanquill) | TypeScript |

## Architecture

- **Browser-only execution**: every example runs client-side with zero backend servers.
- **Verified Lean 4 cores**: pages invoke compiled outputs from the upstream Lean 4 repositories via TypeScript (`leanfran`) or WebAssembly.
- **Reproducible builds**: packaged and served with a Nix flake (`nix build` and `nix run`).

## License

Licensed under the [Apache License 2.0](LICENSE).
