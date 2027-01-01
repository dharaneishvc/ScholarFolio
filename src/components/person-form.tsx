"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { saveAdminPersonAction, savePersonAction } from "@/app/actions";
import { ActionForm, ListInput, Submit } from "@/components/form";
import { PlaceFields } from "@/components/place-fields";
import type { Place } from "@/lib/rules";
import type { PersonRow, personOptions } from "@/server/people";

type Entry = { name: string; text: string };

/** places is given only for an admin, who can also change the name, type, email and place. */
export function PersonForm({ person, options, places }: {
  person: PersonRow; options: Awaited<ReturnType<typeof personOptions>>; places?: Place[];
}) {
  const [links, setLinks] = useState<Entry[]>(person.links.map((l) => ({ name: l.label, text: l.url })));
  const [info, setInfo] = useState<Entry[]>(person.other_info.map((o) => ({ name: o.title, text: o.text })));
  const [photo, setPhoto] = useState(""); // "" keeps the saved one, "remove", or the new picture
  const [photoError, setPhotoError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const saved = person.photo_v ? `/people/${person.slug}/photo?v=${person.photo_v}` : null;
  const shown = photo === "remove" ? null : photo || saved;

  const clearPhoto = (next: "" | "remove") => {
    if (file.current) file.current.value = "";
    setPhoto(next);
    setPhotoError("");
  };

  async function readPhoto(picked?: File) {
    setPhoto("");
    setPhotoError("");
    if (!picked) return;
    if (picked.size > 10_000_000) return setPhotoError("Choose an image under 10 MB.");
    const source = URL.createObjectURL(picked);
    try {
      const image = new window.Image();
      image.src = source;
      await image.decode();
      const scale = Math.min(1, 400 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff"; // JPEG has no transparency; clear parts would turn black
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.84);
      if (data.length > 266_000) return setPhotoError("This image is too detailed. Choose a simpler one."); // 200 KB once decoded, the server's limit
      setPhoto(data);
    } catch {
      setPhotoError("This image could not be read. Choose another one.");
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  return (
    <ActionForm action={places ? saveAdminPersonAction : savePersonAction} version={person.version} onOk={() => clearPhoto("")} className="space-y-5">
      <input type="hidden" name="id" value={person.id} />
      <input type="hidden" name="links" value={JSON.stringify(links.map((l) => ({ label: l.name, url: l.text })))} />
      <input type="hidden" name="other_info" value={JSON.stringify(info.map((o) => ({ title: o.name, text: o.text })))} />
      <input type="hidden" name="photo" value={photo} />
      {places && <section className="card grid gap-4 sm:grid-cols-2">
        <label><span className="label">Name</span><input className="input" name="name" required maxLength={200} defaultValue={person.name} /></label>
        <label><span className="label">College email / username</span><input className="input" type="email" name="username" maxLength={200} defaultValue={person.username ?? ""} /></label>
        <label><span className="label">Person type</span><ListInput id="person-types" name="type" values={options.types} defaultValue={person.type} required /></label>
        <label><span className="label">Designation</span><input className="input" name="designation" maxLength={200} defaultValue={person.designation ?? ""} /></label>
        <PlaceFields key={JSON.stringify([person.school, person.department])} places={places} initialSchool={person.school ?? ""} initialDepartment={person.department ?? ""} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="former" defaultChecked={person.former} /> Former member (access is removed)</label>
      </section>}
      <section className="card grid gap-4 sm:grid-cols-2">
        <label><span className="label">Qualification</span><input className="input" name="qualification" maxLength={200} defaultValue={person.qualification ?? ""} placeholder="PhD, Computer Science" /></label>
        <label><span className="label">Public email</span><input className="input" type="email" name="public_email" maxLength={200} defaultValue={person.public_email ?? ""} /></label>
        <label className="sm:col-span-2"><span className="label">Research interests</span><input className="input" name="interests" maxLength={4000} defaultValue={person.interests.join("; ")} placeholder="AI; language technology; ..." /></label>
        <label className="sm:col-span-2"><span className="label">Bio</span><textarea className="input min-h-40" name="bio" maxLength={20000} defaultValue={person.bio ?? ""} /></label>
        <div className="sm:col-span-2">
          <span className="label">Profile photo</span>
          <div className="flex flex-wrap items-center gap-3">
            {shown && <Image src={shown} alt="" width={80} height={80} unoptimized className="size-20 rounded-full object-cover" />}
            <input ref={file} type="file" accept="image/*" className="input max-w-sm" aria-label="Profile photo" onChange={(e) => void readPhoto(e.target.files?.[0])} />
            {shown && <button type="button" className="btn btn-danger" onClick={() => clearPhoto(saved ? "remove" : "")}>Remove photo</button>}
            {photo && <span role="status" className="text-sm text-muted">{photo === "remove" ? "The photo is removed when you save." : "The new photo is used when you save."}</span>}
          </div>
          {photoError && <p role="alert" className="alert alert-bad mt-2">{photoError}</p>}
          <p className="hint">Resized to fit within 400 × 400 pixels.</p>
        </div>
      </section>
      <Entries title="Links" add="Add link" names={options.links} entries={links} setEntries={setLinks} />
      <Entries title="Other information" add="Add section" names={options.info} entries={info} setEntries={setInfo} long />
      <div className="flex gap-2"><Submit>Save profile</Submit><Link className="btn" href={`/people/${person.slug}`}>Cancel</Link></div>
    </ActionForm>
  );
}

/** A list on a person's page: pick or type a name, fill it in, move it up or down. Anything left empty is not saved. */
function Entries({ title, add, names, entries, setEntries, long }: {
  title: string; add: string; names: string[]; entries: Entry[]; setEntries: (entries: Entry[]) => void; long?: boolean;
}) {
  const id = useId();
  const set = (i: number, patch: Partial<Entry>) => setEntries(entries.map((e, n) => (n === i ? { ...e, ...patch } : e)));
  const swap = (i: number, to: number) => {
    const next = [...entries];
    [next[i], next[to]] = [next[to], next[i]];
    setEntries(next);
  };
  return (
    <section className="card" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="mb-3 text-lg font-semibold">{title}</h2>
      <ul className="space-y-3">
        {entries.map((e, i) => (
          <li key={i} className="flex flex-wrap items-start gap-2">
            <div className="min-w-40 flex-1"><ListInput id={`${id}-${i}`} values={names} aria-label="Name" placeholder={names[0]} value={e.name} onChange={(x) => set(i, { name: x.target.value })} /></div>
            <div className="min-w-48 flex-[2]">
              {long
                ? <textarea className="input" aria-label="Text" value={e.text} maxLength={20000} onChange={(x) => set(i, { text: x.target.value })} />
                : <input className="input" aria-label="Address" placeholder="https://" value={e.text} maxLength={1000} onChange={(x) => set(i, { text: x.target.value })} />}
            </div>
            <div className="flex gap-1">
              <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label="Move up">↑</button>
              <button type="button" className="btn btn-sm" disabled={i === entries.length - 1} onClick={() => swap(i, i + 1)} aria-label="Move down">↓</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setEntries(entries.filter((_, n) => n !== i))}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-sm mt-3" onClick={() => setEntries([...entries, { name: "", text: "" }])}>+ {add}</button>
    </section>
  );
}
