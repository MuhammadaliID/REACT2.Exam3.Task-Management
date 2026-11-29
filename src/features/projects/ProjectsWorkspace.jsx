"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { projectApi, workspaceProjectsPath } from "./project-api";

const covers = [
  "radial-gradient(ellipse at 18% 82%, #143e46 0, transparent 38%), radial-gradient(ellipse at 83% 20%, #b85054 0, transparent 36%), linear-gradient(145deg, #111719, #263c41 47%, #131719)",
  "radial-gradient(ellipse at 75% 20%, #a05e37 0, transparent 38%), linear-gradient(145deg, #19262d, #2c3e48 50%, #17191c)",
  "radial-gradient(ellipse at 20% 20%, #5b4b79 0, transparent 38%), linear-gradient(145deg, #20232a, #363548 52%, #17191c)",
  "radial-gradient(ellipse at 80% 80%, #376e5b 0, transparent 38%), linear-gradient(145deg, #172329, #293c36 52%, #17191c)",
];

function Icon({ children }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]">{children}</svg>;
}

export default function ProjectsWorkspace({ slug }) {
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [form, setForm] = useState({ name: "", identifier: "", description: "", lead_id: "" });
  const path = useMemo(() => workspaceProjectsPath(slug), [slug]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([projectApi(path), projectApi(`/workspaces/${encodeURIComponent(slug)}/members`)]).then(([projectData, memberData]) => {
      if (cancelled) return;
      setProjects(Array.isArray(projectData) ? projectData : projectData?.items || []);
      setMembers(Array.isArray(memberData) ? memberData : memberData?.items || []);
    }).catch((err) => {
      if (!cancelled) setError(err.message || "Could not load projects.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [path, slug]);

  function updateName(name) {
    setForm((current) => ({ ...current, name, identifier: current.identifierTouched ? current.identifier : name.replace(/[^a-z\d]/gi, "").slice(0, 5).toUpperCase() || "PROJ" }));
  }

  async function createProject(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const project = await projectApi(path, { method: "POST", body: { name: form.name.trim(), identifier: form.identifier.trim().toUpperCase(), description: form.description.trim(), ...(form.lead_id ? { lead_id: form.lead_id } : {}) } });
      setProjects((current) => [project, ...current]);
      setOpen(false);
      setForm({ name: "", identifier: "", description: "", lead_id: "" });
    } catch (err) {
      setError(err.message || "Could not create project.");
    } finally {
      setSaving(false);
    }
  }

  const visibleProjects = projects.filter((project) => `${project.name} ${project.identifier} ${project.description || ""}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "oldest" ? new Date(a.created_at) - new Date(b.created_at) : new Date(b.created_at) - new Date(a.created_at));

  return <div className="min-h-screen bg-[#141414]">
    <header className="sticky top-0 z-10 flex min-h-12 items-center justify-between gap-4 border-b border-[#292929] bg-[#141414] px-6 py-2">
      <div className="flex items-center gap-3 text-[15px] font-semibold"><Icon><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M9 6V4h6v2M4 11h16"/></Icon><span>Projects</span></div>
      <div className="flex items-center gap-2">
        <label className="flex h-9 items-center gap-2 rounded-lg px-2 text-[#aaa] focus-within:bg-[#222]"><Icon><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></Icon><input aria-label="Search projects" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="" className="w-24 bg-transparent text-sm text-white outline-none placeholder:text-[#888] focus:w-40" /></label>
        <button onClick={() => setSort((value) => value === "newest" ? "oldest" : "newest")} className="flex h-9 items-center gap-2 rounded-lg border border-[#393939] px-3 text-sm text-[#e1e1e1] hover:bg-[#242424]"><Icon><path d="M4 17h7M4 12h10M4 7h13M19 4v16m-3-3 3 3 3-3"/></Icon><span className="max-sm:hidden">{sort === "newest" ? "Created date" : "Oldest first"}</span></button>
        <button aria-label="Filter projects" onClick={() => setQuery("")} className="grid h-9 w-9 place-items-center rounded-lg border border-[#393939] text-[#d1d1d1] hover:bg-[#242424]"><Icon><path d="M4 6h16M7 12h10m-7 6h4"/></Icon></button>
        <button onClick={() => { setError(""); setOpen(true); }} className="h-9 rounded-lg bg-[#168ac2] px-4 text-sm font-semibold text-[#07151b] transition hover:bg-[#36a4d8]">Add Project</button>
      </div>
    </header>

    <section className="p-7 lg:p-7">
      {error && !open ? <div role="alert" className="mb-5 max-w-xl rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</div> : null}
      {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2].map((item) => <div key={item} className="h-[308px] animate-pulse rounded-lg border border-[#303030] bg-[#1d1f20]" />)}</div> : visibleProjects.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,420px),462px))] gap-5">
        {visibleProjects.map((project, index) => {
          const lead = members.find((member) => (member.user?.id || member.user_id || member.id) === project.lead_id);
          const leadName = lead?.user?.display_name || lead?.display_name || lead?.user?.email || lead?.email;
          return <Link key={project.id} href={`/w/${slug}/p/${project.id}`} className="group overflow-hidden rounded-[10px] border border-[#303234] bg-[#1e2021] transition hover:border-[#4a4d4f] hover:bg-[#222425]">
            <div className="relative h-[136px] overflow-hidden" style={{ background: covers[index % covers.length] }}><div className="absolute inset-0 opacity-50" style={{ backgroundImage: "linear-gradient(145deg, transparent 42%, rgba(0,0,0,.35) 43%, transparent 48%), radial-gradient(ellipse at 68% 120%, rgba(7,17,18,.7), transparent 54%)" }}/><span className="absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-lg bg-[#181818]/90 text-xl shadow-lg">👇</span></div>
            <div className="px-[14px] pb-4 pt-3"><h2 className="truncate text-[17px] font-semibold text-[#f2f2f2]">{project.name}</h2><p className="mt-1 truncate text-sm text-[#d1d1d1]">{project.identifier}</p><div className="mt-4 flex items-center gap-2 text-sm text-[#b8cbd4]"><Icon><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="3"/><path d="M7 18c.8-2 2.5-3 5-3s4.2 1 5 3"/></Icon><span>{leadName || "No lead"}</span></div></div>
            <div className="border-t border-[#2b2d2e] px-[14px] py-3"><span className="inline-flex rounded-md bg-[#06391f] px-2 py-1 text-sm font-medium text-[#55df84]">Joined</span></div>
          </Link>;
        })}
      </div> : <div className="grid min-h-[55vh] place-items-center"><div className="max-w-md text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#202020] text-2xl text-[#a7a7a7]">▱</div><h2 className="mt-4 text-lg font-semibold text-white">{query ? "No matching projects" : "No projects yet"}</h2><p className="mt-2 text-sm text-[#999]">{query ? "Try another search." : "Add a project to start organizing your work."}</p>{!query ? <button onClick={() => setOpen(true)} className="mt-5 rounded-lg bg-[#168ac2] px-4 py-2.5 text-sm font-semibold text-[#07151b] hover:bg-[#36a4d8]">Add Project</button> : null}</div></div>}
    </section>

    {open ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="create-project-title" className="w-full max-w-xl overflow-hidden rounded-xl border border-[#393939] bg-[#202020] shadow-2xl"><div className="flex items-start justify-between border-b border-[#333] px-6 py-5"><div><h2 id="create-project-title" className="text-lg font-semibold text-white">Add project</h2><p className="mt-1 text-sm text-[#a1a1a1]">Create a project in this workspace.</p></div><button aria-label="Close" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-xl text-[#aaa] hover:bg-white/10">×</button></div>
      <form onSubmit={createProject} className="space-y-4 px-6 py-5"><label className="block text-sm font-medium text-[#dedede]">Project name<input autoFocus required maxLength={100} value={form.name} onChange={(event) => updateName(event.target.value)} placeholder="e.g. Mobile app" className="mt-2 w-full rounded-lg border border-[#414141] bg-[#171717] px-3 py-2.5 text-sm text-white outline-none placeholder:text-[#737373] focus:border-sky-500"/></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-[#dedede]">Identifier<input required maxLength={10} pattern="[A-Za-z0-9]+" value={form.identifier} onChange={(event) => setForm((current) => ({ ...current, identifier: event.target.value.toUpperCase(), identifierTouched: true }))} placeholder="APP" className="mt-2 w-full rounded-lg border border-[#414141] bg-[#171717] px-3 py-2.5 text-sm uppercase text-white outline-none focus:border-sky-500"/><span className="mt-1 block text-xs font-normal text-[#858585]">Up to 10 letters or numbers</span></label><label className="block text-sm font-medium text-[#dedede]">Lead<select value={form.lead_id} onChange={(event) => setForm((current) => ({ ...current, lead_id: event.target.value }))} className="mt-2 w-full rounded-lg border border-[#414141] bg-[#171717] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"><option value="">No lead</option>{members.map((member) => <option key={member.user?.id || member.user_id || member.id} value={member.user?.id || member.user_id || member.id}>{member.user?.display_name || member.display_name || member.user?.email || member.email || "Workspace member"}</option>)}</select></label></div><label className="block text-sm font-medium text-[#dedede]">Description<textarea maxLength={500} rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Add a short description" className="mt-2 w-full resize-none rounded-lg border border-[#414141] bg-[#171717] px-3 py-2.5 text-sm text-white outline-none placeholder:text-[#737373] focus:border-sky-500"/></label>{error ? <p role="alert" className="rounded-lg border border-rose-900 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">{error}</p> : null}<div className="flex justify-end gap-2 border-t border-[#333] pt-4"><button type="button" onClick={() => setOpen(false)} className="rounded-lg px-4 py-2.5 text-sm text-[#ddd] hover:bg-white/10">Cancel</button><button disabled={saving} className="rounded-lg bg-[#168ac2] px-4 py-2.5 text-sm font-semibold text-[#07151b] hover:bg-[#36a4d8] disabled:opacity-60">{saving ? "Creating…" : "Create project"}</button></div></form>
    </section></div> : null}
  </div>;
}
