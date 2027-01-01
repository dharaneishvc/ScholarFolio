import type { Metadata } from "next";
import { ResearchListPage } from "../list-page";

export const metadata: Metadata = { title: "Publications" };
export default function PublicationsPage({ searchParams }: PageProps<"/publications">) {
  return <ResearchListPage classification="Publication" searchParams={searchParams} />;
}
