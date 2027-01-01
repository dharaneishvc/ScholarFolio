"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Shows the first lines of a long text. The button is there only when something is hidden. */
export function More({ children, lines = 5 }: { children: ReactNode; lines?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (open) return;
    const watch = new ResizeObserver(([entry]) => setLong(entry.target.scrollHeight > entry.target.clientHeight + 1));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [open]);
  return <div>
    <div ref={box} style={open ? undefined : { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" }}>{children}</div>
    {long && <button type="button" className="mt-1 text-sm text-brand underline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show less" : "More"}</button>}
  </div>;
}
