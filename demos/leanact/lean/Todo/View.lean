import Todo.Model

/-!
The task manager as Hiccup, and what its wire tree guarantees about the state behind it.
-/

namespace Todo

open Leanact Leanact.Patterns

abbrev Node := VNode Msg

/-! ## Selection -/

def activeCount (items : List TodoItem) : Nat :=
  (items.filter fun item => !item.completed).length

def completedCount (items : List TodoItem) : Nat :=
  (items.filter fun item => item.completed).length

def matchesFilter (filter : Filter) (item : TodoItem) : Bool :=
  match filter with
  | .all => true
  | .active => !item.completed
  | .completed => item.completed

def matchesSearch (ids : Option (List Nat)) (item : TodoItem) : Bool :=
  match ids with
  | none => true
  | some ids => ids.contains item.id

def visibleItems (m : Model) : List TodoItem :=
  m.domain.items.filter fun item =>
    matchesFilter m.display.filter item && matchesSearch m.domain.matchingIds item

/-! ## Labels -/

def progressLabel (items : List TodoItem) : String :=
  if items.isEmpty then "No tasks"
  else if activeCount items == 0 then "All done"
  else natToString (completedCount items) ++ " of " ++ natToString items.length ++ " done"

def emptyLabel (m : Model) : String :=
  if m.domain.matchingIds.isSome then "No tasks match your search"
  else match m.display.filter with
    | .all => "Add a task to get started"
    | .active => "Nothing left to do"
    | .completed => "Completed tasks will show up here"

def boolText (value : Bool) : String :=
  if value then "true" else "false"

/-! ## Components -/

def addForm (draft : RevisionedDraft) : Node :=
  hiccup! [form { className := "field", onSubmit := .domain .submitDraft }
    [label { htmlFor := "todo-draft" } "New task"]
    [div { className := "todo-add" }
      [input {
        id := "todo-draft",
        type := "text",
        className := "input",
        placeholder := "Water the plants",
        "autoComplete" := "off",
        value := draft.text,
        onInput := fun text => .domain (.editDraft text) }]
      [button {
        type := "submit",
        className := "btn todo-submit",
        disabled := draft.pending.isSome }
        [foreign "Icon" { name := if draft.pending.isSome then "loader" else "plus" }]
        (Html.text (if draft.pending.isSome then "Adding" else "Add"))]]]

def addErrorMessage (addError : Bool) : Option Node :=
  if addError then
    some (hiccup! [p { role := "alert", className := "todo-error" }
      "The task could not be added. Try again."])
  else none

def searchStatus (search : SearchState) : Option Node :=
  if (trim search.query).isEmpty then none
  else some (hiccup! [foreign "Status" {
    "label" := search.result.getD "Searching",
    "tone" := if search.result.isSome then "plain" else "busy" }])

def searchClearButton (search : SearchState) : Option Node :=
  if search.query.isEmpty then none
  else some (hiccup! [button {
    type := "button",
    className := "todo-icon",
    "aria-label" := "Clear search",
    onClick := .domain (.setSearch "") }
    [foreign "Icon" { name := "x" }]])

def searchBox (search : SearchState) : Node :=
  hiccup! [div { className := "field" }
    [div { className := "todo-search-head" }
      [label { htmlFor := "todo-search" } "Search"]
      [span { role := "status" } ?(searchStatus search)]]
    [div { className := "todo-search" }
      [input {
        id := "todo-search",
        type := "search",
        className := "input",
        placeholder := "bread",
        "autoComplete" := "off",
        value := search.query,
        onInput := fun query => .domain (.setSearch query) }]
      ?(searchClearButton search)]]

def filterTab (current filter : Filter) (label : String) (count : Nat) : Node :=
  hiccup! [button {
    type := "button",
    "aria-pressed" := boolText (current = filter),
    onClick := .localOp (.setFilter filter) }
    (Html.text label)
    [span (Html.text (natToString count))]]

def filterBar (current : Filter) (items : List TodoItem) : Node :=
  hiccup! [div { className := "seg", role := "group", "aria-label" := "Filter tasks" }
    (filterTab current .all "All" items.length)
    (filterTab current .active "Active" (activeCount items))
    (filterTab current .completed "Completed" (completedCount items))]

def clearButton (items : List TodoItem) : Option Node :=
  if completedCount items == 0 then none
  else some (hiccup! [button {
    type := "button",
    className := "btn sm",
    onClick := .domain .clearCompleted } "Clear completed"])

