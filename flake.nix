{
  description = "Sample by conao3, isolated interactive examples for the web";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    flake-parts.url = "github:hercules-ci/flake-parts";
    treefmt-nix.url = "github:numtide/treefmt-nix";
  };

  outputs =
    inputs:
    inputs.flake-parts.lib.mkFlake { inherit inputs; } {
      imports = [ inputs.treefmt-nix.flakeModule ];
      systems = [
        "x86_64-linux"
        "aarch64-darwin"
      ];

      perSystem =
        {
          pkgs,
          lib,
          config,
          ...
        }:
        let
          demos = lib.attrNames (
            lib.filterAttrs (name: type: type == "directory" && !lib.hasPrefix "." name) (
              builtins.readDir ./demos
            )
          );
          # The catalog sees only public descriptions. Each demo is an independent
          # package whose build inputs never include another package's sources.
          catalog = pkgs.writeText "catalog.json" (
            builtins.toJSON (map (name: lib.importJSON (./demos + "/${name}/about.json")) demos)
          );
          webSource =
            src:
            lib.cleanSourceWith {
              inherit src;
              name = "web-source";
              filter =
                path: type:
                let
                  name = builtins.baseNameOf path;
                in
                !(
                  lib.hasPrefix "." name
                  || lib.hasPrefix "dist" name
                  || builtins.elem name [
                    "node_modules"
                    "build"
                    "lake-manifest.json"
                    "lean-toolchain"
                    "lakefile.toml"
                    "deps.hash"
                  ]
                  || (lib.hasSuffix ".lean" name && name != "DemoBridge.lean")
                  || lib.hasSuffix ".tsbuildinfo" name
                );
            };
          page =
            name:
            let
              dir = if name == "site" then ./site else ./demos + "/${name}";
              package = lib.importJSON (dir + "/package.json");
            in
            pkgs.buildNpmPackage {
              pname = package.name;
              inherit (package) version;
              nodejs = pkgs.nodejs_24;
              src = webSource dir;
              npmDepsHash = lib.trim (builtins.readFile (dir + "/deps.hash"));
              npmFlags = [ "--ignore-scripts" ];
              postPatch = ''
                cp -r ${webSource ./shared}/. .
                ${lib.optionalString (name == "site") "cp ${catalog} catalog.json"}
              '';
              preBuild = ''
                node --test
              '';
              installPhase = ''
                runHook preInstall
                cp -r dist "$out"
                runHook postInstall
              '';
            };
          pages = lib.genAttrs ([ "site" ] ++ demos) page;
          bundle = pkgs.runCommand "sample" { } ''
            mkdir "$out"
            cp -r ${./static}/. "$out/"
            cp -r ${pages.site}/. "$out/"
            ${lib.concatMapStringsSep "\n" (name: ''cp -r ${pages.${name}} "$out/${name}"'') demos}
          '';
        in
        {
          packages = pages // {
            default = bundle;
          };
          apps.default = {
            type = "app";
            program = toString (
              pkgs.writeShellScript "serve-sample" ''
                exec ${pkgs.python3}/bin/python3 -m http.server "''${PORT:-4173}" --bind 127.0.0.1 --directory ${bundle}
              ''
            );
            meta.description = "Serve the complete Sample site locally";
          };
          treefmt = {
            projectRootFile = "flake.nix";
            programs.nixfmt.enable = true;
          };
          devShells.wasm = pkgs.mkShell {
            packages = with pkgs; [
              lean4
              nodejs_24
              emscripten
              python3
              curl
            ];
            UV_INCLUDE = "${pkgs.libuv.dev}/include";
          };
          devShells.default = pkgs.mkShell {
            packages = [
              pkgs.nodejs_24
              pkgs.prefetch-npm-deps
              pkgs.python3
              config.treefmt.build.wrapper
            ];
          };
        };
    };
}
