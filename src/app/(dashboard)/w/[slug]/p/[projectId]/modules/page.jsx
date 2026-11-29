import ProjectModules from "@/features/projects/ProjectModules";

export const metadata = { title: "Modules" };

export default async function ModulesPage({ params }) {
  const { slug, projectId } = await params;
  return <ProjectModules slug={slug} projectId={projectId} />;
}
