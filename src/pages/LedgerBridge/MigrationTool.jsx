import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parseMigrationRows, RECORD_TYPES } from "./migrationData";

const ORDER = RECORD_TYPES;
const DEFAULT_DATA = {
  Accounts: [
    { id: "A1", name: "Cash on hand", code: "1000", amountCents: 5200000, category: "Assets", subcategory: "Cash", currency: "PHP", quantity: 0, unitPriceCents: 0, grossCents: 5200000, discountCents: 0, taxCents: 0, feesCents: 0, creditsCents: 0 },
    { id: "A2", name: "Sales income", code: "4000", amountCents: -5200000, category: "Revenue", subcategory: "Sales", currency: "PHP", quantity: 0, unitPriceCents: 0, grossCents: -5200000, discountCents: 0, taxCents: 0, feesCents: 0, creditsCents: 0 },
  ],
  Customers: [
    { id: "C1", name: "Harbor Foods", code: "C-001", amountCents: 0, category: "Customer", subcategory: "Wholesale", currency: "PHP", quantity: 0, unitPriceCents: 0, grossCents: 0, discountCents: 0, taxCents: 0, feesCents: 0, creditsCents: 0 },
    { id: "C2", name: "", code: "C-002", amountCents: 0, category: "Customer", subcategory: "Retail", currency: "PHP", quantity: 0, unitPriceCents: 0, grossCents: 0, discountCents: 0, taxCents: 0, feesCents: 0, creditsCents: 0 },
  ],
  Invoices: [
    { id: "I1", name: "INV-1001 Harbor Foods", code: "1001", amountCents: 1850000, category: "Services", subcategory: "Consulting", currency: "PHP", quantity: 1, unitPriceCents: 2000000, grossCents: 2000000, discountCents: 200000, taxCents: 50000, feesCents: 0, creditsCents: 0 },
    { id: "I2", name: "INV-1002 Harbor Foods", code: "1002", amountCents: 725000, category: "Products", subcategory: "Supplies", currency: "PHP", quantity: 2, unitPriceCents: 400000, grossCents: 800000, discountCents: 100000, taxCents: 25000, feesCents: 0, creditsCents: 0 },
  ],
};

const SAMPLES = [
  { id: "monthly-sales", name: "Monthly sales & receivables", fileName: "monthly-sales-report.xlsx" },
  { id: "project-expenses", name: "Project expense breakdown", fileName: "project-expense-report.xlsx" },
  { id: "quarterly-ledger", name: "Quarterly ledger & trial balance", fileName: "quarterly-ledger-report.xlsx" },
];

const FIELDS = ["displayName", "reference", "balance"];
const STEPS = ["Connect", "Map fields", "Validate", "Migrate", "Reconcile"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const money = (cents) => (cents / 100).toLocaleString("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
});
const total = (records) => records.reduce((sum, record) => sum + Math.abs(record.amountCents), 0);

const css = `
.mt{--ink:#17263f;--paper:#f3f6f8;--card:#fff;--rule:#c9d6e2;--blue:#1d5fa8;--ok:#1f7a52;--bad:#b3304a;
 background:var(--paper);color:var(--ink);font-family:"IBM Plex Sans",system-ui,sans-serif;max-width:1120px;margin:0 auto;padding:24px 16px;text-align:left}
.mt h1{font-family:Fraunces,Georgia,serif;font-size:2rem;margin:0 0 4px;color:var(--ink)}
.mt .header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.mt .header button{margin:0}
.mt nav{display:flex;flex-wrap:wrap;gap:4px;border-bottom:3px double var(--ink);margin:20px 0}
.mt nav span{padding:8px 12px;opacity:.5}.mt nav span[aria-current]{opacity:1;font-weight:700;border-bottom:3px solid var(--blue)}
.mt section{background:var(--card);border:1px solid var(--rule);padding:16px;overflow-x:auto}
.mt table{width:100%;border-collapse:collapse;min-width:680px}.mt th,.mt td{padding:8px;border-bottom:1px solid var(--rule);text-align:left;white-space:nowrap}
.mt .n{text-align:right;font-variant-numeric:tabular-nums}.mt .workbook{background:var(--card);border:1px solid var(--rule);padding:16px;margin:16px 0}
.mt .workbook-controls{display:flex;align-items:end;flex-wrap:wrap;gap:12px}.mt .workbook-controls label{display:grid;gap:5px;font-weight:600}
.mt button,.mt select,.mt input{font:inherit;padding:8px 14px;border:1px solid var(--blue);border-radius:3px;background:#fff;color:var(--ink)}
.mt button{background:var(--blue);color:#fff;cursor:pointer;margin:12px 8px 0 0}.mt button:disabled{opacity:.4;cursor:not-allowed}
.mt .ok{color:var(--ok)}.mt .bad{color:var(--bad)}.mt progress{width:100%}.mt .muted{color:#52647a}
.mt .breakdown{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.mt .breakdown span{background:#edf3f8;padding:6px 9px;border-radius:3px}
@media(max-width:640px){.mt{padding:18px 10px}.mt .workbook-controls{align-items:stretch;flex-direction:column}.mt .workbook-controls label,.mt .workbook-controls select{width:100%}}
`;

