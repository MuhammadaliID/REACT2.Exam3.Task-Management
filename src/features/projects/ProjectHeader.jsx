"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { projectApi, projectPath } from "./project-api";

export default function ProjectHeader({ slug, projectId }) {
  const [project, setProject] = useState(null);
  const pathname = usePathname() || "";
  useEffect(() => { projectApi(projectPath(slug, projectId)).then(setProject).catch(() => {}); }, [slug, projectId]);
  const base = `/w/${slug}/p/${projectId}`;
  const section = pathname.includes("/cycles") ? "Cycles" : pathname.includes("/modules") ? "Modules" : "Work items";

  return <header className="flex min-h-12 items-center gap-3 border-b border-[#292929] px-6 text-sm">
    <Link href={`${base}/work-items`} className="flex items-center gap-2 font-medium text-[#c9c9c9] hover:text-white"><span className="text-base">👇</span><span>{project?.name || "Project"}</span></Link><span className="text-[#666]">›</span><span className="flex items-center gap-2 font-semibold text-white"><span>{section === "Work items" ? "▧" : section === "Cycles" ? "◷" : "▦"}</span>{section}</span>
  </header>;
}
