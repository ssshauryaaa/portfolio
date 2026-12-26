import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { getProjectBySlug, PROJECTS } from "@/data/projects";
import CustomCursor from "../../components/CustomCursor";

export function generateStaticParams() {
  return PROJECTS.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) {
    return { title: "Project Not Found — shaurya" };
  }
  return {
    title: `${project.title} — shaurya`,
    description: project.description,
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const index = PROJECTS.findIndex((p) => p.slug === slug);
  if (index === -1) notFound();

  const project = PROJECTS[index];
  const prevProject = PROJECTS[(index - 1 + PROJECTS.length) % PROJECTS.length];
  const nextProject = PROJECTS[(index + 1) % PROJECTS.length];

  return (
    <>
      <CustomCursor />
      <div className="min-h-dvh w-full bg-[#030303] px-4 py-4 text-[#e5e5e5] select-none sm:px-6 sm:py-5 [@media(pointer:fine)]:cursor-none">
        <header className="flex w-full items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase sm:text-[10px]">
          <Link
            href="/work"
            className="inline-flex cursor-pointer items-center gap-1.5 text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>BACK TO WORK</span>
          </Link>
          <span className="text-[#737373] tabular-nums">
            {String(index + 1).padStart(3, "0")} /{" "}
            {String(PROJECTS.length).padStart(3, "0")}
          </span>
          <Link
            href="/contact"
            className="cursor-pointer text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
          >
            GET IN TOUCH
          </Link>
        </header>

        <main className="mx-auto mt-10 max-w-4xl pb-16 sm:mt-16">
          <div className="font-mono text-[9.5px] tracking-[0.14em] text-[#737373] uppercase">
            {project.category} — {project.date}
          </div>

          <h1 className="mt-2 font-sans text-4xl font-bold tracking-tight text-white sm:text-6xl">
            {project.title}
          </h1>

          <p className="mt-4 max-w-2xl font-sans text-base leading-relaxed text-[#a3a3a3]">
            {project.description}
          </p>

          <div className="mt-6">
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex cursor-pointer items-center gap-2 border border-white/20 bg-[#f5f2ea] px-4 py-2 font-mono text-[10px] font-medium tracking-[0.14em] text-black uppercase transition-opacity hover:opacity-90 [@media(pointer:fine)]:cursor-none"
            >
              <span>VISIT PROJECT</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-10 aspect-[16/10] w-full overflow-hidden border border-white/10 bg-[#111]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.image}
              alt={project.title}
              className="h-full w-full object-cover"
            />
          </div>

          <nav
            aria-label="Adjacent projects"
            className="mt-12 flex items-center justify-between border-t border-white/10 pt-6 font-mono text-[10px] tracking-[0.14em] uppercase"
          >
            <Link
              href={`/work/${prevProject.slug}`}
              className="inline-flex cursor-pointer items-center gap-2 text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{prevProject.title}</span>
            </Link>
            <Link
              href={`/work/${nextProject.slug}`}
              className="inline-flex cursor-pointer items-center gap-2 text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
            >
              <span>{nextProject.title}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </main>
      </div>
    </>
  );
}
