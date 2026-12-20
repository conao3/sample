import { useEffect, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, CircleCheck, CircleX, Info } from "lucide-react";
import { Button, ListBox, ListBoxItem, Popover, Select, SelectValue } from "react-aria-components";
import { runLean } from "./engine";
import { extractRawJsonField } from "./rawJson";
import "./demo.css";

function order(quantity: Record<string, unknown>) {
  return JSON.stringify({
    type: "object",
    properties: { quantity: { type: "integer", ...quantity } },
    required: ["quantity"],
  }, null, 2);
}

const presets = [
  { name: "Standard order", text: order({ minimum: 1, maximum: 10 }) },
  { name: "Small order", text: order({ minimum: 1, maximum: 5 }) },
  { name: "Bulk order", text: order({ minimum: 6, maximum: 50 }) },
  { name: "No upper limit", text: order({ minimum: 1 }) },
  { name: "Fixed packs", text: order({ enum: [2, 4, 8] }) },
  {
    name: "Open user",
    text: JSON.stringify({
      type: "object",
      properties: { id: { type: "integer" } },
      required: ["id"],
    }, null, 2),
  },
  {
    name: "User with optional nickname",
    text: JSON.stringify({
      type: "object",
      properties: { id: { type: "integer" }, nickname: { type: "string" } },
      required: ["id"],
    }, null, 2),
  },
  {
    name: "Closed user",
    text: JSON.stringify({
      type: "object",
      properties: { id: { type: "integer" } },
      required: ["id"],
      additionalProperties: false,
    }, null, 2),
  },
  {
    name: "Integer > 0",
    text: JSON.stringify({ type: "integer", exclusiveMinimum: 0 }, null, 2),
  },
  {
    name: "Integer >= 1",
    text: JSON.stringify({ type: "integer", minimum: 1 }, null, 2),
  },
  {
    name: "Large integer (>= 2^53 + 1)",
    text: '{\n  "type": "integer",\n  "minimum": 9007199254740993\n}',
  },
  { name: "Accept any value", text: "true" },
  { name: "Accept no values", text: "false" },
];

