import { useState } from "react";
import { Landing } from "./components/Landing";

export default function App() {
  const [busy, setBusy] = useState(false);

  async function onFile(buf: ArrayBuffer, name: string) {
    console.log("Received file", name, buf.byteLength, "bytes");
  }

  async function onSample() {
    setBusy(true);
    try {
      const res = await fetch("/sample_applications.xlsx");
      await onFile(await res.arrayBuffer(), "sample_applications.xlsx");
    } finally {
      setBusy(false);
    }
  }

  return <Landing onFile={onFile} onSample={onSample} busy={busy} />;
}
