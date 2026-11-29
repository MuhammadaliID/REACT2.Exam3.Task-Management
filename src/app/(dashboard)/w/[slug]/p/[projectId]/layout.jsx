import ProjectHeader from "@/features/projects/ProjectHeader";

export default async function ProjectLayout({ children, params }) {
  const { slug, projectId } = await params;
  return <div className="flex flex-col"><ProjectHeader slug={slug} projectId={projectId} /><div className="min-h-0 flex-1">{children}</div></div>;
}
