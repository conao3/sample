import DemoBridge

open Lean

def main (args : List String) : IO Unit := do
  IO.println (toJson (args.map runDemo)).compress
