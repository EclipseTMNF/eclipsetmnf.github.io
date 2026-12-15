import { getData } from "@/lib/data";
import { ProjectOverview } from "@/components/ProjectOverview";

export default function Home() {
  const { projects } = getData();
  const primary = projects.find((p) => p.status === "ACTIVE") ?? projects[0];
  if (!primary) return <p>No projects found.</p>;
  return <ProjectOverview project={primary} />;
}