def listHeader (items : List TodoItem) : Node :=
  hiccup! [div { className := "todo-head" }
    [h2 "Tasks"]
    [foreign "Status" {
      "label" := progressLabel items,
      "tone" := if !items.isEmpty && activeCount items == 0 then "done" else "plain" }]
    ?(clearButton items)]

def itemRow (item : TodoItem) : Node :=
  hiccup! [li { key := natToString item.id }
    [label
      [input {
        type := "checkbox",
        checked := item.completed,
        onCheck := fun _ => .domain (.toggleTodo item.id) }]
      [span (Html.text item.title)]]
    [button {
      type := "button",
      className := "todo-icon",
      "aria-label" := "Delete " ++ item.title,
      onClick := .domain (.deleteTodo item.id) }
      [foreign "Icon" { name := "trash" }]]]

def itemRows (items : List TodoItem) : List Node :=
  items.map fun item => itemRow item

def itemList (items : List TodoItem) (emptyText : String) : Node :=
  if items.isEmpty then
    hiccup! [p { className := "todo-empty" } (Html.text emptyText)]
  else
    hiccup! [ul { className := "todo-list" } ..(itemRows items)]

def view (m : Model) : Node :=
  hiccup! [div { className := "todo-io" }
    [div { className := "todo-in" }
      (addForm m.domain.draft)
      ?(addErrorMessage m.domain.addError)
      (searchBox m.domain.search)
      (filterBar m.display.filter m.domain.items)]
    [div { className := "todo-out" }
      (listHeader m.domain.items)
      (itemList (visibleItems m) (emptyLabel m))]]

def program : Program Model Msg Cmd where
  init := init
  update := update
  view := view

/-! ## Guarantees -/

/-- The attributes of the button that submits the add form, in the given enabled state. -/
def isSubmitButton (disabled : Bool) (tag : String) (attrs : List WAttr) : Bool :=
  tag == "button" && WAttr.hasProp attrs "type" "submit" &&
    WAttr.hasBoolProp attrs "disabled" disabled

/-- The attributes of a form that reports its submission to `handler`. -/
def isSubmitForm (handler : Nat) (tag : String) (attrs : List WAttr) : Bool :=
  tag == "form" && attrs.contains (.on "submit" handler)

/-- No element of the wire tree of `node` satisfies `p`, wherever its handlers start. -/
def Lacks (p : String → List WAttr → Bool) (node : Node) : Prop :=
  ∀ table, (wireNode node table).1.anyElem p = false

theorem anyElemList_lacks {p : String → List WAttr → Bool} (nodes : List Node)
    (h : ∀ node ∈ nodes, Lacks p node) (table : Array (Handler Msg)) :
    Wire.anyElemList p (wireChildren nodes [] table).1 = false := by
  induction nodes generalizing table with
  | nil => rfl
  | cons node nodes ih =>
    rw [wireChildren_cons, Wire.anyElemList, h node List.mem_cons_self,
      ih fun other mem => h other (List.mem_cons_of_mem _ mem)]
    rfl

section Lacks

variable (disabled : Bool) (handler : Nat)

theorem listHeader_lacks_button (items : List TodoItem) :
    Lacks (isSubmitButton disabled) (listHeader items) := by
  intro table
  unfold listHeader clearButton
  repeat' split
  all_goals rfl

theorem listHeader_lacks_form (items : List TodoItem) :
    Lacks (isSubmitForm handler) (listHeader items) := by
  intro table
  unfold listHeader clearButton
  repeat' split
  all_goals rfl

theorem searchBox_lacks_button (search : SearchState) :
    Lacks (isSubmitButton disabled) (searchBox search) := by
  intro table
  unfold searchBox searchStatus searchClearButton
  repeat' split
  all_goals rfl

theorem searchBox_lacks_form (search : SearchState) :
    Lacks (isSubmitForm handler) (searchBox search) := by
  intro table
  unfold searchBox searchStatus searchClearButton
  repeat' split
  all_goals rfl

theorem filterBar_lacks_button (current : Filter) (items : List TodoItem) :
    Lacks (isSubmitButton disabled) (filterBar current items) := fun _ => rfl

theorem filterBar_lacks_form (current : Filter) (items : List TodoItem) :
    Lacks (isSubmitForm handler) (filterBar current items) := fun _ => rfl

