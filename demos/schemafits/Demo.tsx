import { useEffect, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, CircleCheck, CircleX, Info } from "lucide-react";
import { Button, ListBox, ListBoxItem, Popover, Select, SelectValue } from "react-aria-components";
import { runLean } from "./engine";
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

type Outcome = {
  result: "compatible" | "incompatible" | "unknown" | "error";
  message: string;
  unsupported?: { old: string[]; new: string[] };
};

type Report = {
  message: string;
  forward?: Outcome;
  counterexampleText?: string;
};

function Verdict({ report }: { report: Report | null }) {
  if (!report) return <div className="fits-verdict">Comparing schemas…</div>;
  const forward = report.forward;
  const result = forward?.result ?? "error";
  const status = {
    compatible: "Backward compatible",
    incompatible: "Breaking change",
    unknown: "Inconclusive",
    error: "Could not compare",
  }[result];
  const Status = result === "compatible" ? CircleCheck : result === "unknown" ? Info : CircleX;
  const message = forward?.message ?? report.message;
  return (
    <div className="fits-verdict" data-result={result}>
      <div className="fits-explanation">
        <Status size={22} aria-hidden />
        <div>
          <strong>{status}</strong>
          <p>{message.charAt(0).toUpperCase() + message.slice(1)}</p>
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
        if (active) setReport(JSON.parse(raw) as Report);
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
