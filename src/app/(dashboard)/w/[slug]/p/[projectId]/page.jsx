import { redirect } from "next/navigation";

export default async function ProjectPage({ params }) {
  const { slug, projectId } = await params;
  redirect(`/w/${slug}/p/${projectId}/work-items`);
}
