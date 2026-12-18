import DemoBridge

open Lean

/-- Run with `lake build && lake env lean --run TestBridge.lean`. -/
private def expect (oldText newText verdict : String)
    (witness : Option String := none) : IO Unit := do
  let raw := runDemo (toJson [oldText, newText]).compress
  let json ← IO.ofExcept (Json.parse raw)
  let fwd ← IO.ofExcept (json.getObjVal? "forward")
  let actual ← IO.ofExcept (fwd.getObjValAs? String "result")
  let shown := (json.getObjValAs? String "counterexampleText").toOption
  unless actual == verdict && shown == witness do
    throw (IO.userError s!"Unexpected comparison of {oldText} → {newText}: {raw}")

def main : IO Unit := do
  expect "true" "false" "incompatible" (some "null")
  expect "false" "true" "compatible"
  expect "{}" "foo" "error"
  expect "{\"const\":9007199254740993}" "false" "incompatible" (some "9007199254740993")
  let order (max : Nat) := (Json.mkObj [
    ("type", .str "object"),
    ("properties", Json.mkObj [("quantity", Json.mkObj [
      ("type", .str "integer"), ("minimum", toJson 1), ("maximum", toJson max)])]),
    ("required", toJson ["quantity"])]).compress
  expect (order 10) (order 5) "incompatible" (some "{\"quantity\":6}")
  expect (order 5) (order 10) "compatible"
  IO.println "6 SchemaFits bridge checks passed."