theorem itemList_lacks {p : String → List WAttr → Bool}
    (row : ∀ item, Lacks p (itemRow item)) (ul : ∀ attrs, p "ul" attrs = false)
    (paragraph : ∀ attrs, p "p" attrs = false) (items : List TodoItem) (emptyText : String) :
    Lacks p (itemList items emptyText) := by
  intro table
  unfold itemList
  split
  · simp [wireNode, wireChildren, Html.text, Wire.anyElem, Wire.anyElemList, paragraph]
  · simp only [wireNode, Wire.anyElem, ul, Bool.false_or, Hiccup.splice_eq, List.append_nil]
    apply anyElemList_lacks
    intro node mem
    obtain ⟨item, _, rfl⟩ := List.mem_map.mp mem
    exact row item

theorem itemList_lacks_button (items : List TodoItem) (emptyText : String) :
    Lacks (isSubmitButton disabled) (itemList items emptyText) :=
  itemList_lacks (fun _ _ => rfl) (fun _ => rfl) (fun _ => rfl) items emptyText

theorem itemList_lacks_form (items : List TodoItem) (emptyText : String) :
    Lacks (isSubmitForm handler) (itemList items emptyText) :=
  itemList_lacks (fun _ _ => rfl) (fun _ => rfl) (fun _ => rfl) items emptyText

end Lacks

/-- Only the add form decides whether the page has an element satisfying `p`. -/
theorem view_anyElem {p : String → List WAttr → Bool} (m : Model)
    (div : ∀ attrs, p "div" attrs = false) (paragraph : ∀ attrs, p "p" attrs = false)
    (search : Lacks p (searchBox m.domain.search))
    (filters : Lacks p (filterBar m.display.filter m.domain.items))
    (header : Lacks p (listHeader m.domain.items))
    (list : Lacks p (itemList (visibleItems m) (emptyLabel m))) :
    (view m).toWire.anyElem p = (wireNode (addForm m.domain.draft) #[]).1.anyElem p := by
  unfold view addErrorMessage
  split <;>
    simp [VNode.toWire, VNode.wire, wireNode, wireAttrs, Attr.wire, H.className, H.role,
      wireChildren, Wire.anyElem, Wire.anyElemList, div, paragraph,
      search _, filters _, header _, list _]

/-- The submit button exists, and it is disabled exactly while an add request is pending. -/
theorem view_submit_button (m : Model) (disabled : Bool) :
    (view m).toWire.anyElem (isSubmitButton disabled) =
      (m.domain.draft.pending.isSome == disabled) := by
  rw [view_anyElem m (fun _ => rfl) (fun _ => rfl) (searchBox_lacks_button _ _)
    (filterBar_lacks_button _ _ _) (listHeader_lacks_button _ _) (itemList_lacks_button _ _ _)]
  unfold addForm
  cases m.domain.draft.pending.isSome <;> cases disabled <;> rfl

theorem view_submit_disabled_iff_pending (m : Model) :
    (view m).toWire.anyElem (isSubmitButton true) = true ↔
      m.domain.draft.pending.isSome = true := by
  simp [view_submit_button]

theorem view_handlers_in_bounds (m : Model) :
    (view m).toWire.allHandlersInBounds (view m).wire.2.size = true :=
  wire_allHandlersInBounds (view m)

/-- The page has one submit handler, the first of its handler table. -/
theorem view_submit_form (m : Model) (handler : Nat) :
    (view m).toWire.anyElem (isSubmitForm handler) = (handler == 0) := by
  rw [view_anyElem m (fun _ => rfl) (fun _ => rfl) (searchBox_lacks_form _ _)
    (filterBar_lacks_form _ _ _) (listHeader_lacks_form _ _) (itemList_lacks_form _ _ _)]
  cases handler <;> rfl

theorem view_submit_resolves (m : Model) :
    (view m).resolve 0 .unit = some (.domain .submitDraft) := by
  rw [resolve_eq_handlers]
  rfl

/-- Submitting any form the page has shown does nothing while an add request is pending, even
when that page was rendered before the request started. -/
theorem dispatch_submit_while_pending_noop (rendered latest : Model) (handler : Nat)
    (emitted : (view rendered).toWire.anyElem (isSubmitForm handler) = true)
    (pending : latest.domain.draft.pending.isSome = true) :
    program.dispatch rendered latest handler .unit = (latest, []) := by
  rw [view_submit_form, beq_iff_eq] at emitted
  subst emitted
  simp only [Program.dispatch, program, view_submit_resolves]
  exact no_second_submit latest pending

end Todo