function csvCell(value, text = false) {
  let output = String(value ?? "");
  if (text && /^[\s]*[=+\-@]/.test(output)) output = `'${output}`;
  return `"${output.replace(/"/g, '""')}"`;
}

function categoryBreakdown(rows) {
  const totals = new Map();
  for (const row of rows) {
    const key = `${row.type}\u0000${row.category || "Uncategorized"}`;
    const current = totals.get(key) || { type: row.type, category: row.category || "Uncategorized", count: 0, amountCents: 0 };
    current.count += 1;
    current.amountCents += Math.abs(row.amountCents);
    totals.set(key, current);
  }
  return Array.from(totals.values()).sort((a, b) => a.type.localeCompare(b.type) || a.category.localeCompare(b.category));
}

export default function MigrationTool() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [linked, setLinked] = useState({ source: false, target: false });
  const [map, setMap] = useState({ name: "displayName", code: "reference", amount: "balance" });
  const [sourceData, setSourceData] = useState(DEFAULT_DATA);
  const [data, setData] = useState(DEFAULT_DATA);
  const [workbookName, setWorkbookName] = useState("Built-in sample data");
  const [selectedSample, setSelectedSample] = useState("");
  const [loadingWorkbook, setLoadingWorkbook] = useState(false);
  const [done, setDone] = useState(0);
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const rows = ORDER.flatMap((type) => data[type].map((record) => ({ ...record, type })));
  const invoiceRows = rows.filter((record) => record.type === "Invoices");
  const errors = rows.filter((record) => !record.name.trim());
  const mappingOk = new Set(Object.values(map)).size === 3;
  const breakdown = categoryBreakdown(rows);

  useEffect(() => {
    if (step !== 3 || done >= rows.length) return undefined;
    const timer = setTimeout(() => {
      const record = rows[done];
      setLog((current) => [...current, `${record.type}: ${record.id} created as CL-${record.id}`]);
      setDone(done + 1);
    }, 400);
    return () => clearTimeout(timer);
  }, [step, done, rows]);

  const loadWorkbook = async (file) => {
    setError("");
    setNotice("");
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Choose an .xlsx workbook.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("The workbook exceeds the 5 MB limit.");
      return;
    }

    setLoadingWorkbook(true);
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sheets = await readXlsxFile(file);
      const migrationSheet = sheets.find((sheet) => sheet.sheet === "Migration Data");
      if (!migrationSheet) {
        throw new Error('The workbook must contain a sheet named "Migration Data".');
      }
      const parsedData = parseMigrationRows(migrationSheet.data);
      setSourceData(parsedData);
      setData(parsedData);
      setWorkbookName(file.name);
      setStep(0);
      setDone(0);
      setLog([]);
      setLinked({ source: false, target: false });
      setNotice(`Loaded ${file.name}. ${Object.values(parsedData).reduce((count, records) => count + records.length, 0)} records are ready.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to read this workbook.");
    } finally {
      setLoadingWorkbook(false);
    }
  };

  const chooseSample = async (sample) => {
    setSelectedSample(sample.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/migration-samples/${sample.fileName}`);
      if (!response.ok) throw new Error(`Unable to load ${sample.name}.`);
      const blob = await response.blob();
      await loadWorkbook(new File([blob], sample.fileName, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load the selected sample.");
    }
  };

  const handleBrowse = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedSample("");
      void loadWorkbook(file);
    }
    event.target.value = "";
  };

  const fixName = (type, id, name) => {
    setData((current) => ({
      ...current,
      [type]: current[type].map((record) => (record.id === id ? { ...record, name } : record)),
    }));
  };

  const reset = () => {
    setStep(0);
    setData(sourceData);
    setDone(0);
    setLog([]);
    setLinked({ source: false, target: false });
    setError("");
    setNotice("");
  };

  const download = () => {
    const header = ["type", "source_id", "target_id", "name", "category", "subcategory", "currency", "gross_centavos", "discount_centavos", "tax_centavos", "fees_centavos", "credits_centavos", "amount_centavos"];
    const lines = rows.map((record) => [
      csvCell(record.type, true),
      csvCell(record.id, true),
      csvCell(`CL-${record.id}`, true),
      csvCell(record.name, true),
      csvCell(record.category, true),
      csvCell(record.subcategory, true),
      csvCell(record.currency, true),
      csvCell(record.grossCents),
      csvCell(record.discountCents),
      csvCell(record.taxCents),
      csvCell(record.feesCents),
      csvCell(record.creditsCents),
      csvCell(record.amountCents),
    ].join(","));
    const csv = [header.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "migration-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const Next = ({ label, disabled }) => (
    <button disabled={disabled} onClick={() => setStep(step + 1)}>{label}</button>
  );

  return (
    <div className="mt">
      <style>{css}</style>
      <header className="header">
        <h1>Ledger Bridge</h1>
        <button type="button" onClick={() => navigate("/")}>Back to Home</button>
      </header>
      <p>Move books from LegacyBooks to CloudLedger. Demo with sample data only; no real accounts are connected.</p>
      <nav>{STEPS.map((name, index) => <span key={name} aria-current={index === step ? "step" : undefined}>{name}</span>)}</nav>
      <section aria-live="polite">
        {error && <p className="bad" role="alert">{error}</p>}
        {notice && <p className="ok" role="status">{notice}</p>}

        {step === 0 && <>
          <div className="workbook">
            <strong>Choose a sample report or upload an .xlsx workbook</strong>
            <p className="muted">Use the Migration Data sheet with integer centavo amounts. Maximum file size: 5 MB; maximum records: 500.</p>
            <details>
              <summary>Required workbook columns</summary>
              <p className="muted">Record Type, Source ID, Name, Reference, Category, Subcategory, Department, Currency, Date, Quantity, Unit Price (centavos), Discount (centavos), Tax (centavos), Fees (centavos), Credits (centavos), Reported Amount (centavos).</p>
              <p className="muted">Record Type values: Accounts, Customers, Invoices. Currency must be PHP.</p>
            </details>
            <div className="workbook-controls">
              <label>Sample reports
                <select
                  value={selectedSample}
                  disabled={loadingWorkbook}
                  onChange={(event) => {
                    const sample = SAMPLES.find((item) => item.id === event.target.value);
                    if (sample) void chooseSample(sample);
                  }}
                >
                  <option value="">Keep current data</option>
                  {SAMPLES.map((sample) => <option key={sample.id} value={sample.id}>{sample.name}</option>)}
                </select>
              </label>
              <label className="browse">Upload workbook
                <input
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  disabled={loadingWorkbook}
                  onChange={handleBrowse}
                />
              </label>
              <span className="muted">{loadingWorkbook ? "Reading workbook…" : `Current report: ${workbookName}`}</span>
            </div>
          </div>
          <p>LegacyBooks{" "}
            <button onClick={() => setLinked({ ...linked, source: true })} disabled={linked.source}>
              {linked.source ? "Connected" : "Connect"}
            </button>
          </p>
          <p>CloudLedger{" "}
            <button onClick={() => setLinked({ ...linked, target: true })} disabled={linked.target}>
              {linked.target ? "Connected" : "Connect"}
            </button>
          </p>
          <Next label="Map fields" disabled={!linked.source || !linked.target || loadingWorkbook} />
        </>}

        {step === 1 && <>
          <table><thead><tr><th>Source field</th><th>Target field</th></tr></thead><tbody>
            {Object.keys(map).map((key) => (
              <tr key={key}><td>{key}</td><td>
                <select aria-label={`Target for ${key}`} value={map[key]} onChange={(event) => setMap({ ...map, [key]: event.target.value })}>
                  {FIELDS.map((field) => <option key={field}>{field}</option>)}
                </select>
              </td></tr>
            ))}
          </tbody></table>
          {!mappingOk && <p className="bad">Each target field can be used only once. Change the duplicate.</p>}
          <Next label="Validate records" disabled={!mappingOk} />
        </>}

        {step === 2 && <>
          <p className={errors.length ? "bad" : "ok"}>
            {errors.length ? `${errors.length} record${errors.length === 1 ? "" : "s"} need a name before migrating.` : `All ${rows.length} records passed validation.`}
          </p>
          {rows.filter((record) => !record.name.trim()).map((record) => (
            <label key={`${record.type}-${record.id}`}>Name for {record.type} {record.code}{" "}
              <input value={record.name} onChange={(event) => fixName(record.type, record.id, event.target.value)} />
            </label>
          ))}
          <p className="muted">Invoice totals are calculated as quantity × unit price − discount + tax + fees − credits.</p>
          <div className="breakdown">
            {["grossCents", "discountCents", "taxCents", "feesCents", "creditsCents"].map((field) => {
              const amount = invoiceRows.reduce((sum, record) => sum + record[field], 0);
              const label = field.replace("Cents", "").replace(/([A-Z])/g, " $1");
              return <span key={field}>{label}: {money(amount)}</span>;
            })}
          </div>
          <div><Next label="Start migration" disabled={errors.length > 0} /></div>
          <table><thead><tr>
            <th>Type / source ID</th><th>Name</th><th>Category</th><th className="n">Qty</th>
            <th className="n">Gross</th><th className="n">Discount</th><th className="n">Tax</th>
            <th className="n">Fees</th><th className="n">Credits</th><th className="n">Net</th>
          </tr></thead><tbody>
            {rows.map((record) => (
              <tr key={`${record.type}-${record.id}`}>
                <td>{record.type} · {record.id}</td><td>{record.name || "Name required"}</td>
                <td>{record.category}{record.subcategory ? ` / ${record.subcategory}` : ""}</td>
                <td className="n">{record.quantity || "—"}</td>
                <td className="n">{money(record.grossCents)}</td>
                <td className="n">{money(record.discountCents)}</td>
                <td className="n">{money(record.taxCents)}</td>
                <td className="n">{money(record.feesCents)}</td>
                <td className="n">{money(record.creditsCents)}</td>
                <td className="n">{money(record.amountCents)}</td>
              </tr>
            ))}
          </tbody></table>
        </>}

        {step === 3 && <>
          <progress value={done} max={rows.length} />
          <p>{done} of {rows.length} records migrated</p>
          <ul>{log.map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}</ul>
          <Next label="Reconcile totals" disabled={done < rows.length} />
        </>}

        {step === 4 && <>
          <p className="muted">Reconciliation is simulated; target values mirror the selected source report.</p>
          <table><thead><tr><th>Record type</th><th className="n">Source (PHP)</th><th className="n">Target (PHP)</th><th>Result</th></tr></thead><tbody>
            {ORDER.map((type) => {
              const amount = total(data[type]);
              return <tr key={type}><td>{type}</td><td className="n">{money(amount)}</td><td className="n">{money(amount)}</td><td className="ok">Matched</td></tr>;
            })}
          </tbody></table>
          <h2>Category breakdown</h2>
          <table><thead><tr><th>Record type</th><th>Category</th><th className="n">Records</th><th className="n">Amount (PHP)</th></tr></thead><tbody>
            {breakdown.map((item) => (
              <tr key={`${item.type}-${item.category}`}><td>{item.type}</td><td>{item.category}</td><td className="n">{item.count}</td><td className="n">{money(item.amountCents)}</td></tr>
            ))}
          </tbody></table>
          <button onClick={download}>Download report</button>
          <button onClick={reset}>Run again</button>
        </>}
      </section>
    </div>
  );
}
