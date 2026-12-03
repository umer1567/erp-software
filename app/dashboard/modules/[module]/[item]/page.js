
import Link from "next/link";
import { notFound } from "next/navigation";
import { erpModules } from "@/lib/erp-modules";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Users,
  ShieldCheck,
  KeyRound,
  FileText,
  LayoutGrid,
  Sparkles,
  Layers3,
  Building2,
  CircleCheck,
} from "lucide-react";

function slugFromHref(href) {
  return href.split("/").filter(Boolean).pop();
}

function getPageIcon(name) {
  const value = name.toLowerCase();

  if (value.includes("user")) return Users;
  if (value.includes("role")) return ShieldCheck;
  if (value.includes("right") || value.includes("permission")) {
    return KeyRound;
  }
  if (value.includes("company") || value.includes("subsidiary")) {
    return Building2;
  }

  return FileText;
}

const surfaceStyle = {
  background: "var(--erp-surface)",
  borderColor: "var(--erp-border)",
  color: "var(--erp-text)",
};

const mutedStyle = {
  color: "var(--erp-muted)",
};

const primaryStyle = {
  background: "var(--erp-primary)",
  color: "#ffffff",
};

export default async function ModuleSectionPage({ params }) {
  const { module: moduleId, item: itemId } = await params;

  const moduleConfig = erpModules.find(
    (entry) => entry.id === moduleId
  );

  if (!moduleConfig) notFound();

  const section = moduleConfig.sections.find(
    (entry) => entry.id === itemId
  );

  const allItems = moduleConfig.sections.flatMap(
    (group) => group.items
  );

  const pageEntry = section
    ? null
    : allItems.find(
        (candidate) => slugFromHref(candidate.href) === itemId
      );

  if (!section && !pageEntry) notFound();

  const pageCount = section?.items?.length ?? 0;

  return (
    <div
      className="mx-auto w-full max-w-7xl space-y-7 pb-10"
      style={{ color: "var(--erp-text)" }}
    >
      {/* Breadcrumb navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-sm"
        style={mutedStyle}
      >
        <Link
          href="/dashboard"
          className="transition hover:opacity-70"
        >
          Dashboard
        </Link>

        <ChevronRight size={15} />

        <Link
          href={`/dashboard/modules/${moduleConfig.id}`}
          className="transition hover:opacity-70"
        >
          {moduleConfig.name}
        </Link>

        <ChevronRight size={15} />

        <span style={{ color: "var(--erp-text)" }}>
          {section ? section.name : pageEntry.name}
        </span>
      </nav>

      {section ? (
        <>
          {/* Premium page header */}
          <section
            className="relative isolate overflow-hidden rounded-3xl border shadow-sm"
            style={surfaceStyle}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full opacity-10 blur-3xl"
              style={{ background: "var(--erp-primary)" }}
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-32 right-1/4 -z-10 h-64 w-64 rounded-full opacity-5 blur-3xl"
              style={{ background: "var(--erp-primary)" }}
            />

            <div className="p-6 sm:p-9 lg:p-10">
              <Link
                href={`/dashboard/modules/${moduleConfig.id}`}
                className="mb-8 inline-flex items-center gap-2 text-sm font-medium transition hover:opacity-70"
                style={{ color: "var(--erp-primary)" }}
              >
                <ArrowLeft size={17} />
                Back to {moduleConfig.name}
              </Link>

              <div className="flex flex-col gap-7 md:flex-row md:items-center md:justify-between">
                <div className="max-w-2xl">
                  <div
                    className="mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tracking-wide"
                    style={{
                      background: "var(--erp-page)",
                      borderColor: "var(--erp-border)",
                      color: "var(--erp-primary)",
                    }}
                  >
                    <Sparkles size={14} />
                    ERP WORKSPACE
                  </div>

                  <p
                    className="mb-2 text-sm font-medium"
                    style={mutedStyle}
                  >
                    {moduleConfig.name} / Workspace
                  </p>

                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    {section.name}
                  </h1>

                  <p
                    className="mt-4 max-w-xl text-sm leading-7 sm:text-base"
                    style={mutedStyle}
                  >
                    Everything you need to manage this area of your
                    business, organized in one convenient workspace.
                    Select a page below to get started.
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <div
                      className="inline-flex items-center gap-2 rounded-xl border px-4 py-3"
                      style={{
                        background: "var(--erp-page)",
                        borderColor: "var(--erp-border)",
                      }}
                    >
                      <LayoutGrid
                        size={19}
                        style={{ color: "var(--erp-primary)" }}
                      />

                      <div>
                        <p className="text-lg font-bold">
                          {pageCount}
                        </p>
                        <p className="text-xs" style={mutedStyle}>
                          Available pages
                        </p>
                      </div>
                    </div>

                    <div
                      className="inline-flex items-center gap-2 rounded-xl border px-4 py-3"
                      style={{
                        background: "var(--erp-page)",
                        borderColor: "var(--erp-border)",
                      }}
                    >
                      <CircleCheck
                        size={19}
                        className="text-emerald-500"
                      />

                      <div>
                        <p className="text-sm font-semibold">
                          Organized workspace
                        </p>
                        <p className="text-xs" style={mutedStyle}>
                          Quick access to your tools
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="hidden shrink-0 sm:block">
                  <div
                    className="flex h-32 w-32 items-center justify-center rounded-3xl border shadow-sm lg:h-40 lg:w-40"
                    style={{
                      background: "var(--erp-page)",
                      borderColor: "var(--erp-border)",
                      color: "var(--erp-primary)",
                    }}
                  >
                    <Layers3
                      size={76}
                      strokeWidth={1.25}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              className="h-1 w-full"
              style={primaryStyle}
            />
          </section>

          {/* Section title */}
          <section>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div
                  className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest"
                  style={{ color: "var(--erp-primary)" }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: "var(--erp-primary)" }}
                  />
                  Workspace navigation
                </div>

                <h2 className="text-xl font-bold sm:text-2xl">
                  Select a page
                </h2>

                <p className="mt-2 text-sm" style={mutedStyle}>
                  Choose a tool to continue with your work.
                </p>
              </div>

              <span
                className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: "var(--erp-surface)",
                  borderColor: "var(--erp-border)",
                  color: "var(--erp-muted)",
                }}
              >
                <FileText size={14} />
                {pageCount} {pageCount === 1 ? "page" : "pages"}
              </span>
            </div>

            {pageCount > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {section.items.map((entry, index) => {
                  const Icon = getPageIcon(entry.name);

                  return (
                    <Link
                      key={`${entry.name}:${entry.href}`}
                      href={entry.href}
                      className="group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg sm:p-6"
                      style={surfaceStyle}
                    >
                      {/* Top hover accent */}
                      <div
                        className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
                        style={primaryStyle}
                      />

                      <div className="flex items-start justify-between gap-3">
                        <div
                          className="flex h-14 w-14 items-center justify-center rounded-2xl transition duration-200 group-hover:scale-105"
                          style={{
                            background: "var(--erp-page)",
                            color: "var(--erp-primary)",
                          }}
                        >
                          <Icon size={29} strokeWidth={1.7} />
                        </div>

                        <span
                          className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                          style={{
                            background: "var(--erp-page)",
                            borderColor: "var(--erp-border)",
                            color: "var(--erp-muted)",
                          }}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="mt-6 flex-1">
                        <h3 className="text-lg font-bold transition group-hover:opacity-80">
                          {entry.name}
                        </h3>

                        <p
                          className="mt-2 text-sm leading-6"
                          style={mutedStyle}
                        >
                          Open {entry.name.toLowerCase()} to access
                          the available tools and operations.
                        </p>
                      </div>

                      <div
                        className="mt-6 flex items-center justify-between border-t pt-4"
                        style={{ borderColor: "var(--erp-border)" }}
                      >
                        <span
                          className="text-sm font-semibold"
                          style={{ color: "var(--erp-primary)" }}
                        >
                          Open page
                        </span>

                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-xl transition duration-200 group-hover:translate-x-1"
                          style={{
                            background: "var(--erp-page)",
                            color: "var(--erp-primary)",
                          }}
                        >
                          <ArrowRight size={18} />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div
                className="rounded-2xl border p-10 text-center"
                style={surfaceStyle}
              >
                <FileText
                  size={36}
                  className="mx-auto"
                  style={mutedStyle}
                />
                <h3 className="mt-4 font-semibold">
                  No pages available
                </h3>
                <p className="mt-2 text-sm" style={mutedStyle}>
                  No pages have been configured for this section yet.
                </p>
              </div>
            )}
          </section>

          {/* Bottom information panel */}
          <section
            className="flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
            style={surfaceStyle}
          >
            <div className="flex items-start gap-4">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background: "var(--erp-page)",
                  color: "var(--erp-primary)",
                }}
              >
                <Building2 size={22} />
              </div>

              <div>
                <h3 className="font-semibold">
                  {moduleConfig.name} workspace
                </h3>
                <p
                  className="mt-1 max-w-xl text-sm leading-6"
                  style={mutedStyle}
                >
                  Use the navigation cards above to open the relevant
                  pages in your ERP system.
                </p>
              </div>
            </div>

            <Link
              href={`/dashboard/modules/${moduleConfig.id}`}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition hover:opacity-75"
              style={{
                borderColor: "var(--erp-border)",
                color: "var(--erp-text)",
              }}
            >
              View all sections
              <ArrowRight size={16} />
            </Link>
          </section>
        </>
      ) : (
        /* Individual page placeholder */
        <section
          className="overflow-hidden rounded-3xl border shadow-sm"
          style={surfaceStyle}
        >
          <div className="h-1.5" style={primaryStyle} />

          <div className="p-6 sm:p-10">
            <Link
              href={`/dashboard/modules/${moduleConfig.id}`}
              className="inline-flex items-center gap-2 text-sm font-medium transition hover:opacity-70"
              style={{ color: "var(--erp-primary)" }}
            >
              <ArrowLeft size={17} />
              Back to {moduleConfig.name}
            </Link>

            <div
              className="mt-8 flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{
                background: "var(--erp-page)",
                color: "var(--erp-primary)",
              }}
            >
              <FileText size={32} />
            </div>

            <p
              className="mt-6 text-sm font-semibold uppercase tracking-wider"
              style={{ color: "var(--erp-primary)" }}
            >
              {moduleConfig.name}
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {pageEntry.name}
            </h1>

            <p
              className="mt-4 max-w-2xl text-sm leading-7 sm:text-base"
              style={mutedStyle}
            >
              This page is registered in your ERP navigation. Its
              forms, tables, reports, and database operations must be
              implemented before it can perform its business function.
            </p>

            <div
              className="mt-8 rounded-2xl border p-5"
              style={{
                background: "var(--erp-page)",
                borderColor: "var(--erp-border)",
              }}
            >
              <div className="flex items-start gap-3">
                <CircleCheck
                  size={22}
                  className="mt-0.5 shrink-0 text-emerald-500"
                />

                <div>
                  <h2 className="font-semibold">
                    Navigation configured
                  </h2>
                  <p
                    className="mt-1 text-sm leading-6"
                    style={mutedStyle}
                  >
                    The route exists, but this placeholder does not
                    implement the page&apos;s business logic.
                  </p>
                </div>
              </div>
            </div>

            <Link
              href={`/dashboard/modules/${moduleConfig.id}`}
              className="mt-7 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition hover:opacity-90"
              style={primaryStyle}
            >
              <ArrowLeft size={16} />
              Back to module
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
