import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getData } from "@/lib/data";
import { ProjectOverview } from "@/components/ProjectOverview";

export const dynamicParams = false;
export function generateStaticParams() {
  return getData().projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getData().projects.find((p) => p.slug === slug)?.name ?? "Project" };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getData().projects.find((p) => p.slug === slug);
  if (!project) notFound();
  return <ProjectOverview project={project} />;
}
