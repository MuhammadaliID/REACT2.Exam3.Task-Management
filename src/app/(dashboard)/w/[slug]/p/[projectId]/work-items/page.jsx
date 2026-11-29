import ProjectWorkItems from "@/features/projects/ProjectWorkItems";

export const metadata = { title: "Work items" };

export default async function WorkItemsPage({ params }) {
  const { slug, projectId } = await params;
  return <ProjectWorkItems slug={slug} projectId={projectId} />;
}
