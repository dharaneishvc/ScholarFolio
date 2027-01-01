"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  return <button type="button" className="btn btn-sm" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); window.setTimeout(() => setCopied(false), 1500); }
    catch { setCopied(false); setError(true); }
  }}>{error ? "Copy unavailable" : copied ? "Copied" : "Copy"}</button>;
}
