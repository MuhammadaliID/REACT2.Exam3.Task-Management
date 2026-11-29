"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { projectApi, projectPath } from "./project-api";

const statuses = ["backlog", "in_progress", "paused", "completed", "cancelled"];
const statusLabels = { backlog: "Backlog", in_progress: "In progress", paused: "Paused", completed: "Completed", cancelled: "Cancelled" };
const dateValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";
const dateText = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";

function Progress({ value = 0 }) {
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#30bf76 ${value * 3.6}deg, #36393a ${value * 3.6}deg)` }}><span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#17191a] text-[10px] font-semibold text-white">{value}%</span></span>;
}

export default function ProjectModules({ slug, projectId }) {
  const base = useMemo(() => projectPath(slug, projectId), [slug, projectId]);
  const [modules, setModules] = useState([]);
  const [details, setDetails] = useState({});
  const [members, setMembers] = useState([]);
  const [issuesByModule, setIssuesByModule] = useState({});
  const [allIssues, setAllIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [view, setView] = useState("list");
  const [expanded, setExpanded] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [selectedIssues, setSelectedIssues] = useState([]);
  const [form, setForm] = useState({ name: "", description: "", status: "backlog", lead_id: "", start_date: "", target_date: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [moduleData, memberData] = await Promise.all([projectApi(`${base}/modules`), projectApi(`${base}/members`)]);
      const moduleList = Array.isArray(moduleData) ? moduleData : moduleData?.items || [];
      const memberList = Array.isArray(memberData) ? memberData : memberData?.items || [];
      const moduleDetails = await Promise.all(moduleList.map((module) => projectApi(`${base}/modules/${module.id}`).catch(() => null)));
      setModules(moduleList);
      setMembers(memberList);
      setDetails(Object.fromEntries(moduleList.map((module, index) => [module.id, moduleDetails[index]])));
    } catch (err) {
      setError(err.message || "Could not load modules.");
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => { Promise.resolve().then(load); }, [load]);

  function createModule() {
    setForm({ name: "", description: "", status: "backlog", lead_id: "", start_date: "", target_date: "" });
    setDialog({ type: "edit", module: null });
    setError("");
  }

  function editModule(module) {
    setForm({ name: module.name || "", description: module.description || "", status: module.status || "backlog", lead_id: module.lead_id || "", start_date: dateValue(module.start_date), target_date: dateValue(module.target_date) });
    setDialog({ type: "edit", module });
    setError("");
  }

  async function saveModule(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = { name: form.name.trim(), description: form.description.trim(), status: form.status, lead_id: form.lead_id || null, start_date: form.start_date ? new Date(`${form.start_date}T00:00:00.000Z`).toISOString() : null, target_date: form.target_date ? new Date(`${form.target_date}T00:00:00.000Z`).toISOString() : null };
    try {
      if (dialog.module) await projectApi(`${base}/modules/${dialog.module.id}`, { method: "PATCH", body });
      else await projectApi(`${base}/modules`, { method: "POST", body });
      setDialog(null);
      await load();
    } catch (err) {
      setError(err.message || "Could not save module.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteModule(module) {
    if (!window.confirm(`Delete module “${module.name}”? Its work items will remain in the project.`)) return;
    try {
      await projectApi(`${base}/modules/${module.id}`, { method: "DELETE" });
      setExpanded(null);
      await load();
    } catch (err) {
      setError(err.message || "Could not delete module.");
    }
  }

  async function changeStatus(module, status) {
    try {
      await projectApi(`${base}/modules/${module.id}`, { method: "PATCH", body: { status } });
      await load();
    } catch (err) {
      setError(err.message || "Could not update module status.");
    }
  }

  async function toggleModule(module) {
    const next = expanded === module.id ? null : module.id;
    setExpanded(next);
    if (!next || issuesByModule[module.id]) return;
    try {
      const response = await projectApi(`${base}/issues?module=${module.id}&limit=100&sort_by=created_at&order=desc`);
      setIssuesByModule((current) => ({ ...current, [module.id]: response?.data || response?.items || [] }));
    } catch (err) {
      setError(err.message || "Could not load module work items.");
    }
  }

  async function openAssign(module) {
    setSelectedIssues([]);
    setDialog({ type: "assign", module });
    setError("");
    if (allIssues.length) return;
    try {
      const response = await projectApi(`${base}/issues?limit=100&sort_by=created_at&order=desc`);
      setAllIssues(response?.data || response?.items || []);
    } catch (err) {
      setError(err.message || "Could not load work items.");
    }
  }

  async function assignIssues(event) {
    event.preventDefault();
    if (!dialog?.module || !selectedIssues.length) return;
    setSaving(true);
    try {
      await projectApi(`${base}/modules/${dialog.module.id}/issues`, { method: "POST", body: { issue_ids: selectedIssues } });
      const response = await projectApi(`${base}/issues?module=${dialog.module.id}&limit=100&sort_by=created_at&order=desc`);
      setIssuesByModule((current) => ({ ...current, [dialog.module.id]: response?.data || response?.items || [] }));
      setDialog(null);
      await load();
    } catch (err) {
      setError(err.message || "Could not add work items to module.");
    } finally {
      setSaving(false);
    }
  }

  async function removeIssue(module, issue) {
    try {
      await projectApi(`${base}/modules/${module.id}/issues/${issue.id}`, { method: "DELETE" });
      setIssuesByModule((current) => ({ ...current, [module.id]: (current[module.id] || []).filter((item) => item.id !== issue.id) }));
      await load();
    } catch (err) {
      setError(err.message || "Could not remove work item from module.");
    }
  }

  const visibleModules = modules.filter((module) => (statusFilter === "all" || module.status === statusFilter) && `${module.name} ${module.description || ""}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sortBy === "newest" ? new Date(b.created_at) - new Date(a.created_at) : a.name.localeCompare(b.name));

  return <section className="min-h-[calc(100vh-48px)] bg-[#17191a] text-[#e8e8e8]">
    <header className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b border-[#2b2d2e] px-6 py-2"><div className="flex items-center gap-3"><h1 className="flex items-center gap-2 text-sm font-semibold text-white"><span>▦</span>Modules</h1><span className="rounded bg-[#252728] px-2 py-0.5 text-xs text-[#bbb]">{visibleModules.length}</span><label className="flex items-center gap-2 text-[#999]"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules" className="w-32 bg-transparent text-xs text-white outline-none placeholder:text-[#777] focus:w-48"/></label></div><div className="flex items-center gap-2"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-8 rounded-md border border-[#393c3d] bg-[#202223] px-2 text-xs text-[#ddd]"><option value="all">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="h-8 rounded-md border border-[#393c3d] bg-[#202223] px-2 text-xs text-[#ddd]"><option value="name">Name</option><option value="newest">Created date</option></select><button onClick={() => setView(view === "list" ? "grid" : "list")} className="h-8 rounded-md border border-[#393c3d] px-2.5 text-xs text-[#ddd] hover:bg-[#292b2c]">{view === "list" ? "Grid" : "List"}</button><button onClick={createModule} className="h-8 rounded-md bg-[#168fc8] px-3.5 text-xs font-semibold text-[#07151b] hover:bg-[#36a7dd]">Add Module</button></div></header>
    {error ? <p role="alert" className="mx-6 mt-4 rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p> : null}
    {loading ? <div className="grid min-h-64 place-items-center text-sm text-[#999]">Loading modules…</div> : visibleModules.length === 0 ? <div className="grid min-h-72 place-items-center text-center"><div><Progress value={0}/><p className="mt-3 text-sm text-[#bbb]">{search || statusFilter !== "all" ? "No matching modules" : "No modules yet"}</p><button onClick={createModule} className="mt-4 rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b]">Add Module</button></div></div> : <div className={view === "grid" ? "grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3" : "divide-y divide-[#2c2e2f]"}>{visibleModules.map((module) => {
      const progress = details[module.id]?.progress || {};
      const percent = progress.completion_percentage || 0;
      const lead = members.find((member) => (member.user?.id || member.user_id || member.id) === module.lead_id);
      const leadUser = lead?.user || lead;
      const workItems = issuesByModule[module.id] || [];
      const isExpanded = expanded === module.id;
      return <article key={module.id} className={view === "grid" ? "overflow-hidden rounded-xl border border-[#323536] bg-[#1d1f20]" : "border-b border-[#2c2e2f]"}>
        <div className="flex min-h-[54px] items-center gap-3 px-5 py-2.5"><button onClick={() => toggleModule(module)} aria-label={isExpanded ? "Collapse module" : "Expand module"} className="text-[#888] hover:text-white">{isExpanded ? "⌄" : "›"}</button><Progress value={percent}/><button onClick={() => toggleModule(module)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-[#f0f0f0] hover:text-sky-300">{module.name}</button><span className="hidden rounded-md border border-[#353839] px-2 py-1 text-[11px] text-[#a9bdca] md:inline">{dateText(module.start_date)} – {dateText(module.target_date)}</span><select aria-label={`Status for ${module.name}`} value={module.status} onChange={(event) => changeStatus(module, event.target.value)} className="max-w-32 rounded-md border border-[#353839] bg-[#202223] px-2 py-1.5 text-[11px] capitalize text-[#ddd]">{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select><span title={leadUser?.display_name || leadUser?.email || "No lead"} className="grid h-7 w-7 place-items-center rounded-full bg-[#633c56] text-[10px] font-semibold text-white">{leadUser ? (leadUser.display_name || leadUser.email || "?")[0].toUpperCase() : "—"}</span><button onClick={() => editModule(module)} className="rounded p-1.5 text-xs text-[#999] hover:bg-white/10 hover:text-white">Edit</button><button onClick={() => deleteModule(module)} aria-label={`Delete ${module.name}`} className="rounded p-1.5 text-xs text-[#999] hover:bg-rose-950 hover:text-rose-300">Delete</button></div>
        {isExpanded ? <div className="border-t border-[#2c2e2f] bg-[#191b1c] px-5 py-4"><div className="flex items-center justify-between"><div><p className="text-xs text-[#aaa]">{module.description || "No description"}</p><p className="mt-2 text-xs text-[#85898b]">{progress.total || 0} work items · {progress.completed || 0} completed · {leadUser?.display_name || leadUser?.email || "No lead"}</p></div><button onClick={() => openAssign(module)} className="rounded-md border border-[#414445] px-3 py-1.5 text-xs text-[#ddd] hover:bg-white/[0.06]">Add work items</button></div><div className="mt-3 divide-y divide-[#2b2d2e]">{workItems.map((issue) => <div key={issue.id} className="flex items-center gap-3 py-2 text-xs"><span className="text-[#86b6e0]">{issue.sequence_id ? `${issue.sequence_id}` : "WI"}</span><span className="min-w-0 flex-1 truncate text-[#e5e5e5]">{issue.title}</span><span className="text-[#999]">{statuses.includes(issue.status) ? statusLabels[issue.status] : issue.priority}</span><button onClick={() => removeIssue(module, issue)} className="rounded px-2 py-1 text-[#999] hover:bg-rose-950 hover:text-rose-300">Remove</button></div>)}{workItems.length === 0 ? <p className="py-4 text-xs text-[#777]">No work items in this module yet.</p> : null}</div></div> : null}
      </article>;
    })}</div>}

    {dialog?.type === "edit" ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}><section role="dialog" aria-modal="true" aria-labelledby="module-dialog-title" className="w-full max-w-xl rounded-xl border border-[#3a3c3d] bg-[#202223] p-5 shadow-2xl"><h2 id="module-dialog-title" className="text-lg font-semibold text-white">{dialog.module ? "Edit module" : "Add module"}</h2><form onSubmit={saveModule} className="mt-4 space-y-3"><label className="block text-xs text-[#ccc]">Name<input required maxLength={255} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label><label className="block text-xs text-[#ccc]">Description<textarea maxLength={10000} rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs text-[#ccc]">Status<select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white">{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label><label className="block text-xs text-[#ccc]">Lead<select value={form.lead_id} onChange={(event) => setForm((current) => ({ ...current, lead_id: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"><option value="">No lead</option>{members.map((member) => { const person = member.user || member; const id = person.id || member.user_id; return <option key={id} value={id}>{person.display_name || person.email || "Project member"}</option>; })}</select></label><label className="block text-xs text-[#ccc]">Start date<input type="date" value={form.start_date} onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><label className="block text-xs text-[#ccc]">Target date<input type="date" value={form.target_date} onChange={(event) => setForm((current) => ({ ...current, target_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label></div>{error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}<div className="flex justify-end gap-2 border-t border-[#333] pt-3"><button type="button" onClick={() => setDialog(null)} className="rounded-md px-3 py-2 text-xs text-[#ccc] hover:bg-white/10">Cancel</button><button disabled={saving} className="rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b] disabled:opacity-60">{saving ? "Saving…" : dialog.module ? "Save module" : "Create module"}</button></div></form></section></div> : null}

    {dialog?.type === "assign" ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}><section role="dialog" aria-modal="true" aria-labelledby="assign-dialog-title" className="w-full max-w-xl rounded-xl border border-[#3a3c3d] bg-[#202223] p-5 shadow-2xl"><h2 id="assign-dialog-title" className="text-lg font-semibold text-white">Add work items to {dialog.module.name}</h2><form onSubmit={assignIssues} className="mt-4"><div className="max-h-[55vh] space-y-1 overflow-y-auto">{allIssues.filter((issue) => !(issuesByModule[dialog.module.id] || []).some((current) => current.id === issue.id)).map((issue) => <label key={issue.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-white/[0.05]"><input type="checkbox" checked={selectedIssues.includes(issue.id)} onChange={() => setSelectedIssues((current) => current.includes(issue.id) ? current.filter((id) => id !== issue.id) : [...current, issue.id])}/><span className="text-xs text-[#86b6e0]">{issue.sequence_id}</span><span className="min-w-0 flex-1 truncate text-sm text-[#ddd]">{issue.title}</span><span className="text-xs capitalize text-[#999]">{issue.priority}</span></label>)}</div>{allIssues.length === 0 ? <p className="py-8 text-center text-sm text-[#999]">This project has no work items yet.</p> : null}<div className="mt-4 flex justify-end gap-2 border-t border-[#333] pt-3"><button type="button" onClick={() => setDialog(null)} className="rounded-md px-3 py-2 text-xs text-[#ccc]">Cancel</button><button disabled={saving || selectedIssues.length === 0} className="rounded-md bg-[#168fc8] px-3 py-2 text-xs font-semibold text-[#07151b] disabled:opacity-50">{saving ? "Adding…" : `Add ${selectedIssues.length || ""} work items`}</button></div></form></section></div> : null}
  </section>;
}
