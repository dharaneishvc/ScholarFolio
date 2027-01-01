"use client";

import { useState } from "react";
import { placeNames, type Place, type PlaceFilter } from "@/lib/rules";

export function PlaceFilters({ places, initial }: { places: Place[]; initial: PlaceFilter }) {
  const [{ school, department }, setFilter] = useState(initial);
  const schools = placeNames(places, "school");
  const departments = placeNames(places, "department", school);

  return <>
    {school === null ? <input type="hidden" name="noSchool" value="1" /> : school && <input type="hidden" name="school" value={school} />}
    <label className="min-w-0">
      <span className="label">School</span>
      <select className="input" value={school === null ? "none" : school ? `name:${school}` : ""} onChange={(e) => {
        const value = e.target.value;
        const next = value === "none" ? null : value ? value.slice(5) : undefined;
        const available = placeNames(places, "department", next);
        setFilter({ school: next, department: department && available.includes(department) ? department : undefined });
      }}>
        <option value="">All schools</option>
        <option value="none">No school</option>
        {school && !schools.includes(school) && <option value={`name:${school}`}>{school} (not in use)</option>}
        {schools.map((name) => <option key={name} value={`name:${name}`}>{name}</option>)}
      </select>
    </label>
    <label className="min-w-0">
      <span className="label">Department / centre</span>
      <select name="department" className="input" value={department ?? ""} onChange={(e) => setFilter({ school, department: e.target.value || undefined })}>
        <option value="">All departments and centres</option>
        {department && !departments.includes(department) && <option value={department}>{department} (not in use here)</option>}
        {departments.map((name) => <option key={name}>{name}</option>)}
      </select>
    </label>
  </>;
}
