import type { Metadata } from "next";
import WorkArchive from "./WorkArchive";

export const metadata: Metadata = {
  title: "Work — shaurya",
  description: "Selected interactive projects, 3D experiments, and systems.",
};

export default function WorkPage() {
  return <WorkArchive />;
}
