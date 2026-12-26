import Leanquill

/-!
Browser demo entry points compiled to TypeScript via leanfran.
Every SQL compilation, lexical round-trip, syntactic parse-back, and
parameter-erasure check runs the proved `Leanquill` implementation directly
for both the SQLite and PostgreSQL dialects. Schema migrations run the proved
planner, hazard classifier, emitter, and parse-back parser live.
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
  , .int "item_id" .none (some { table := "items", column := "id", onDelete := some .cascade })
  , .nullText "body"
  ]

private abbrev itemsSchemaV2 : Schema :=
  itemsSchema ++ [.nullText "origin"]

private abbrev itemsSchemaV3 : Schema :=
  [ .int "id" .primaryKey
  , .text "name" .unique
  , .text "sku" .unique
  , .int "quantity"
  , .nullText "origin"
  ]

private abbrev itemsSchemaRebuild : Schema :=
  [ .int "id" .primaryKey
  , .text "name"
  , .text "sku" .unique
  , .text "origin"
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

structure MigrationStep where
  opKind : String
  statements : List String
  hazards : List String
  destructive : Bool

structure MigrationReport where
  ok : Bool
  error : String
  scenario : Nat
  label : String
  steps : List MigrationStep
  statements : List String
  isDestructive : Bool
  hazards : List String
  parseRoundTripOk : Bool
  lexRoundTripOk : Bool
  slotsContiguous : Bool
  noNulBytes : Bool

private def dialectOf (usePostgres : Bool) : Dialect :=
  if usePostgres then .postgres else .sqlite

private def primLabel (d : Dialect) : SqlPrim → String
  | .int => match d with
    | .sqlite => "INTEGER"
    | .postgres => "BIGINT"
  | .text => "TEXT"
  | .bool => "INTEGER (Bool)"

private def leanTypeLabel (t : SqlType) : String :=
  let base := match t.prim with
    | .int => "Int64"
    | .text => "String"
    | .bool => "Bool"
  if t.nullable then "Option " ++ base else base

private def schemaCols (d : Dialect) (s : Schema) : List OutputCol :=
  s.map fun c =>
    { name := c.name
      sqlType := primLabel d c.sqlType.prim
      leanType := leanTypeLabel c.sqlType
      nullable := c.sqlType.nullable }

private def paramValueText : SqlValue → String × Bool
  | .int n => (toString n, false)
  | .text s => (s, false)
  | .bool b => (if b then "true (1)" else "false (0)", false)
  | .null => ("NULL", true)

private def formatBoundParams (d : Dialect) (ps : List TypedParam) : List BoundParam :=
  let rec go (idx : Nat) : List TypedParam → List BoundParam
    | [] => []
    | p :: rest =>
      let (txt, isNull) := paramValueText p.value
      { slot := idx
        sqlType := primLabel d p.sqlType.prim
        value := txt
        isNull := isNull } :: go (idx + 1) rest
  go 1 ps

private def compileErrorText : CompileError → String
  | .invalidStatement => "Invalid SQL statement structure or identifier"
  | .tooManyParams cnt lim => "Too many parameters: " ++ toString cnt ++ " exceeds limit " ++ toString lim

private def buildReport (usePostgres : Bool) (raw : RawStmt) (outSchema : Schema) : CompileReport :=
  let d := dialectOf usePostgres
  match compileRawFor d raw with
  | .error e =>
    { ok := false
      error := compileErrorText e
      sql := ""
      params := []
      columns := schemaCols d outSchema
      pieceCount := 0
      slotsContiguous := false
      lexRoundTripOk := false
      parseRoundTripOk := false
      erasedSqlMatches := false
      noNulBytes := true }
  | .ok compiled =>
    let toks := emitStmtFor d raw
    let assigned := assignSlots toks
    let pieces := assigned.1
    let slotsOk := decide (pieceSlots pieces = List.range' 1 assigned.2.length)
    let lexOk := decide (renderPiecesWith d pieces = compiled.sql) &&
      decide (lexPiecesWith d compiled.sql = some pieces)
    let parseOk := decide (parseStmtFor d toks = some (RawStmt.ddlNormFor d raw))
    let erasedOk :=
      match compileRawFor d (eraseRawStmt raw) with
      | .ok c2 => decide (c2.sql = compiled.sql)
      | .error _ => false
    let noNul := !(compiled.sql.toList.contains (Char.ofNat 0))
    { ok := true
      error := ""
      sql := compiled.sql
      params := formatBoundParams d compiled.params
      columns := schemaCols d outSchema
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
    (offsetVal : Nat)
    (usePostgres : Bool) : CompileReport :=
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
    buildReport usePostgres q.toRaw outSchema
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
    buildReport usePostgres q.toRaw outSchema

def compileInList (skus : List String) (usePostgres : Bool) : CompileReport :=
  let q :=
    fromTable items
      |>.where' (fun r => Expr.inListOf (r.col "items" "sku") skus)
      |>.orderBy (fun r => r.col "items" "id") .asc
      |>.selectAll
  buildReport usePostgres q.toRaw (Schema.stripConstraints itemsSchema)

def compileUpsert
    (sku name : String) (quantity updateQty : Int64) (usePostgres : Bool) : CompileReport :=
  let q :=
    insertInto items
      |>.col "sku" sku
      |>.col "name" name
      |>.col "quantity" quantity
      |>.onConflictDoUpdate ["sku"] (fun u => u.set "quantity" updateQty)
      |>.returningAll
  buildReport usePostgres q.toRaw (Schema.stripConstraints itemsSchema)

def compileUpdate (sku : String) (newQty : Int64) (usePostgres : Bool) : CompileReport :=
  let q :=
    updateTable items
      |>.set "quantity" newQty
      |>.where' (fun r => r.col "items" "sku" ==. sku)
      |>.returningAll
  buildReport usePostgres q.toRaw (Schema.stripConstraints itemsSchema)

def compileDelete (sku : String) (usePostgres : Bool) : CompileReport :=
  let q :=
    deleteFrom items
      |>.where' (fun r => r.col "items" "sku" ==. sku)
      |>.returningAll
  buildReport usePostgres q.toRaw (Schema.stripConstraints itemsSchema)

def compileAggregate (minTotal : Int64) (usePostgres : Bool) : CompileReport :=
  let q :=
    fromTable items
      |>.groupBy (fun r => r.col "items" "name")
      |>.having (fun r => (AggExpr.sum (r.col "items" "quantity")).gev minTotal)
      |>.selectAgg (fun r =>
        .cons "name" (.expr (r.col "items" "name"))
          (.cons "n" .countAll
            (.single "total" (.sum (r.col "items" "quantity")))))
  let outSchema : Schema :=
    [ .text "name", .int "n", .nullInt "total" ]
  buildReport usePostgres q.toRaw outSchema

def compileCreateTable (useNotes : Bool) (ifNotExists : Bool) (usePostgres : Bool) : CompileReport :=
  if useNotes then
    buildReport usePostgres (createTable notes (ifNotExists := ifNotExists)).toRaw []
  else
    buildReport usePostgres (createTable items (ifNotExists := ifNotExists)).toRaw []

def compileCreateIndex (unique : Bool) (ifNotExists : Bool) (usePostgres : Bool) : CompileReport :=
  let q :=
    createIndex items "items_by_name_quantity" ["name", "quantity"]
      (unique := unique) (ifNotExists := ifNotExists)
  buildReport usePostgres q.toRaw []

private def migrationOpKind : MigrationOp → String
  | .createTable _ _ => "createTable"
  | .addColumn _ _ => "addColumn"
  | .dropColumn _ _ => "dropColumn"
  | .recreateTable _ _ => "recreateTable"
  | .rebuildTable _ _ _ _ _ => "rebuildTable"

private def hazardLabel : MigrationHazard → String
  | .destructiveDrop n => "destructiveDrop:" ++ n
  | .tableRebuild t => "tableRebuild:" ++ t
  | .tableCopy t => "tableCopy:" ++ t
  | .notNullAddWithoutDefault n => "notNullAddWithoutDefault:" ++ n

private def migrationScenario (scenario : Nat) : String × Schema × Schema :=
  match scenario with
  | 0 => ("Add nullable column (origin TEXT)", itemsSchema, itemsSchemaV2)
  | 1 =>
    ("Add UNIQUE constraint and reorder columns (lossless rebuild)", itemsSchemaV2, itemsSchemaV3)
  | 2 => ("Drop unconstrained column (origin)", itemsSchemaV2, itemsSchema)
  | _ =>
    ("Drop column and add incompatible NOT NULL column (full rebuild)",
      itemsSchema, itemsSchemaRebuild)

private def compileMigrationPlanFor (d : Dialect) :
    List MigrationOp → Except CompileError (List (List CompiledSql))
  | [] => .ok []
  | op :: rest =>
    match compileMigrationOpFor d op with
    | .error e => .error e
    | .ok cs =>
      match compileMigrationPlanFor d rest with
      | .error e => .error e
      | .ok restCs => .ok (cs :: restCs)

private def checkMigrationStmts (d : Dialect) :
    List (List SqlToken) → List CompiledSql → Bool × Bool × Bool
  | [], [] => (true, true, true)
  | toks :: ts, c :: cs =>
    let assigned := assignSlots toks
    let lexStep := decide (renderPiecesWith d assigned.1 = c.sql) &&
      decide (lexPiecesWith d c.sql = some assigned.1)
    let slotsStep := decide (pieceSlots assigned.1 = List.range' 1 assigned.2.length)
    let nulStep := !(c.sql.toList.contains (Char.ofNat 0))
    let (l, s, n) := checkMigrationStmts d ts cs
    (lexStep && l, slotsStep && s, nulStep && n)
  | _, _ => (false, false, false)

private def checkMigrationOps (d : Dialect) (ops : List MigrationOp)
    (compiled : List (List CompiledSql)) : Bool × Bool × Bool × Bool :=
  match ops, compiled with
  | [], [] => (true, true, true, true)
  | op :: rest, cs :: restCs =>
    let toksList := emitMigrationOpFor d op
    let parseStep :=
      decide (parseMigrationOpFor d toksList = some (MigrationOp.ddlNormFor d op))
    let (lexStep, slotsStep, nulStep) := checkMigrationStmts d toksList cs
    let lenStep := decide (toksList.length = cs.length)
    let (parseRest, lexRest, slotsRest, nulRest) := checkMigrationOps d rest restCs
    (parseStep && parseRest, lexStep && lenStep && lexRest,
      slotsStep && slotsRest, nulStep && nulRest)
  | _, _ => (false, false, false, false)

private def stepOf (op : MigrationOp) (cs : List CompiledSql) : MigrationStep :=
  { opKind := migrationOpKind op
    statements := cs.map fun c => c.sql
    hazards := (classifyMigrationOp op).map hazardLabel
    destructive := op.isDestructive }

private def migrationFailure (scenario : Nat) (label : String) (hazards : List String)
    (destructive parseOk : Bool) (e : CompileError) : MigrationReport :=
  { ok := false
    error := compileErrorText e
    scenario := scenario
    label := label
    steps := []
    statements := []
    isDestructive := destructive
    hazards := hazards
    parseRoundTripOk := parseOk
    lexRoundTripOk := false
    slotsContiguous := false
    noNulBytes := true }

def planMigrationDemo (scenario : Nat) (usePostgres : Bool) : MigrationReport :=
  let d := dialectOf usePostgres
  let (label, current, target) := migrationScenario scenario
  let ops := planTableMigration "items" (some current) (some target)
  let destructive := isDestructiveMigration ops
  let hazards := (ops.flatMap classifyMigrationOp).map hazardLabel
  let parseOk := ops.all fun op =>
    decide (parseMigrationOpFor d (emitMigrationOpFor d op) = some (MigrationOp.ddlNormFor d op))
  match compileMigrationPlanFor d ops with
  | .error e => migrationFailure scenario label hazards destructive parseOk e
  | .ok compiledLists =>
    let steps := (ops.zip compiledLists).map fun (op, cs) => stepOf op cs
    let statements := steps.flatMap fun s => s.statements
    let (parseCheck, lexOk, slotsOk, nulOk) := checkMigrationOps d ops compiledLists
    { ok := true
      error := ""
      scenario := scenario
      label := label
      steps := steps
      statements := statements
      isDestructive := destructive
      hazards := hazards
      parseRoundTripOk := parseOk && parseCheck
      lexRoundTripOk := lexOk
      slotsContiguous := slotsOk
      noNulBytes := nulOk }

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
