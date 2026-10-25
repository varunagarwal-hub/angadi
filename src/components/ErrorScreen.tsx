import { AlertTriangle, Download, RotateCcw, FileSpreadsheet } from "lucide-react";
import type { AppError } from "../state/store";
import { Wordmark } from "./Wordmark";

export function ErrorScreen({ error, fileName, onReset, onSample }: { error: AppError; fileName: string | null; onReset: () => void; onSample: () => void }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-14 flex items-center">
          <Wordmark />
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-[720px] px-4 sm:px-8 py-12">
        <div className="flex items-start gap-3">
          <AlertTriangle className="text-declined shrink-0 mt-1" size={22} aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold">{error.title}</h1>
            {fileName && <p className="text-sm text-ink-2 mt-1">File: {fileName}</p>}
          </div>
        </div>
        <p className="mt-5 text-body">{error.message}</p>

        {error.missing && error.missing.length > 0 && (
          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <div className="panel p-4">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Missing{error.sheet ? ` from "${error.sheet}"` : ""}</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {error.missing.map((m) => (
                  <li key={m} className="text-declined">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
            <div className="panel p-4">
              <h2 className="font-sans text-sm font-semibold tracking-normal">Columns we found</h2>
              <ul className="mt-2 space-y-1 text-sm text-ink-2">
                {(error.found ?? []).length ? error.found!.map((m) => <li key={m}>{m}</li>) : <li>None. The header row should be in the first 10 rows.</li>}
              </ul>
            </div>
          </div>
        )}

        {error.technical && (
          <details className="mt-6 text-xs text-ink-2">
            <summary className="cursor-pointer">Technical details</summary>
            <p className="mt-2 break-words">{error.technical}</p>
          </details>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {error.retry && (
            <button className="btn-primary" onClick={() => location.reload()}>
              <RotateCcw size={16} aria-hidden="true" /> Try again
            </button>
          )}
          <button className={error.retry ? "btn-secondary" : "btn-primary"} onClick={onReset}>
            <RotateCcw size={16} aria-hidden="true" /> Try another file
          </button>
          <a className="btn-secondary" href="/Case1_Franchise_Test_Data_Format.xlsx" download>
            <Download size={16} aria-hidden="true" /> Download the template
          </a>
          <button className="btn-ghost" onClick={onSample}>
            <FileSpreadsheet size={16} aria-hidden="true" /> Load sample file
          </button>
        </div>
      </main>
    </div>
  );
}
