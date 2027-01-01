import type { Metadata } from "next";
import { ResearchListPage } from "../list-page";

export const metadata: Metadata = { title: "Projects" };
export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return <ResearchListPage classification="Project" searchParams={searchParams} />;
}
