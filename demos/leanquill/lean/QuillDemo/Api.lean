import Leanquill

/-!
Browser demo entry points compiled to TypeScript via leanfran.
Every SQL compilation, lexical round-trip, syntactic parse-back, and
parameter-erasure check runs the proved `Leanquill` implementation directly.
-/

namespace QuillDemo.Api

open Leanquill
open scoped Leanquill.Syntax

private abbrev itemsSchema : Schema :=
  [ .int "id" .primaryKey
  , .text "sku" .unique
  , .text "name"
  , .int "quantity"
  ]

private abbrev notesSchema : Schema :=
  [ .int "id" .primaryKey
  , .int "item_id"
  , .nullText "body"
  ]

private def items : Table "items" itemsSchema := {}
private def notes : Table "notes" notesSchema := {}

structure OutputCol where
  name : String
  sqlType : String
  leanType : String
  nullable : Bool

structure BoundParam where
  slot : Nat
  sqlType : String
  value : String
  isNull : Bool

structure CompileReport where
  ok : Bool
  error : String
  sql : String
  params : List BoundParam
  columns : List OutputCol
  pieceCount : Nat
  slotsContiguous : Bool
  lexRoundTripOk : Bool
  parseRoundTripOk : Bool
  erasedSqlMatches : Bool
  noNulBytes : Bool

structure IdentCheckReport where
  valid : Bool
  quoted : String
  roundTripOk : Bool
  decoded : String

private def primLabel : SqlPrim → String
  | .int => "INTEGER"
  | .text => "TEXT"
  | .bool => "INTEGER (Bool)"

private def leanTypeLabel (t : SqlType) : String :=
  let base := match t.prim with
    | .int => "Int64"
    | .text => "String"
    | .bool => "Bool"
  if t.nullable then "Option " ++ base else base

private def schemaCols (s : Schema) : List OutputCol :=
  s.map fun c =>
    { name := c.name
      sqlType := primLabel c.sqlType.prim
      leanType := leanTypeLabel c.sqlType
      nullable := c.sqlType.nullable }

private def paramValueText : SqlValue → String × Bool
  | .int n => (toString n, false)
  | .text s => (s, false)
  | .bool b => (if b then "true (1)" else "false (0)", false)
  | .null => ("NULL", true)

private def formatBoundParams (ps : List TypedParam) : List BoundParam :=
  let rec go (idx : Nat) : List TypedParam → List BoundParam
    | [] => []
    | p :: rest =>
      let (txt, isNull) := paramValueText p.value
      { slot := idx
        sqlType := primLabel p.sqlType.prim
        value := txt
        isNull := isNull } :: go (idx + 1) rest
  go 1 ps

private def compileErrorText : CompileError → String
  | .invalidStatement => "Invalid SQL statement structure or identifier"
  | .tooManyParams cnt lim => "Too many parameters: " ++ toString cnt ++ " exceeds limit " ++ toString lim