function SchemaSlot({ title, text, onChange }: {
  title: string;
  text: string;
  onChange: (value: string) => void;
}) {
  const selected = presets.findIndex((item) => item.text === text);
  return (
    <section className="fits-slot">
      <div className="label">{title}</div>
      <Select
        aria-label={title + " preset"}
        placeholder="Custom schema"
        selectedKey={selected < 0 ? null : selected}
        onSelectionChange={(key) => {
          if (typeof key === "number") onChange(presets[key]!.text);
        }}
      >
        <Button className="btn fits-select">
          <SelectValue />
          <ChevronDown size={16} aria-hidden />
        </Button>
        <Popover className="fits-menu" placement="bottom start">
          <ListBox aria-label={title + " preset"}>
            {presets.map(({ name }, index) => (
              <ListBoxItem key={name} id={index} textValue={name} className="fits-option">
                {({ isSelected }) => <>{name}{isSelected && <Check size={16} aria-hidden />}</>}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </Select>
      <textarea
        aria-label={title}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={13}
        value={text}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </section>
  );
}

type Diagnostic = {
  reason: string;
  schemaPointer: string | null;
  instancePointer: string | null;
  precise: boolean;
};

type Minimality = {
  proven: boolean;
  metric: string;
  cost: number;
};

type Outcome = {
  result: "compatible" | "incompatible" | "unknown" | "error";
  message: string;
  counterexample?: unknown;
  diagnostic?: Diagnostic;
  minimality?: Minimality;
  unsupported?: { old: string[]; new: string[] };
};

type Report = {
  change?: string;
  message: string;
  forward?: Outcome;
  reverse?: Outcome;
  counterexampleText?: string;
  reverseCounterexampleText?: string;
};

const changeLabels: Record<string, string> = {
  equivalent: "Equivalent",
  widened: "Widened",
  narrowed: "Narrowed",
  incomparable: "Incomparable",
  different: "Different",
};

function formatPointer(pointer: string | null): string {
  return pointer === null ? "" : `#${pointer}`;
}

function Verdict({ report }: { report: Report | null }) {
  if (!report) return <div className="fits-verdict">Comparing schemas…</div>;
  const forward = report.forward;
  const reverse = report.reverse;
  const result = forward?.result ?? "error";
  const status = {
    compatible: "Backward compatible",
    incompatible: "Breaking change",
    unknown: "Inconclusive",
    error: "Could not compare",
  }[result];
  const Status = result === "compatible" ? CircleCheck : result === "unknown" ? Info : CircleX;
  const message = forward?.message ?? report.message;
  const diag = forward?.diagnostic;
  const changeLabel = report.change ? changeLabels[report.change] : undefined;
  const showReverse = reverse !== undefined && reverse.result !== "error";

  return (
    <div className="fits-verdict" data-result={result}>
      <div className="fits-verdict-main">
        <div className="fits-explanation">
          <Status size={22} aria-hidden />
          <div>
            <div className="fits-status-row">
              <strong>{status}</strong>
              {changeLabel && <span className="fits-badge">{changeLabel}</span>}
            </div>
            <p>{message.charAt(0).toUpperCase() + message.slice(1)}</p>
            {diag?.precise && (
              <p className="fits-diagnostic">
                {diag.reason}
                {" "}
                (<code>new {formatPointer(diag.schemaPointer)}</code>,{" "}
                <code>instance {formatPointer(diag.instancePointer)}</code>)
              </p>
            )}
            {forward?.minimality?.proven && (
              <p className="fits-minimality">Proved smallest counterexample</p>
            )}
            {forward?.unsupported?.old.map((issue, i) => <p key={i}>Old schema: {issue}</p>)}
            {forward?.unsupported?.new.map((issue, i) => <p key={i}>New schema: {issue}</p>)}
          </div>
        </div>
        {report.counterexampleText !== undefined && (
          <div className="fits-witness">
            <span>Accepted before, rejected now</span>
            <code>{report.counterexampleText}</code>
          </div>
        )}
      </div>
      {showReverse && (
        <div className="fits-reverse">
          <span className="fits-reverse-label">Reverse (new → old):</span>
          <span>
            {reverse.result === "compatible"
              ? "No new values accepted"
              : reverse.result === "incompatible"
                ? "New schema accepts values the old schema rejects"
                : "Inconclusive"}
          </span>
          {report.reverseCounterexampleText !== undefined && (
            <code className="fits-reverse-witness">{report.reverseCounterexampleText}</code>
          )}
        </div>
      )}
    </div>
  );
}

export default function Demo() {
  const [oldText, setOld] = useState(presets[0]!.text);
  const [newText, setNew] = useState(presets[1]!.text);
  const [report, setReport] = useState<Report | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setReport(null);
    const timer = window.setTimeout(async () => {
      try {
        const raw = await runLean(JSON.stringify([oldText, newText]));
        const parsed = JSON.parse(raw) as Report;
        const reverseCounterexampleText = extractRawJsonField(raw, ["reverse", "counterexample"]);
        if (active) setReport({ ...parsed, reverseCounterexampleText });
      } catch (error) {
        if (active) setReport({ message: error instanceof Error ? error.message : "Please retry." });
      }
    }, 400);
    return () => { active = false; window.clearTimeout(timer); };
  }, [oldText, newText, retry]);

  return (
    <div className="panel fits-demo">
      <div className="fits-toolbar">
        <h2>Request schemas</h2>
        <Button className="btn" onPress={() => { setOld(newText); setNew(oldText); }}>
          <ArrowLeftRight size={16} aria-hidden />
          Swap schemas
        </Button>
      </div>
      <p className="fits-caption">Edit either JSON schema or choose a preset. The comparison runs automatically.</p>
      <div className="fits-pair">
        <SchemaSlot title="Old schema" text={oldText} onChange={setOld} />
        <SchemaSlot title="New schema" text={newText} onChange={setNew} />
      </div>
      <div role="status" aria-atomic="true">
        <Verdict report={report} />
      </div>
      {report && !report.forward && <Button className="btn" onPress={() => setRetry(retry + 1)}>Retry</Button>}
    </div>
  );
}
