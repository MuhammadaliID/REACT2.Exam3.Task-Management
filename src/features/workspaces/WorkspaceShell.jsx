"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
<<<<<<< HEAD
import WorkSidebar from "./WorkSidebar";
=======
import { Sidebar } from "@/shared/layout/Sidebar";
import { WorkspaceTopbar } from "@/shared/layout/WorkspaceTopbar";
>>>>>>> 1369c7864ccd24709135314fd206e9e6f83900c7
import { projectApi, workspaceProjectsPath } from "@/features/projects/project-api";
import { useWorkspaceNotifications } from "@/features/workspaces/notification-store";

export default function WorkspaceShell({ slug, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const notifications = useWorkspaceNotifications(slug);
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

<<<<<<< HEAD
  return <><WorkSidebar slug={slug} projects={projects} user={{ name: displayName, email: user.email || "", initials }} /><div className="flex min-w-0 flex-1 flex-col bg-[#141414] text-[#e7e7e7]"><main className="min-h-0 flex-1">{children}</main></div></>;
=======
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return <><Sidebar slug={slug} workspace={{ name: workspace.name, memberCount: members.length, avatarInitial: workspace.name?.[0]?.toUpperCase() || "W", color: "#6558f5" }} projects={projects.map((project, index) => ({ ...project, color: colors[index % colors.length] }))} user={{ name: displayName, email: user.email || "", initials, color: "#b16b53" }} unreadCount={unreadCount} /><div className="flex min-w-0 flex-1 flex-col bg-[#f7f7f9]"><WorkspaceTopbar slug={slug} workspaceName={workspace.name} unreadCount={unreadCount} /><main className="flex-1 px-6 py-7 lg:px-10">{children}</main></div></>;
>>>>>>> 1369c7864ccd24709135314fd206e9e6f83900c7
}
