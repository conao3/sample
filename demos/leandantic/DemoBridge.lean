import Leandantic
open Leandantic
open scoped Leandantic.Syntax

model User where
  name : String (minLength := 1)
  age : Nat (ge := 18) (le := 120)
  admin : Bool := false

model StrictUser (strict := true) where
  name : String (minLength := 1)
  age : Nat (ge := 18) (le := 120)
  admin : Bool := false

example (u : User) : 18 ≤ u.age.val ∧ u.age.val ≤ 120 := u.age.property
example (u : StrictUser) : 18 ≤ u.age.val ∧ u.age.val ≤ 120 := u.age.property

open Lean

def validate (strict : Bool) (text : String) : Json :=
  let result := if strict then
      (StrictUser.validateJson text).map StrictUser.dumpJsonValue
    else
      (User.validateJson text).map User.dumpJsonValue
  match result with
  | .ok value => Json.mkObj [("value", value)]
  | .error e => Json.mkObj [("errors", e.toJson)]

@[export sample_run]
def runDemo (text : String) : String :=
  (validate (text.startsWith "1") (text.drop 1).toString).compress
