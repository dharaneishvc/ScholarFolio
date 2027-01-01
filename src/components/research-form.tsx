"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { addResearchPersonAction, findPeopleAction, lookupDoiAction, saveResearchAction } from "@/app/actions";
import { ActionForm, ListInput, Submit } from "@/components/form";
import { PlaceFields } from "@/components/place-fields";
import { CLASSIFICATIONS, PERSON_TYPES } from "@/lib/lists";
import { keepMe, type Place } from "@/lib/rules";
import { DETAIL_KEYS, DETAIL_LABELS, PROJECT_DETAILS, type Classification, type Match, type PersonRef } from "@/lib/types";
import type { getResearch, researchOptions } from "@/server/research";

type Draft = PersonRef & { key: number; matches: Match[] };
const noAnswer = () => ({ error: "No answer from the server. Check your connection and try again." });

/** me: the signed-in person's own page, if they have one. A new item starts with them on it. */
export function ResearchForm({ initial, initialClass = "Publication", places, options, me, admin }: {
  initial?: NonNullable<Awaited<ReturnType<typeof getResearch>>>; initialClass?: Classification; places: Place[];
  options: Awaited<ReturnType<typeof researchOptions>>; me?: Match; admin: boolean;
}) {
  const [classification, setClassification] = useState<Classification>(initial?.classification ?? initialClass);
  const [people, setPeople] = useState<Draft[]>(() => initial ? initial.people.map((p, key) => ({
    key, person_id: p.person_id, name: p.printed, role: p.role,
    matches: p.person_id ? [{ id: p.person_id, name: p.own!, username: p.username, slug: p.slug!, place: p.place, former: p.former }] : [],
  })) : me ? [{ key: 0, person_id: me.id, name: null, role: null, matches: [me] }] : []);
  const nextKey = useRef(people.length);
  const [note, setNote] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const lookups = useRef(0); // only the newest answer counts
  const project = classification === "Project";
  // Fields that belong to one classification start from the saved item only while it is still that one.
  const own = initial?.classification === classification ? initial : undefined;

  const changeClass = (next: Classification) => {
    if (!window.confirm("Changing the classification clears fields that do not apply. Continue?")) return;
    lookups.current++;
    setLookingUp(false);
    setNote("");
    setClassification(next);
  };

  async function lookup(form: HTMLFormElement) {
    const mine = ++lookups.current;
    setLookingUp(true);
    setNote("");
    const found = await lookupDoiAction(String(new FormData(form).get("doi") ?? "")).catch(noAnswer);
    if (mine !== lookups.current) return;
    setLookingUp(false);
    if ("error" in found) return setNote(found.error);
    const fill = (name: string, value: string | number | null) => {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = String(value ?? "");
    };
    for (const name of ["title", "type", "year", "venue", "doi"] as const) fill(name, found[name]);
    for (const [name, value] of Object.entries(found.details)) fill(name, value);
    if (found.abstract) fill("abstract", found.abstract);
    const authors: Draft[] = found.people.map((p) => ({ key: nextKey.current++, person_id: null, name: p.name, role: p.role, matches: p.matches }));
    setPeople((list) => {
      const meDraft = list.find((p) => p.person_id === me?.id);
      return meDraft ? keepMe(authors, meDraft) : authors;
    });
    setNote(`Filled from Crossref${found.abstract ? "" : ", which has no abstract for this one"}. Check it, then link the people from the institute.`);
  }

  const meLinked = !!me && people.some((p) => p.person_id === me.id);
  // Only an admin or someone linked on it can edit it later (LLD 4).
  const selfNote = meLinked ? (initial ? "" : admin ? "You are added by default." : "You are added by default. If you remove yourself, you can't edit this later.")
    : admin ? ""
    : me ? "You are not linked, so you can't edit this after saving. Ask an admin if needed."
    : "You have no page here to link, so you can't edit this after saving. Ask an admin if needed.";

  const addPerson = () => {
    const key = nextKey.current++;
    setPeople((list) => [...list, { key, person_id: null, name: null, role: null, matches: [] }]);
  };
  const swap = (from: number, to: number) => setPeople((list) => {
    const next = [...list];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });

  return (
    <ActionForm action={saveResearchAction} version={initial?.version} className="space-y-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="people" value={JSON.stringify(people.map(({ person_id, name, role }) => ({ person_id, name, role })))} />
      <section className="card grid gap-4 sm:grid-cols-2">
        <label><span className="label">Classification</span>
          <select className="input" name="classification" value={classification} onChange={(e) => changeClass(e.target.value as Classification)}>
            {CLASSIFICATIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label key={classification}><span className="label">Type</span><ListInput id="research-types" name="type" values={options[classification].types} defaultValue={own?.type} required /></label>
        <label className="sm:col-span-2"><span className="label">Title</span><input className="input" name="title" defaultValue={initial?.title} required maxLength={1000} /></label>
        <label><span className="label">{project ? "Start year" : "Year"}</span><input className="input" name="year" type="number" min="1900" max="2100" required defaultValue={initial?.year ?? new Date().getFullYear()} /></label>
        {project && <label><span className="label">End year (blank if ongoing)</span><input className="input" name="end_year" type="number" min="1900" max="2100" defaultValue={own?.end_year ?? ""} /></label>}
        <label className="sm:col-span-2"><span className="label">Abstract / summary</span><textarea className="input" name="abstract" maxLength={20000} defaultValue={initial?.abstract ?? ""} /></label>
        <label><span className="label">Web link</span><input className="input" name="url" defaultValue={initial?.url ?? ""} placeholder="https://" maxLength={1000} /></label>
        {project ? (
          <label><span className="label">Funded by</span><input className="input" name="funded_by" defaultValue={own?.funded_by ?? ""} maxLength={300} /></label>
        ) : <>
          <label><span className="label">Journal, conference or book</span><input className="input" name="venue" defaultValue={own?.venue ?? ""} maxLength={500} /></label>
          <label><span className="label">DOI</span><input className="input" name="doi" defaultValue={own?.doi ?? ""} placeholder="10.1234/example" maxLength={300} /></label>
          <label><span className="label">Indexed in (separate with ;)</span><ListInput id="indexes" name="indexed_in" values={options.indexes} defaultValue={own?.indexed_in.join("; ")} maxLength={1000} /></label>
        </>}
        {DETAIL_KEYS.filter((k) => PROJECT_DETAILS.includes(k) === project).map((k) => (
          <label key={k}><span className="label">{DETAIL_LABELS[k]}</span><input className="input" name={k} defaultValue={own?.details[k] ?? ""} maxLength={200} /></label>
        ))}
        {!project && <div className="sm:col-span-2">
          <button type="button" className="btn" disabled={lookingUp} onClick={(e) => lookup(e.currentTarget.form!)}>{lookingUp ? "Looking up…" : "Fill from DOI"}</button>
          {note && <p role="status" className="mt-2 text-sm text-muted">{note}</p>}
        </div>}
      </section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">People, in order</h2><button type="button" className="btn btn-sm" onClick={addPerson}>Add person</button></div>
        <p className="hint mb-3">Type a college email or a name, press Find and pick the right person. It then shows on their page. Names left unlinked stay plain text.</p>
        {selfNote && <p className={meLinked ? "hint mb-3" : "alert alert-warn mb-3"}>{selfNote}</p>}
        {!people.some((p) => p.person_id) && <p className="alert alert-warn mb-3">Link at least one person from the institute.</p>}
        <datalist id="roles">{options[classification].roles.map((r) => <option key={r} value={r} />)}</datalist>
        <ol className="space-y-3">
          {people.map((p, i) => (
            <PersonRow
              key={p.key} person={p} places={places}
              onChange={(patch) => setPeople((list) => list.map((x) => (x.key === p.key ? { ...x, ...patch } : x)))}
              onUp={i > 0 ? () => swap(i, i - 1) : undefined}
              onDown={i < people.length - 1 ? () => swap(i, i + 1) : undefined}
              onRemove={() => setPeople((list) => list.filter((x) => x.key !== p.key))}
            />
          ))}
        </ol>
      </section>

      <div className="flex gap-2">
        <Submit>{initial ? "Save changes" : "Add research"}</Submit>
        <Link href={initial ? `/research/${initial.slug}` : "/"} className="btn">Cancel</Link>
      </div>
    </ActionForm>
  );
}

/** One person on the item: linked to their page, or a typed name with the people who match it one click away (LLD 7.1). */
function PersonRow({ person, places, onChange, onUp, onDown, onRemove }: {
  person: Draft; places: Place[]; onChange: (patch: Partial<PersonRef>) => void; onUp?: () => void; onDown?: () => void; onRemove: () => void;
}) {
  const [typed, setTyped] = useState(person.name ?? "");
  const [matches, setMatches] = useState(person.matches);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<{ username: string; name: string; type: string; school: string; department: string } | null>(null);
  const requests = useRef(0); // only the newest answer counts
  const linked = person.person_id === null ? undefined : matches.find((m) => m.id === person.person_id);

  const link = (match: Match) => { setAdding(null); setMessage(""); onChange({ person_id: match.id, name: null }); };
  const type = (name: string) => {
    requests.current++;
    setBusy(false); setTyped(name); setMatches([]); setMessage(""); setAdding(null);
    onChange({ person_id: null, name: name || null });
  };

  async function find() {
    if (!typed.trim()) return;
    const mine = ++requests.current;
    setBusy(true); setMessage(""); setAdding(null);
    const found = await findPeopleAction(typed).catch(noAnswer);
    if (mine !== requests.current) return;
    setBusy(false);
    if ("error" in found) return setMessage(found.error);
    setMatches(found.matches);
    if (found.linked) return link(found.linked);
    if (found.email === "college-new") setAdding({ username: typed, name: "", type: "Scholar", school: "", department: "" });
    else if (found.email === "outside") setMessage("For someone from outside, type their name instead of their email.");
    else if (!found.matches.length) setMessage("No one here has this name, so it stays plain text.");
  }

  async function add() {
    const mine = ++requests.current;
    setBusy(true); setMessage("");
    const added = await addResearchPersonAction(adding!).catch(noAnswer);
    if (mine !== requests.current) return;
    setBusy(false);
    if ("error" in added) return setMessage(added.error);
    setMatches([added.match]);
    link(added.match);
  }

  return (
    <li className="rounded-lg border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        {linked ? <>
          <p className="min-w-48 flex-1 text-sm">
            <b>{linked.name}</b> <span className="text-muted">{[linked.username, linked.place].filter(Boolean).join(" · ")}</span>{" "}
            <button type="button" className="text-brand underline" onClick={() => { setTyped(linked.name); onChange({ person_id: null, name: linked.name }); }}>Unlink</button>
          </p>
          <input className="input min-w-36 flex-1 sm:max-w-48" aria-label="Printed name" placeholder="Printed as" value={person.name ?? ""} maxLength={300} onChange={(e) => onChange({ name: e.target.value || null })} />
        </> : <>
          <input className="input min-w-48 flex-1" aria-label="Name or college email" placeholder="Name or college email" value={typed} maxLength={300}
            onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void find(); } }} />
          <button type="button" className="btn" disabled={busy} onClick={() => void find()}>{busy ? "Searching…" : "Find"}</button>
        </>}
        <input className="input min-w-36 flex-1 sm:max-w-48" list="roles" aria-label="Role" placeholder="Role (optional)" autoComplete="off" value={person.role ?? ""} maxLength={100} onChange={(e) => onChange({ role: e.target.value || null })} />
        <div className="flex gap-1">
          <button type="button" className="btn btn-sm" disabled={!onUp} onClick={onUp} aria-label="Move up">↑</button>
          <button type="button" className="btn btn-sm" disabled={!onDown} onClick={onDown} aria-label="Move down">↓</button>
          <button type="button" className="btn btn-sm btn-danger" onClick={onRemove}>Remove</button>
        </div>
      </div>
      {message && <p role="status" className="mt-2 text-sm text-warn">{message}</p>}
      {!linked && matches.length > 0 && <div className="mt-2 border-l-2 border-brand pl-3 text-sm">
        <p className="text-muted">Not linked. Pick the right person, or leave it as plain text:</p>
        <ul className="mt-1 space-y-1">
          {matches.map((m) => <li key={m.id}><button type="button" className="text-left underline" onClick={() => link(m)}>
            {m.name} · {m.username ?? "no email"} · {m.place ?? "no department"}{m.former ? " · Former" : ""}
          </button></li>)}
        </ul>
      </div>}
      {adding && <div className="mt-3 grid gap-2 rounded-lg bg-soft p-3 sm:grid-cols-2">
        <p className="text-sm sm:col-span-2">No one has <b>{adding.username}</b> yet. Add a scholar or student here. New faculty are added by an admin; until then, type the name.</p>
        <input className="input" aria-label="Person name" placeholder="Full name" value={adding.name} maxLength={200} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
        <select className="input" aria-label="Person type" value={adding.type} onChange={(e) => setAdding({ ...adding, type: e.target.value })}>
          {PERSON_TYPES.filter((t) => t !== "Faculty").map((t) => <option key={t}>{t}</option>)}
        </select>
        <PlaceFields places={places} onChange={(place) => setAdding({ ...adding, school: place.school ?? "", department: place.department ?? "" })} />
        <button type="button" className="btn btn-primary sm:col-span-2" disabled={busy || !adding.name.trim()} onClick={() => void add()}>Add and link person</button>
      </div>}
    </li>
  );
}
