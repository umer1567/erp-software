
import Link from "next/link";
import { notFound } from "next/navigation";
import { erpModules } from "@/lib/erp-modules";
import {
  ArrowUpRight,
  LayoutGrid,
  ChevronRight,
  Layers3,
  Sparkles,
  FolderOpen,
} from "lucide-react";

export default async function ModulePage({ params }) {
  const { module: moduleId } = await params;

  const moduleConfig = erpModules.find(
    (item) => item.id === moduleId
  );

  if (!moduleConfig) {
    notFound();
  }

  const sections = Array.isArray(moduleConfig.sections)
    ? moduleConfig.sections
    : [];

  const totalPages = sections.reduce(
    (total, section) =>
      total +
      (Array.isArray(section.items) ? section.items.length : 0),
    0
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-sm"
        style={{ color: "var(--erp-muted)" }}
      >
        <Link
          href="/dashboard"
          className="transition-opacity hover:opacity-75"
        >
          Dashboard
        </Link>

        <ChevronRight size={15} />

        <span
          className="font-semibold"
          style={{ color: "var(--erp-text)" }}
        >
          {moduleConfig.name}
        </span>
      </nav>

      {/* Premium module banner */}
      <section
        className="relative isolate overflow-hidden rounded-3xl border shadow-sm"
        style={{
          background:
            "linear-gradient(125deg, var(--erp-surface) 0%, var(--erp-page) 55%, var(--erp-surface) 100%)",
          borderColor: "var(--erp-border)",
        }}
      >
        {/* Decorative background elements */}
        <div
          className="pointer-events-none absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: "var(--erp-primary)" }}
        />

        <div
          className="pointer-events-none absolute -bottom-28 right-1/3 -z-10 h-64 w-64 rounded-full opacity-10 blur-3xl"
          style={{ backgroundColor: "var(--erp-green)" }}
        />

        <div className="relative grid grid-cols-1 items-center gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:p-10">
          <div className="min-w-0">
            <div
              className="mb-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-sm"
              style={{
                backgroundColor: "var(--erp-surface)",
                borderColor: "var(--erp-border)",
                color: "var(--erp-green)",
              }}
            >
              <Sparkles size={15} />
              GoldenLake ERP
              <span
                className="h-1 w-1 rounded-full"
                style={{ backgroundColor: "var(--erp-muted)" }}
              />
              Business Modules
            </div>

            <h1
              className="break-words text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl"
              style={{ color: "var(--erp-text)" }}
            >
              {moduleConfig.name}
            </h1>

            <p
              className="mt-4 max-w-2xl text-sm leading-7 sm:text-base"
              style={{ color: "var(--erp-muted)" }}
            >
              Everything you need to manage your business operations,
              organized into one convenient workspace. Choose a
              section below to get started.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <div
                className="flex min-w-[140px] items-center gap-3 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: "var(--erp-surface)",
                  borderColor: "var(--erp-border)",
                }}
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--erp-blue-light)",
                    color: "var(--erp-primary)",
                  }}
                >
                  <FolderOpen size={20} />
                </div>

                <div>
                  <p
                    className="text-xl font-extrabold"
                    style={{ color: "var(--erp-text)" }}
                  >
                    {sections.length}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: "var(--erp-muted)" }}
                  >
                    {sections.length === 1 ? "Section" : "Sections"}
                  </p>
                </div>
              </div>

              <div
                className="flex min-w-[140px] items-center gap-3 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: "var(--erp-surface)",
                  borderColor: "var(--erp-border)",
                }}
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--erp-green-light)",
                    color: "var(--erp-green)",
                  }}
                >
                  <Layers3 size={20} />
                </div>

                <div>
                  <p
                    className="text-xl font-extrabold"
                    style={{ color: "var(--erp-text)" }}
                  >
                    {totalPages}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: "var(--erp-muted)" }}
                  >
                    {totalPages === 1 ? "Page" : "Pages"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Large decorative icon */}
          <div className="hidden lg:block">
            <div
              className="flex h-36 w-36 items-center justify-center rounded-[2rem] border shadow-xl transition-transform duration-500 hover:rotate-3 hover:scale-105 xl:h-44 xl:w-44"
              style={{
                backgroundColor: "var(--erp-surface)",
                borderColor: "var(--erp-border)",
                color: "var(--erp-primary)",
                boxShadow: "var(--erp-shadow)",
              }}
            >
              <LayoutGrid
                size={72}
                strokeWidth={1.3}
              />
            </div>
          </div>
        </div>

        {/* Banner accent */}
        <div className="h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-500" />
      </section>

      {/* Section cards heading */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-3">
              <div className="h-7 w-1 rounded-full bg-gradient-to-b from-sky-500 to-emerald-500" />

              <h2
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
                style={{ color: "var(--erp-text)" }}
              >
                Explore Sections
              </h2>
            </div>

            <p
              className="mt-2 text-sm leading-6"
              style={{ color: "var(--erp-muted)" }}
            >
              Select a section to open its pages and business
              operations.
            </p>
          </div>

          <span
            className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--erp-blue-light)",
              color: "var(--erp-primary)",
            }}
          >
            <LayoutGrid size={14} />
            {sections.length} available
          </span>
        </div>

        {/* Module sections */}
        {sections.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {sections.map((section, index) => {
              const pageCount = Array.isArray(section.items)
                ? section.items.length
                : 0;

              return (
                <Link
                  key={section.id}
                  href={`/dashboard/modules/${moduleConfig.id}/${section.id}`}
                  className="group relative flex min-h-[225px] flex-col overflow-hidden rounded-2xl border p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-6"
                  style={{
                    backgroundColor: "var(--erp-surface)",
                    borderColor: "var(--erp-border)",
                    animationDelay: `${index * 60}ms`,
                  }}
                >
                  {/* Card hover glow */}
                  <div
                    className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-[0.05] transition-all duration-500 group-hover:scale-150 group-hover:opacity-15"
                    style={{ backgroundColor: "var(--erp-primary)" }}
                  />

                  {/* Card header */}
                  <div className="relative flex items-start justify-between gap-3">
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 group-hover:rotate-3"
                      style={{
                        backgroundColor: "var(--erp-blue-light)",
                        color: "var(--erp-primary)",
                      }}
                    >
                      <LayoutGrid
                        size={25}
                        strokeWidth={1.8}
                      />
                    </div>

                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--erp-page)",
                        borderColor: "var(--erp-border)",
                        color: "var(--erp-muted)",
                      }}
                    >
                      <Layers3 size={12} />
                      {pageCount} {pageCount === 1 ? "page" : "pages"}
                    </span>
                  </div>

                  {/* Card content */}
                  <div className="relative mt-5 flex-1">
                    <h3
                      className="text-lg font-bold tracking-tight transition-colors"
                      style={{ color: "var(--erp-text)" }}
                    >
                      {section.name}
                    </h3>

                    <p
                      className="mt-2 text-sm leading-6"
                      style={{ color: "var(--erp-muted)" }}
                    >
                      Access the pages and tools available in this
                      section.
                    </p>
                  </div>

                  {/* Card footer */}
                  <div
                    className="relative mt-5 flex items-center justify-between border-t pt-4"
                    style={{ borderColor: "var(--erp-border)" }}
                  >
                    <span
                      className="inline-flex items-center gap-2 text-sm font-semibold"
                      style={{ color: "var(--erp-primary)" }}
                    >
                      Open section
                      <ChevronRight
                        size={17}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </span>

                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      style={{
                        backgroundColor: "var(--erp-blue-light)",
                        color: "var(--erp-primary)",
                      }}
                    >
                      <ArrowUpRight size={18} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div
            className="rounded-2xl border border-dashed p-10 text-center"
            style={{
              backgroundColor: "var(--erp-surface)",
              borderColor: "var(--erp-border)",
            }}
          >
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: "var(--erp-blue-light)",
                color: "var(--erp-primary)",
              }}
            >
              <FolderOpen size={26} />
            </div>

            <h3
              className="mt-4 text-lg font-bold"
              style={{ color: "var(--erp-text)" }}
            >
              No sections available
            </h3>

            <p
              className="mt-2 text-sm"
              style={{ color: "var(--erp-muted)" }}
            >
              No sections have been configured for this module yet.
            </p>

            <Link
              href="/dashboard"
              className="mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--erp-primary)" }}
            >
              Back to Dashboard
              <ArrowUpRight size={16} />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
