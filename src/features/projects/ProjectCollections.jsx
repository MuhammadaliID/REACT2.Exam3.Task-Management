"use client";

import { useCallback, useEffect, useState } from "react";
import { projectApi, projectPath } from "./project-api";

const dateValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";
const dateText = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No date";

function CycleChart({ cycle, progress, mode, onModeChange }) {
  const total = progress?.total || 0;
  const done = (progress?.completed || 0) + (progress?.cancelled || 0);
  const percent = progress?.completion_percentage || 0;
  const fraction = 0.5;
  const xNow = 48 + 640 * fraction;
  const y = (value) => 235 - 205 * (total ? value / total : 0);
  const plotted = mode === "Burn-up" ? done : Math.max(0, total - done);
  const actualPath = `M48 ${y(mode === "Burn-up" ? 0 : total)} L${xNow} ${y(plotted)} L688 ${y(plotted)}`;
  const idealPath = mode === "Burn-up" ? `M48 ${y(0)} L688 ${y(total)}` : `M48 ${y(total)} L688 ${y(0)}`;
  const countLabel = mode === "Burn-up" ? "Completed work items" : "Remaining work items";
  const groupRows = [
    ["Backlog", progress?.backlog || 0, "#8b8f98"],
    ["Unstarted", progress?.unstarted || 0, "#87919b"],
    ["Started", progress?.started || 0, "#28a8e0"],
    ["Done", progress?.completed || 0, "#24b66a"],
    ["Cancelled", progress?.cancelled || 0, "#ed4949"],
  ];

  return <div className="grid min-h-[430px] lg:grid-cols-[320px_minmax(0,1fr)]">
    <aside className="border-b border-[#2b2d2e] p-5 lg:border-b-0 lg:border-r"><p className="text-xs text-[#b2b5b7]">Breakdown of this cycle’s work items</p><p className="mt-3 flex items-center gap-2 text-sm font-semibold text-[#52d38a]">↗ Leading by {Math.max(done, 0)} work items</p><div className="mt-5 border-t border-[#303233] pt-4"><p className="mb-3 text-xs text-[#aeb1b3]">Work items by stategroups on chart</p>{groupRows.map(([label, value, color]) => <div key={label} className="flex items-center justify-between py-2 text-xs"><span className="flex items-center gap-2"><i className="h-0.5 w-3" style={{ background: color }}/>{label}</span><b className="font-medium text-[#bfc1c2]">{value}</b></div>)}</div><div className="mt-4 border-t border-[#303233] pt-4 text-xs text-[#aeb1b3]">Excluded {progress?.cancelled || 0} cancelled work items</div></aside>
    <div className="min-w-0 p-5"><div className="mb-3 flex flex-wrap items-center gap-2"><select value={mode} onChange={(event) => onModeChange(event.target.value)} className="rounded-md border border-[#393c3d] bg-[#202223] px-2.5 py-1.5 text-xs text-white"><option>Burn-down</option><option>Burn-up</option></select><span className="text-xs text-[#aaa]">for</span><span className="text-xs font-medium text-white">Work items</span><span className="ml-auto rounded-full border border-[#333] px-2.5 py-1 text-xs text-[#bbb]">{percent}% complete · {total} total</span></div>
      <div className="overflow-x-auto"><svg viewBox="0 0 720 300" className="min-w-[560px] w-full" role="img" aria-label={`${mode} chart for ${cycle.name}`}><defs><pattern id={`grid-${cycle.id}`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#168fbd" strokeOpacity=".13" strokeWidth="2"/></pattern></defs>{[0, 1, 2, 3, 4].map((tick) => { const value = total * tick / 4; const yy = 235 - 205 * tick / 4; return <g key={tick}><line x1="48" y1={yy} x2="688" y2={yy} stroke="#2c3031"/><text x="35" y={yy + 4} textAnchor="end" fill="#8c9295" fontSize="10">{Math.round(value)}</text></g>; })}<rect x="48" y="30" width="640" height="205" fill={`url(#grid-${cycle.id})`}/><path d={idealPath} fill="none" stroke="#188fb9" strokeWidth="1.2" strokeDasharray="4 4"/><path d={actualPath} fill="none" stroke="#2aad5a" strokeWidth="2.5"/><line x1={xNow} y1="30" x2={xNow} y2="235" stroke="#c9c9c9" strokeDasharray="3 4" strokeOpacity=".6"/><line x1="48" y1="235" x2="688" y2="235" stroke="#454849"/><text x="48" y="258" fill="#8c9295" fontSize="10">{dateText(cycle.start_date)}</text><text x="688" y="258" textAnchor="end" fill="#8c9295" fontSize="10">{dateText(cycle.end_date)}</text><text x="18" y="135" transform="rotate(-90 18 135)" fill="#858b8e" fontSize="10">{countLabel}</text><circle cx={xNow} cy={y(plotted)} r="4" fill="#2aad5a"/></svg></div><p className="mt-3 text-xs text-[#a9adaf]">{countLabel}: {mode === "Burn-up" ? done : Math.max(0, total - done)}</p></div>
  </div>;
}

export default function ProjectCollections({ slug, projectId, type }) {
  const [items, setItems] = useState([]);
  const [details, setDetails] = useState({});
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("active");
  const [expanded, setExpanded] = useState(null);
  const [chartModes, setChartModes] = useState({});
  const [form, setForm] = useState({ name: "", description: "", start_date: "", end_date: "", status: "backlog", lead_id: "" });
  const isCycles = type === "cycles";
  const title = isCycles ? "Cycles" : "Modules";
  const base = projectPath(slug, projectId);

  const load = useCallback(async () => {
    try {
      const result = await projectApi(`${base}/${type}`);
      const list = Array.isArray(result) ? result : result?.items || [];
      setItems(list);
      if (isCycles) {
        const cycleDetails = await Promise.all(list.map((cycle) => projectApi(`${base}/cycles/${cycle.id}`).catch(() => null)));
        setDetails(Object.fromEntries(list.map((cycle, index) => [cycle.id, cycleDetails[index]])));
        const firstActive = list.find((cycle) => cycle.status === "active");
        setExpanded((current) => current || firstActive?.id || list[0]?.id || null);
      }
      setError("");
    } catch (err) {
      setError(err.message || `Could not load ${title.toLowerCase()}.`);
    }
  }, [base, type, title, isCycles]);

  useEffect(() => { Promise.resolve().then(load); }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", description: "", start_date: "", end_date: "", status: "backlog", lead_id: "" });
    setError("");
    setOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({ name: item.name || "", description: item.description || "", start_date: dateValue(item.start_date), end_date: dateValue(item.end_date || item.target_date), status: item.status || "backlog", lead_id: item.lead_id || "" });
    setError("");
    setOpen(true);
  }

  async function saveItem(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const dates = isCycles
      ? { start_date: form.start_date ? new Date(`${form.start_date}T00:00:00.000Z`).toISOString() : null, end_date: form.end_date ? new Date(`${form.end_date}T00:00:00.000Z`).toISOString() : null }
      : { start_date: form.start_date ? new Date(`${form.start_date}T00:00:00.000Z`).toISOString() : null, target_date: form.end_date ? new Date(`${form.end_date}T00:00:00.000Z`).toISOString() : null };
    try {
      if (editing) await projectApi(`${base}/${type}/${editing.id}`, { method: "PATCH", body: { name: form.name.trim(), description: form.description.trim(), ...dates, ...(!isCycles ? { status: form.status, lead_id: form.lead_id || null } : {}) } });
      else await projectApi(`${base}/${type}`, { method: "POST", body: { name: form.name.trim(), description: form.description.trim(), ...dates, ...(!isCycles ? { status: form.status, lead_id: form.lead_id || null } : {}) } });
      setOpen(false);
      await load();
    } catch (err) {
      setError(err.message || `Could not save ${title.toLowerCase().slice(0, -1)}.`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete ${item.name}? Work items in this cycle will remain in the project.`)) return;
    try {
      await projectApi(`${base}/${type}/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message || `Could not delete ${title.toLowerCase().slice(0, -1)}.`);
    }
  }

  if (isCycles) {
    const visible = items.filter((item) => item.status === tab);
    return <section className="min-h-[calc(100vh-48px)] bg-[#17191a] text-[#e8e8e8]"><div className="flex min-h-11 items-center justify-end border-b border-[#2b2d2e] px-6"><button onClick={openCreate} className="rounded-md bg-[#168fc8] px-3.5 py-2 text-xs font-semibold text-[#07151b] hover:bg-[#36a7dd]">Add cycle</button></div>
      <nav className="flex h-12 items-end gap-5 border-b border-[#2b2d2e] px-6">{["active", "upcoming", "completed"].map((name) => <button key={name} onClick={() => setTab(name)} className={`relative h-full text-sm capitalize ${tab === name ? "font-semibold text-white after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-sky-500" : "text-[#aaa] hover:text-white"}`}>{name}</button>)}</nav>
      {error ? <p role="alert" className="mx-6 mt-4 rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p> : null}
      <div className="divide-y divide-[#303233]">{visible.map((cycle) => {
        const detail = details[cycle.id] || cycle;
        const progress = detail.progress || {};
        const percent = progress.completion_percentage || 0;
        const isOpen = expanded === cycle.id;
        return <article key={cycle.id} className="border-b border-[#303233]"><div className="flex min-h-[78px] items-center gap-3 px-6"><button onClick={() => setExpanded(isOpen ? null : cycle.id)} aria-label={isOpen ? "Collapse cycle" : "Expand cycle"} className="text-[#aaa]">{isOpen ? "⌄" : "›"}</button><div className="grid h-12 w-12 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#38c879 ${percent * 3.6}deg, #333 ${percent * 3.6}deg)` }}><div className="grid h-10 w-10 place-items-center rounded-full bg-[#17191a] text-xs font-semibold text-white">{percent}%</div></div><button onClick={() => setExpanded(isOpen ? null : cycle.id)} className="min-w-0 flex-1 truncate text-left text-lg font-semibold text-white">{cycle.name}</button><span className="hidden rounded-md border border-[#393c3d] px-2.5 py-1 text-xs text-[#9bb3c3] sm:inline">▢ {dateText(cycle.start_date)} – {dateText(cycle.end_date)}</span><button onClick={() => openEdit(cycle)} className="rounded-md px-2 py-1 text-sm text-[#aaa] hover:bg-white/10">Edit</button><button onClick={() => deleteItem(cycle)} aria-label={`Delete ${cycle.name}`} className="rounded-md px-2 py-1 text-sm text-[#aaa] hover:bg-rose-950 hover:text-rose-300">⋯</button></div>
          {isOpen ? <CycleChart cycle={cycle} progress={progress} mode={chartModes[cycle.id] || "Burn-down"} onModeChange={(mode) => setChartModes((current) => ({ ...current, [cycle.id]: mode }))}/> : null}
        </article>;
      })}{visible.length === 0 ? <div className="grid min-h-72 place-items-center text-center"><div><span className="text-3xl text-[#727779]">◷</span><p className="mt-3 text-sm text-[#bbb]">No {tab} cycles</p><button onClick={openCreate} className="mt-4 rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b]">Add cycle</button></div></div> : null}</div>
      {open ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="cycle-dialog-title" className="w-full max-w-lg rounded-xl border border-[#3a3c3d] bg-[#202223] p-5 shadow-2xl"><h2 id="cycle-dialog-title" className="text-lg font-semibold text-white">{editing ? "Edit cycle" : "Add cycle"}</h2><form onSubmit={saveItem} className="mt-4 space-y-3"><label className="block text-xs text-[#ccc]">Name<input autoFocus required maxLength={255} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Cycle name" className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label><label className="block text-xs text-[#ccc]">Description<textarea maxLength={10000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} rows={3} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label><div className="grid grid-cols-2 gap-3"><label className="block text-xs text-[#ccc]">Start date<input type="date" value={form.start_date} onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><label className="block text-xs text-[#ccc]">End date<input type="date" value={form.end_date} onChange={(event) => setForm((current) => ({ ...current, end_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label></div>{error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}<div className="flex justify-end gap-2 border-t border-[#333] pt-3"><button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-xs text-[#ccc] hover:bg-white/10">Cancel</button><button disabled={saving} className="rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b] disabled:opacity-60">{saving ? "Saving…" : editing ? "Save cycle" : "Create cycle"}</button></div></form></section></div> : null}
    </section>;
  }

  return <section className="mx-auto max-w-5xl p-6 text-[#e8e8e8] lg:p-8"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303233] pb-5"><div><h1 className="text-xl font-semibold text-white">Modules</h1><p className="mt-1 text-sm text-[#999]">Group related work into milestones.</p></div><button onClick={openCreate} className="rounded-md bg-[#168fc8] px-3.5 py-2 text-sm font-semibold text-[#07151b] hover:bg-[#36a7dd]">Add module</button></header>{error ? <p role="alert" className="mt-4 rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p> : null}{items.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map((item) => <div key={item.id} className="rounded-xl border border-[#333637] bg-[#202223] p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-medium text-white">{item.name}</h2><p className="mt-1 text-xs text-[#999]">{item.description || "No module description"}</p></div><span className="rounded-md border border-[#393b3c] px-2 py-1 text-[11px] capitalize text-[#bbb]">{(item.status || "backlog").replaceAll("_", " ")}</span></div><div className="mt-4 text-xs text-[#888]">{dateText(item.start_date)}{item.target_date ? ` – ${dateText(item.target_date)}` : ""}</div><div className="mt-4 flex justify-end gap-2 border-t border-[#333] pt-3"><button onClick={() => openEdit(item)} className="rounded px-2 py-1 text-xs text-[#aaa] hover:bg-white/10">Edit</button><button onClick={() => deleteItem(item)} className="rounded px-2 py-1 text-xs text-rose-300 hover:bg-rose-950/50">Delete</button></div></div>)}</div> : <div className="grid min-h-64 place-items-center text-center"><div><div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-[#333] bg-[#202020] text-xl text-[#aaa]">▦</div><p className="mt-3 text-sm font-medium text-[#ddd]">No modules yet</p><button onClick={openCreate} className="mt-4 rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b]">Add module</button></div></div>}{open ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"><section role="dialog" aria-modal="true" className="w-full max-w-lg rounded-xl border border-[#3a3c3d] bg-[#202223] p-5"><h2 className="text-lg font-semibold text-white">{editing ? "Edit module" : "Create module"}</h2><form onSubmit={saveItem} className="mt-4 space-y-3"><label className="block text-xs text-[#ccc]">Name<input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><label className="block text-xs text-[#ccc]">Description<textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} rows={3} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><div className="grid grid-cols-2 gap-3"><input aria-label="Start date" type="date" value={form.start_date} onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))} className="rounded-md border border-[#414344] bg-[#17191a] px-3 py-2 text-sm text-white"/><input aria-label="Target date" type="date" value={form.end_date} onChange={(event) => setForm((current) => ({ ...current, end_date: event.target.value }))} className="rounded-md border border-[#414344] bg-[#17191a] px-3 py-2 text-sm text-white"/></div><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))} className="w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2 text-sm text-white"><option value="backlog">Backlog</option><option value="in_progress">In progress</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select><div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-xs text-[#ccc]">Cancel</button><button disabled={saving} className="rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b]">{saving ? "Saving…" : editing ? "Save module" : "Create module"}</button></div></form></section></div> : null}</section>;
}
