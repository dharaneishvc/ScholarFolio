"use client";

import { unstable_rethrow } from "next/navigation";
import {
  createContext, startTransition, useActionState, useContext, useEffect, useEffectEvent, useRef, useState, type ComponentProps, type ReactNode,
} from "react";
import type { Result } from "@/lib/types";

export type Action = (prev: Result, fd: FormData) => Promise<Result>;

const Pending = createContext(false);

/**
 * A form that calls a server action and shows its message. What was typed stays when a save is refused or the
 * connection drops; React would otherwise reset the form, or show the error page.
 * version: what the form was opened with. It changes only after this form's own save, so if someone else saves
 * and the page refreshes meanwhile, the server can still tell that this form is the older one.
 */
export function ActionForm({
  action, children, className, confirm, resetOnOk, onOk, version,
}: {
  action: Action; children: ReactNode; className?: string; confirm?: string; resetOnOk?: boolean; onOk?: () => void; version?: string;
}) {
  const [state, dispatch, pending] = useActionState(async (prev: Result, fd: FormData): Promise<Result> => {
    try {
      return await action(prev, fd);
    } catch (e) {
      unstable_rethrow(e); // the redirect after a save
      return { error: "No answer from the server. Check your connection and try again. What you typed is still here." };
    }
  }, {});
  const [opened, setOpened] = useState({ version, state });
  if (state.ok && state !== opened.state) setOpened({ version, state });

  const form = useRef<HTMLFormElement>(null);
  const saved = useEffectEvent(() => {
    if (resetOnOk) form.current?.reset();
    onOk?.();
  });
  useEffect(() => { if (state.ok) saved(); }, [state]);

  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !window.confirm(confirm)) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => dispatch(fd));
      }}
    >
      {version !== undefined && <input type="hidden" name="version" value={opened.version} />}
      <Pending.Provider value={pending}>
        {children}
        <Message state={state} />
      </Pending.Provider>
    </form>
  );
}

function Message({ state }: { state: Result }) {
  if (state.error) return <p role="alert" className="alert alert-bad mt-3 basis-full">{state.error}</p>;
  if (!state.ok) return null;
  return (
    <div role="status" className="mt-3 basis-full space-y-1">
      <p className="alert alert-ok">{state.ok}</p>
      {state.warnings?.map((w) => <p key={w} className="alert alert-warn">{w}</p>)}
    </div>
  );
}

export function Submit({ children, className = "btn btn-primary", disabled, ...button }: ComponentProps<"button">) {
  const pending = useContext(Pending);
  return <button {...button} type="submit" className={className} disabled={disabled || pending} aria-busy={pending}>{children}</button>;
}

/** One button that runs an action, with hidden values: delete, move up, publish... */
export function ActionButton({
  action, values, children, className = "btn", confirm, title, disabled,
}: {
  action: Action; values: Record<string, string | number>; children: ReactNode; className?: string; confirm?: string; title?: string; disabled?: boolean;
}) {
  return (
    <ActionForm action={action} confirm={confirm} className="inline-flex flex-wrap items-start">
      {Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Submit className={className} title={title} disabled={disabled}>{children}</Submit>
    </ActionForm>
  );
}

/** A box that lists the values already in use; a new one can be typed. */
export function ListInput({ values, id, ...input }: { values: readonly string[]; id: string } & ComponentProps<"input">) {
  return (
    <>
      <input className="input" list={id} autoComplete="off" maxLength={100} {...input} />
      <datalist id={id}>{values.map((v) => <option key={v} value={v} />)}</datalist>
    </>
  );
}
