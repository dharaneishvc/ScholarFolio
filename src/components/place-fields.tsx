"use client";

import { useEffect, useId, useRef, useState } from "react";
import { placeNames, type Place } from "@/lib/rules";

type Choice = { name: string; custom?: boolean };

export function PlaceFields({ places, initialSchool = "", initialDepartment = "", onChange }: {
  places: Place[]; initialSchool?: string; initialDepartment?: string; onChange?: (place: Place) => void;
}) {
  const [school, setSchool] = useState<Choice>({ name: initialSchool });
  const [department, setDepartment] = useState<Choice>({ name: initialDepartment });
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const hintId = useId();
  const schools = placeNames(places, "school");
  const departments = school.custom ? [] : placeNames(places, "department", school.name || null);
  const update = (nextSchool: Choice, nextDepartment: Choice) => {
    setSchool(nextSchool);
    setDepartment(nextDepartment);
    onChange?.({ school: nextSchool.name || null, department: nextDepartment.name || null });
  };
  useEffect(() => {
    const form = fieldset.current?.form;
    if (!form) return;
    const reset = () => {
      setSchool({ name: initialSchool });
      setDepartment({ name: initialDepartment });
      onChange?.({ school: initialSchool || null, department: initialDepartment || null });
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [initialDepartment, initialSchool, onChange]);
  return <fieldset ref={fieldset} className="min-w-0 sm:col-span-2" aria-describedby={hintId}>
    <legend className="label">School and department / centre</legend>
    <p id={hintId} className="hint mb-3">Choose a school first to see its departments and centres. For an independent department or centre, choose No school. To add a new name, use Add new in either dropdown and save the person.</p>
    <input type="hidden" name="school" value={school.name} />
    <input type="hidden" name="department" value={department.name} />
    <div className="grid gap-3 sm:grid-cols-2">
      <PlaceChoice label="School" empty="No school" add="Add new school" newLabel="New school name" options={schools} choice={school} required={!onChange}
        onSelect={(choice) => update(choice, { name: "" })} onType={(name) => update({ name, custom: true }, department)} />
      <PlaceChoice label="Department / centre" empty="No department or centre" add="Add new department or centre" newLabel="New department or centre name" options={departments} choice={department} required={!onChange}
        onSelect={(choice) => update(school, choice)} onType={(name) => update(school, { name, custom: true })} />
    </div>
  </fieldset>;
}

function PlaceChoice({ label, empty, add, newLabel, options, choice, required, onSelect, onType }: {
  label: string; empty: string; add: string; newLabel: string; options: string[]; choice: Choice; required: boolean;
  onSelect: (choice: Choice) => void; onType: (name: string) => void;
}) {
  return <div className="min-w-0">
    <label>
      <span className="label">{label}</span>
      <select className="input" value={choice.custom ? "new" : choice.name ? `name:${choice.name}` : ""} onChange={(e) => {
        const value = e.target.value;
        onSelect(value === "new" ? { name: "", custom: true } : { name: value.slice(5) });
      }}>
        <option value="">{empty}</option>
        {options.map((name) => <option key={name} value={`name:${name}`}>{name}</option>)}
        <option value="new">{add}</option>
      </select>
    </label>
    {choice.custom && <label className="mt-2 block"><span className="label">{newLabel}</span><input className="input" maxLength={200} required={required} value={choice.name} onChange={(e) => onType(e.target.value)} /></label>}
  </div>;
}
