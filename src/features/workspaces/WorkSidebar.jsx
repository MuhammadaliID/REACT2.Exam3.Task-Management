"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const iconPaths = {
  projects: <><rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V4h8v2M3 11h18"/></>,
  items: <><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></>,
  cycles: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  modules: <><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></>,
};

function Icon({ name }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] shrink-0">{iconPaths[name]}</svg>;
}

export default function WorkSidebar({ slug, projects = [], user }) {
  const pathname = usePathname() || "";
  const base = `/w/${slug}`;
  const activeProject = projects.find((project) => pathname.startsWith(`${base}/p/${project.id}`));
  function navLink(item, active) {
    return <Link key={item.name} href={item.href} className={`flex h-10 items-center gap-3 rounded-lg px-2.5 text-[15px] font-medium transition ${active ? "bg-[#2b2b2b] text-[#f4f4f4]" : "text-[#c5c5c7] hover:bg-white/[0.06] hover:text-white"}`}><Icon name={item.icon}/>{item.name}</Link>;
  }

  return <aside className="flex h-screen w-[318px] shrink-0 flex-col border-r border-[#262626] bg-[#141414] px-5 py-3 max-lg:w-[250px] max-sm:w-[76px] max-sm:px-3">
    <div className="flex h-8 items-center justify-between px-1">
      <Link href={`${base}/projects`} className="text-[20px] font-semibold tracking-tight text-[#ededed] max-sm:hidden">Work</Link>
      <span className="hidden text-lg font-semibold text-white max-sm:block">W</span>
      <div className="flex items-center gap-4 text-[#b9b9bb]"><button aria-label="Preferences" className="rounded p-1 hover:bg-white/10">☷</button><button aria-label="Collapse sidebar" className="rounded p-1 hover:bg-white/10">◫</button></div>
    </div>

    <Link href={activeProject ? `${base}/p/${activeProject.id}/work-items?create=1` : `${base}/projects`} className="mt-5 flex h-10 items-center gap-3 rounded-lg border border-[#393939] bg-[#202020] px-3 text-[15px] font-semibold text-[#d1d1d2] hover:bg-[#292929]"><span className="text-lg">✣</span><span className="max-sm:hidden">New work item</span></Link>

    <div className="mt-7 flex items-center justify-between px-2 text-sm font-semibold text-[#a8a8aa]"><span className="max-sm:hidden">Workspace</span><span>⌄</span></div>
    <nav className="mt-2">{navLink({ name: "Projects", href: `${base}/projects`, icon: "projects" }, pathname.startsWith(`${base}/projects`))}</nav>
    {projects.length ? <div className="mt-5 max-h-[calc(100vh-210px)] overflow-y-auto max-sm:hidden"><p className="mb-2 px-2 text-sm font-semibold text-[#a8a8aa]">Projects</p>{projects.map((project, index) => {
      const projectBase = `${base}/p/${project.id}`;
      const active = pathname.startsWith(projectBase);
      return <div key={project.id} className="mb-1"><Link href={`${projectBase}/work-items`} className={`flex h-9 items-center gap-3 rounded-lg px-2 text-sm ${active ? "text-white" : "text-[#bdbdbf] hover:bg-white/[0.06]"}`}><span>{["👇", "◉", "◈", "✦"][index % 4]}</span><span className="truncate">{project.name}</span></Link>{active ? <nav className="ml-3 border-l border-[#303030] pl-2">{[{ label: "Work items", path: "work-items", icon: "items" }, { label: "Cycles", path: "cycles", icon: "cycles" }, { label: "Modules", path: "modules", icon: "modules" }].map((item) => navLink({ name: item.label, href: `${projectBase}/${item.path}`, icon: item.icon }, pathname.startsWith(`${projectBase}/${item.path}`)))}</nav> : null}</div>;
    })}</div> : null}

    <Link href="/profile" className="mt-auto flex items-center gap-3 border-t border-[#292929] px-2 pt-4 text-sm text-[#e3e3e4]"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#69463d] font-semibold">{user?.initials || "U"}</span><span className="min-w-0 max-sm:hidden"><span className="block truncate font-medium">{user?.name || "Account"}</span><span className="block truncate text-xs text-[#888]">{user?.email}</span></span></Link>
  </aside>;
}