private def buildReport (raw : RawStmt) (outSchema : Schema) : CompileReport :=
  match compileRaw raw with
  | .error e =>
    { ok := false
      error := compileErrorText e
      sql := ""
      params := []
      columns := schemaCols outSchema
      pieceCount := 0
      slotsContiguous := false
      lexRoundTripOk := false
      parseRoundTripOk := false
      erasedSqlMatches := false
      noNulBytes := true }
  | .ok compiled =>
    let toks := emitStmt raw
    let assigned := assignSlots toks
    let pieces := assigned.1
    let slotsOk := decide (pieceSlots pieces = List.range' 1 assigned.2.length)
    let lexOk := decide (lexPieces compiled.sql = some pieces)
    let parseOk := decide (parseStmt toks = some raw.sqliteDdlNorm)
    let erasedOk :=
      match compileRaw (eraseRawStmt raw) with
      | .ok c2 => decide (c2.sql = compiled.sql)
      | .error _ => false
    let noNul := !(compiled.sql.toList.contains (Char.ofNat 0))
    { ok := true
      error := ""
      sql := compiled.sql
      params := formatBoundParams compiled.params
      columns := schemaCols outSchema
      pieceCount := pieces.length
      slotsContiguous := slotsOk
      lexRoundTripOk := lexOk
      parseRoundTripOk := parseOk
      erasedSqlMatches := erasedOk
      noNulBytes := noNul }

def compileSelect
    (nameFilter : String)
    (minQty : Int64)
    (useLeftJoin : Bool)
    (onlyMissingNotes : Bool)
    (sortDesc : Bool)
    (limitVal : Nat)
    (useOffset : Bool)
    (offsetVal : Nat) : CompileReport :=
  let dir : SortDir := if sortDesc then .desc else .asc
  if useLeftJoin then
    let b0 :=
      fromTable items
        |>.leftJoin notes (fun r => r.col "items" "id" ==. r.col "notes" "item_id")
        |>.where' (fun r => r.col "items" "name" ==. nameFilter &&. r.col "items" "quantity" >=. minQty)
    let b1 :=
      if onlyMissingNotes then
        b0.where' (fun r => Expr.isNull (r.col "notes" "body"))
      else b0
    let b2 := b1.orderBy (fun r => r.col "items" "id") dir
    let b3 := if useOffset then b2.limitOffset limitVal offsetVal else b2.limit limitVal
    let q := b3.select (fun r =>
      .cons "id" (r.col "items" "id")
        (.cons "name" (r.col "items" "name")
          (.cons "note_id" (r.col "notes" "id")
            (.single "body" (r.col "notes" "body")))))
    let outSchema : Schema :=
      [ .int "id", .text "name", .nullInt "note_id", .nullText "body" ]
    buildReport q.toRaw outSchema
  else
    let b0 :=
      fromTable items
        |>.innerJoin notes (fun r => r.col "items" "id" ==. r.col "notes" "item_id")
        |>.where' (fun r => r.col "items" "name" ==. nameFilter &&. r.col "items" "quantity" >=. minQty)
    let b1 :=
      if onlyMissingNotes then
        b0.where' (fun r => Expr.isNull (r.col "notes" "body"))
      else b0
    let b2 := b1.orderBy (fun r => r.col "items" "id") dir
    let b3 := if useOffset then b2.limitOffset limitVal offsetVal else b2.limit limitVal
    let q := b3.select (fun r =>
      .cons "id" (r.col "items" "id")
        (.cons "name" (r.col "items" "name")
          (.cons "note_id" (r.col "notes" "id")
            (.single "body" (r.col "notes" "body")))))
    let outSchema : Schema :=
      [ .int "id", .text "name", .int "note_id", .nullText "body" ]
    buildReport q.toRaw outSchema

def compileInList (skus : List String) : CompileReport :=
  let q :=
    fromTable items
      |>.where' (fun r => Expr.inListOf (r.col "items" "sku") skus)
      |>.orderBy (fun r => r.col "items" "id") .asc
      |>.selectAll
  buildReport q.toRaw (Schema.stripConstraints itemsSchema)

def compileUpsert (sku name : String) (quantity updateQty : Int64) : CompileReport :=
  let q :=
    insertInto items
      |>.col "sku" sku
      |>.col "name" name
      |>.col "quantity" quantity
      |>.onConflictDoUpdate ["sku"] (fun u => u.set "quantity" updateQty)
      |>.returningAll
  buildReport q.toRaw (Schema.stripConstraints itemsSchema)

def compileUpdate (sku : String) (newQty : Int64) : CompileReport :=
  let q :=
    updateTable items
      |>.set "quantity" newQty
      |>.where' (fun r => r.col "items" "sku" ==. sku)
      |>.returningAll
  buildReport q.toRaw (Schema.stripConstraints itemsSchema)

def compileDelete (sku : String) : CompileReport :=
  let q :=
    deleteFrom items
      |>.where' (fun r => r.col "items" "sku" ==. sku)
      |>.returningAll
  buildReport q.toRaw (Schema.stripConstraints itemsSchema)

def compileCreateTable (useNotes : Bool) (ifNotExists : Bool) : CompileReport :=
  if useNotes then
    buildReport (createTable notes (ifNotExists := ifNotExists)).toRaw []
  else
    buildReport (createTable items (ifNotExists := ifNotExists)).toRaw []

def checkIdentifier (ident : String) : IdentCheckReport :=
  let valid := validIdent ident
  let quoted := quoteIdent ident
  match unquoteIdent quoted.toList with
  | some (decoded, []) =>
    { valid := valid
      quoted := quoted
      roundTripOk := decide (decoded = ident)
      decoded := decoded }
  | _ =>
    { valid := valid
      quoted := quoted
      roundTripOk := false
      decoded := "" }

end QuillDemo.Api
