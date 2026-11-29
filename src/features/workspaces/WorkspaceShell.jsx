"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WorkSidebar from "./WorkSidebar";
import { projectApi, workspaceProjectsPath } from "@/features/projects/project-api";

export default function WorkspaceShell({ slug, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const projectPath = workspaceProjectsPath(slug);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      projectApi(`/workspaces/${encodeURIComponent(slug)}`),
      projectApi(projectPath),
      projectApi("/auth/me"),
    ]).then(([workspace, projects, user]) => {
      if (!cancelled) setData({ workspace, projects, user });
    }).catch((err) => {
      if (!cancelled) setError(err.message || `Workspace "${slug}" could not be loaded.`);
    });
    return () => { cancelled = true; };
  }, [slug, projectPath]);

  if (error) return <div className="grid min-h-screen flex-1 place-items-center bg-[#141414] p-6 text-white"><div className="max-w-md rounded-2xl border border-[#333] bg-[#1d1d1d] p-7"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-950 text-xl text-amber-400">!</span><h1 className="mt-4 text-lg font-semibold">Workspace not found</h1><p className="mt-2 text-sm leading-6 text-zinc-400">{error}. Open your workspaces and select an existing one or create a new one.</p><Link href="/workspaces" className="mt-5 inline-flex rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500">Open workspaces</Link></div></div>;
  if (!data) return <div className="grid min-h-screen flex-1 place-items-center bg-[#141414]"><div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-sky-500" /></div>;

  const projects = Array.isArray(data.projects) ? data.projects : data.projects?.items || [];
  const user = data.user || {};
  const displayName = user.display_name || user.email || "Account";
  const initials = displayName.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "U";

  return <><WorkSidebar slug={slug} projects={projects} user={{ name: displayName, email: user.email || "", initials }} /><div className="flex min-w-0 flex-1 flex-col bg-[#141414] text-[#e7e7e7]"><main className="min-h-0 flex-1">{children}</main></div></>;
}
