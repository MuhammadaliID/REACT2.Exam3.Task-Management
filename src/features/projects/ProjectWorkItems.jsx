"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { projectApi, projectPath } from "./project-api";

const priorities = ["urgent", "high", "medium", "low", "none"];
const priorityText = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low", none: "None" };
const priorityColors = { urgent: "#f04444", high: "#f48a35", medium: "#e9c84a", low: "#68a9ed", none: "#777" };

function dateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export default function ProjectWorkItems({ slug, projectId }) {
  const base = useMemo(() => projectPath(slug, projectId), [slug, projectId]);
  const [project, setProject] = useState(null);
  const [states, setStates] = useState([]);
  const [issues, setIssues] = useState([]);
  const [members, setMembers] = useState([]);
  const [labels, setLabels] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("board");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", state_id: "", priority: "none", assignee_ids: [], label_ids: [], start_date: "", due_date: "", estimate_points: "", parent_id: "", cycle_id: "", module_id: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [projectData, stateData, issueData, memberData, labelData, cycleData, moduleData] = await Promise.all([
        projectApi(base), projectApi(`${base}/states`), projectApi(`${base}/issues?group_by=state&sort_by=sort_order&order=asc`),
        projectApi(`/workspaces/${encodeURIComponent(slug)}/members`), projectApi(`${base}/labels`), projectApi(`${base}/cycles`), projectApi(`${base}/modules`),
      ]);
      setProject(projectData);
      setStates(Array.isArray(stateData) ? stateData : stateData?.items || []);
      setIssues(Array.isArray(issueData) ? issueData : issueData?.groups ? issueData.groups.flatMap((group) => group.issues || []) : issueData?.data || issueData?.items || []);
      setMembers(Array.isArray(memberData) ? memberData : memberData?.items || []);
      setLabels(Array.isArray(labelData) ? labelData : labelData?.items || []);
      setCycles(Array.isArray(cycleData) ? cycleData : cycleData?.items || []);
      setModules(Array.isArray(moduleData) ? moduleData : moduleData?.items || []);
    } catch (err) {
      setError(err.message || "Could not load work items.");
    } finally {
      setLoading(false);
    }
  }, [base, slug]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => active && load());
    return () => { active = false; };
  }, [load]);

  const openCreate = useCallback((stateId) => {
    setEditing(null);
    setForm({ title: "", description: "", state_id: stateId || states[0]?.id || "", priority: "none", assignee_ids: [], label_ids: [], start_date: "", due_date: "", estimate_points: "", parent_id: "", cycle_id: "", module_id: "" });
    setError("");
    setModal(true);
  }, [states]);

  useEffect(() => {
    if (loading || !states.length || typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("create") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    const timer = window.setTimeout(() => openCreate(), 0);
    return () => window.clearTimeout(timer);
  }, [loading, states, openCreate]);

  function openEdit(issue) {
    setEditing(issue);
    setForm({ title: issue.title || "", description: issue.description || "", state_id: issue.state_id, priority: issue.priority || "none", assignee_ids: (issue.assignees || []).map((item) => item.user_id), label_ids: (issue.labels || []).map((item) => item.label_id || item.label?.id).filter(Boolean), start_date: dateValue(issue.start_date), due_date: dateValue(issue.due_date), estimate_points: issue.estimate_points ?? "", parent_id: issue.parent_id || "", cycle_id: issue.cycle_id || "", module_id: (issue.modules || []).map((item) => item.module_id || item.module?.id)[0] || "" });
    setError("");
    setModal(true);
  }

  async function saveIssue(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      title: form.title.trim(), description: form.description.trim(), state_id: form.state_id, priority: form.priority,
      start_date: form.start_date ? new Date(`${form.start_date}T00:00:00.000Z`).toISOString() : null,
      due_date: form.due_date ? new Date(`${form.due_date}T00:00:00.000Z`).toISOString() : null,
      parent_id: form.parent_id || null,
      estimate_points: form.estimate_points === "" ? null : Number(form.estimate_points),
    };
    try {
      let issue;
      if (editing) {
        issue = await projectApi(`${base}/issues/${editing.id}`, { method: "PATCH", body });
        const oldAssignees = (editing.assignees || []).map((item) => item.user_id);
        const oldLabels = (editing.labels || []).map((item) => item.label_id || item.label?.id).filter(Boolean);
        const oldModules = (editing.modules || []).map((item) => item.module_id || item.module?.id).filter(Boolean);
        await Promise.all([
          ...form.assignee_ids.filter((id) => !oldAssignees.includes(id)).map((user_id) => projectApi(`${base}/issues/${issue.id}/assignees`, { method: "POST", body: { user_id } })),
          ...oldAssignees.filter((id) => !form.assignee_ids.includes(id)).map((id) => projectApi(`${base}/issues/${issue.id}/assignees/${id}`, { method: "DELETE" })),
          ...form.label_ids.filter((id) => !oldLabels.includes(id)).map((label_id) => projectApi(`${base}/issues/${issue.id}/labels`, { method: "POST", body: { label_id } })),
          ...oldLabels.filter((id) => !form.label_ids.includes(id)).map((id) => projectApi(`${base}/issues/${issue.id}/labels/${id}`, { method: "DELETE" })),
        ]);
        if (editing.cycle_id !== form.cycle_id) {
          if (editing.cycle_id) await projectApi(`${base}/cycles/${editing.cycle_id}/issues/${issue.id}`, { method: "DELETE" });
          if (form.cycle_id) await projectApi(`${base}/cycles/${form.cycle_id}/issues`, { method: "POST", body: { issue_ids: [issue.id] } });
        }
        await Promise.all([
          ...(form.module_id && !oldModules.includes(form.module_id) ? [projectApi(`${base}/modules/${form.module_id}/issues`, { method: "POST", body: { issue_ids: [issue.id] } })] : []),
          ...oldModules.filter((id) => id !== form.module_id).map((id) => projectApi(`${base}/modules/${id}/issues/${issue.id}`, { method: "DELETE" })),
        ]);
      } else {
        issue = await projectApi(`${base}/issues`, { method: "POST", body: { ...body, assignee_ids: form.assignee_ids, label_ids: form.label_ids } });
        setEditing(issue);
        if (form.cycle_id) await projectApi(`${base}/cycles/${form.cycle_id}/issues`, { method: "POST", body: { issue_ids: [issue.id] } });
        if (form.module_id) await projectApi(`${base}/modules/${form.module_id}/issues`, { method: "POST", body: { issue_ids: [issue.id] } });
      }
      setModal(false);
      await load();
    } catch (err) {
      setError(err.message || "Could not save work item.");
    } finally {
      setSaving(false);
    }
  }

  async function moveIssue(issue, stateId) {
    if (issue.state_id === stateId) return;
    setIssues((current) => current.map((item) => item.id === issue.id ? { ...item, state_id: stateId } : item));
    try {
      const updated = await projectApi(`${base}/issues/${issue.id}`, { method: "PATCH", body: { state_id: stateId } });
      setIssues((current) => current.map((item) => item.id === issue.id ? { ...item, ...updated } : item));
    } catch (err) {
      setError(err.message || "Could not move work item.");
      load();
    }
  }

  async function deleteIssue(issue = editing) {
    if (!issue || !window.confirm(`Delete ${project?.identifier}-${issue.sequence_id}?`)) return;
    setSaving(true);
    try {
      await projectApi(`${base}/issues/${issue.id}`, { method: "DELETE" });
      setIssues((current) => current.filter((item) => item.id !== issue.id));
      setModal(false);
    } catch (err) {
      setError(err.message || "Could not delete work item.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = issues.filter((issue) => `${issue.title} ${project?.identifier}-${issue.sequence_id} ${issue.description || ""}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="flex min-h-[calc(100vh-48px)] flex-col bg-[#17191a] text-[#e8e8e8]">
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b border-[#2b2d2e] px-5 py-2">
      <div className="flex items-center gap-3"><h1 className="flex items-center gap-2 text-sm font-semibold"><span>▧</span>Work items</h1><span className="rounded bg-[#123b4c] px-2 py-0.5 text-xs text-[#66c5ed]">{filtered.length}</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search work items" className="ml-2 w-40 rounded-md border border-[#343638] bg-[#202223] px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-[#818181] focus:border-sky-600"/></div>
      <div className="flex items-center gap-2"><button onClick={() => setView(view === "board" ? "list" : "board")} className="rounded-md border border-[#393b3c] px-3 py-1.5 text-xs text-[#ddd] hover:bg-[#282a2b]">{view === "board" ? "List view" : "Board view"}</button><button onClick={load} className="rounded-md border border-[#393b3c] px-3 py-1.5 text-xs text-[#ddd] hover:bg-[#282a2b]">Refresh</button><button onClick={() => openCreate()} className="rounded-md bg-[#158ec7] px-3.5 py-2 text-xs font-semibold text-[#07151b] hover:bg-[#36a7dd]">Add work item</button></div>
    </div>
    {error && !modal ? <div role="alert" className="mx-5 mt-4 rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-2.5 text-sm text-rose-200">{error}</div> : null}
    {loading ? <div className="grid flex-1 place-items-center text-sm text-[#999]">Loading work items…</div> : view === "board" ? <div className="flex flex-1 gap-3 overflow-x-auto p-3">{states.map((state) => {
      const cards = filtered.filter((issue) => issue.state_id === state.id);
      return <section key={state.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const issue = issues.find((item) => item.id === event.dataTransfer.getData("text/plain")); if (issue) moveIssue(issue, state.id); }} className="flex min-h-[calc(100vh-120px)] w-[min(330px,84vw)] shrink-0 flex-col rounded-md bg-[#191b1c]">
        <header className="sticky top-0 z-[1] flex items-center justify-between border-b border-[#292b2c] px-3 py-3"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: state.color || "#777" }}/><h2 className="text-sm font-semibold">{state.name}</h2><span className="text-xs text-[#8d8d8d]">{cards.length}</span></div><button aria-label={`Add work item to ${state.name}`} onClick={() => openCreate(state.id)} className="rounded p-1 text-lg leading-none text-[#999] hover:bg-white/10 hover:text-white">+</button></header>
        <div className="flex flex-1 flex-col gap-2 p-2">{cards.map((issue) => <article key={issue.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", issue.id)} onClick={() => openEdit(issue)} className="group relative cursor-grab rounded-xl border border-[#343637] bg-[#202223] p-3 transition hover:border-[#4a4c4d] hover:bg-[#252728] active:cursor-grabbing"><button type="button" title="Delete work item" aria-label={`Delete ${project?.identifier}-${issue.sequence_id}`} onClick={(event) => { event.stopPropagation(); deleteIssue(issue); }} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md text-[#888] opacity-60 transition hover:bg-rose-950 hover:text-rose-300 group-hover:opacity-100 focus:opacity-100"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button><div className="text-xs text-[#8eb8e6]">{project?.identifier}-{issue.sequence_id}</div><h3 className="mt-2 pr-6 text-[13px] font-medium leading-5 text-[#f1f1f1]">{issue.title}</h3><div className="mt-3 flex flex-wrap items-center gap-1.5"><span className="rounded-md border border-[#353738] px-2 py-1 text-[11px] text-[#c9c9c9]">{state.name}</span><span className="flex items-center gap-1 rounded-md border border-[#353738] px-2 py-1 text-[11px] text-[#c9c9c9]"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: priorityColors[issue.priority] }}/>{priorityText[issue.priority] || "None"}</span>{(issue.assignees || []).slice(0, 2).map((assignee) => <span title={assignee.user?.display_name || assignee.user?.email} key={assignee.user_id} className="grid h-6 w-6 place-items-center rounded-full bg-[#514047] text-[10px]">{(assignee.user?.display_name || assignee.user?.email || "?")[0].toUpperCase()}</span>)}{issue.estimate_points != null ? <span className="rounded-md border border-[#353738] px-2 py-1 text-[11px] text-[#aaa]">{issue.estimate_points} pts</span> : null}</div></article>)}<button onClick={() => openCreate(state.id)} className="flex items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-[#aaa] hover:bg-white/[0.04] hover:text-white">＋ New work item</button></div>
      </section>;
    })}</div> : <div className="flex-1 overflow-auto p-5"><table className="w-full border-collapse text-left text-sm"><thead className="text-xs text-[#999]"><tr className="border-b border-[#333]"><th className="p-3">ID</th><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Priority</th><th className="p-3">Due date</th></tr></thead><tbody>{filtered.map((issue) => <tr key={issue.id} onClick={() => openEdit(issue)} className="cursor-pointer border-b border-[#292b2c] hover:bg-white/[0.04]"><td className="p-3 text-[#8eb8e6]">{project?.identifier}-{issue.sequence_id}</td><td className="p-3 text-white">{issue.title}</td><td className="p-3">{states.find((item) => item.id === issue.state_id)?.name}</td><td className="p-3 capitalize">{issue.priority}</td><td className="p-3 text-[#aaa]">{issue.due_date ? new Date(issue.due_date).toLocaleDateString() : "—"}</td></tr>)}</tbody></table></div>}

    {modal ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(false); }}><section role="dialog" aria-modal="true" aria-labelledby="work-item-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#3a3c3d] bg-[#202223] shadow-2xl"><header className="flex items-center justify-between border-b border-[#353738] px-5 py-4"><div><h2 id="work-item-title" className="font-semibold text-white">{editing ? `Edit ${project?.identifier}-${editing.sequence_id}` : "Add work item"}</h2><p className="mt-1 text-xs text-[#999]">Set the details, status and assignees.</p></div><button onClick={() => setModal(false)} aria-label="Close" className="rounded px-2 py-1 text-xl text-[#aaa] hover:bg-white/10">×</button></header>
      <form onSubmit={saveIssue} className="space-y-4 p-5"><label className="block text-xs font-medium text-[#c9c9c9]">Title<input autoFocus required maxLength={500} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="What needs to be done?" className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label><label className="block text-xs font-medium text-[#c9c9c9]">Description<textarea rows={4} maxLength={50000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Add details" className="mt-1.5 w-full resize-y rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"/></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-[#c9c9c9]">Status<select required value={form.state_id} onChange={(event) => setForm((current) => ({ ...current, state_id: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white">{states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}</select></label><label className="text-xs font-medium text-[#c9c9c9]">Priority<select value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm capitalize text-white">{priorities.map((item) => <option key={item} value={item}>{priorityText[item]}</option>)}</select></label>
      <label className="text-xs font-medium text-[#c9c9c9]">Assignees<select multiple value={form.assignee_ids} onChange={(event) => setForm((current) => ({ ...current, assignee_ids: Array.from(event.target.selectedOptions, (option) => option.value) }))} className="mt-1.5 min-h-24 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2 text-sm text-white">{members.map((member) => { const person = member.user || member; const id = person.id || member.user_id; return <option key={id} value={id}>{person.display_name || person.email}</option>; })}</select><span className="mt-1 block text-[11px] text-[#888]">Use Ctrl or Cmd to select more than one.</span></label>
      <label className="text-xs font-medium text-[#c9c9c9]">Labels<select multiple value={form.label_ids} onChange={(event) => setForm((current) => ({ ...current, label_ids: Array.from(event.target.selectedOptions, (option) => option.value) }))} className="mt-1.5 min-h-24 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2 text-sm text-white">{labels.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}</select><span className="mt-1 block text-[11px] text-[#888]">Use Ctrl or Cmd to select more than one.</span></label>
      <label className="text-xs font-medium text-[#c9c9c9]">Start date<input type="date" value={form.start_date} onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><label className="text-xs font-medium text-[#c9c9c9]">Due date<input type="date" value={form.due_date} onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label>
      <label className="text-xs font-medium text-[#c9c9c9]">Estimate (points)<input type="number" min="0" step="0.5" value={form.estimate_points} onChange={(event) => setForm((current) => ({ ...current, estimate_points: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"/></label><label className="text-xs font-medium text-[#c9c9c9]">Parent work item<select value={form.parent_id} onChange={(event) => setForm((current) => ({ ...current, parent_id: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"><option value="">No parent</option>{issues.filter((item) => !item.parent_id && item.id !== editing?.id).map((item) => <option key={item.id} value={item.id}>{project?.identifier}-{item.sequence_id}: {item.title}</option>)}</select></label>
      <label className="text-xs font-medium text-[#c9c9c9]">Cycle<select value={form.cycle_id} onChange={(event) => setForm((current) => ({ ...current, cycle_id: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"><option value="">No cycle</option>{cycles.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}</select></label><label className="text-xs font-medium text-[#c9c9c9]">Module<select value={form.module_id} onChange={(event) => setForm((current) => ({ ...current, module_id: event.target.value }))} className="mt-1.5 w-full rounded-md border border-[#414344] bg-[#17191a] px-3 py-2.5 text-sm text-white"><option value="">No module</option>{modules.map((module) => <option key={module.id} value={module.id}>{module.name}</option>)}</select></label></div>
      {error ? <p role="alert" className="rounded-md border border-rose-900 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">{error}</p> : null}<footer className="flex items-center justify-between border-t border-[#353738] pt-4"><div>{editing ? <button type="button" disabled={saving} onClick={deleteIssue} className="rounded-md px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/60">Delete</button> : null}</div><div className="flex gap-2"><button type="button" onClick={() => setModal(false)} className="rounded-md px-3 py-2 text-xs text-[#ccc] hover:bg-white/10">Cancel</button><button disabled={saving} className="rounded-md bg-[#168fc8] px-4 py-2 text-xs font-semibold text-[#07151b] hover:bg-[#36a7dd] disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Create work item"}</button></div></footer></form>
    </section></div> : null}
  </div>;
}
