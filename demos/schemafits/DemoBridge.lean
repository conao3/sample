import SchemaFits.Diff

open Lean

/-- Keep the schema documents and witness as strings across the JavaScript
    boundary. Large integers and exact decimals must not pass through Number. -/
@[export sample_run]
def runDemo (text : String) : String :=
  match Json.parse text >>= fromJson? (α := List String) with
  | .ok [oldText, newText] =>
      let report := SchemaFits.Cli.runDiffWith [] oldText newText
      let json := report.toJson
      match report.forward.counterexample with
      | some v => (json.setObjVal! "counterexampleText" (.str v.compress)).compress
      | none => json.compress
  | _ => (Json.mkObj [("result", .str "error"),
          ("message", .str "Expected two JSON schema strings.")]).compress
