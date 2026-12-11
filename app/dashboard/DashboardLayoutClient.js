"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

const STORAGE_KEY = "erp-sidebar-mode";

export default function DashboardLayoutClient({
  children,
  initialMode = "vertical",
}) {
  const pathname = usePathname();
  const router = useRouter();

  const modulesActive =
    pathname === "/dashboard/modules" ||
    pathname.startsWith("/dashboard/modules/");

  const [mode, setMode] = useState(initialMode);

  const isHorizontal = mode === "horizontal";

  function handleModeChange(nextMode) {
    if (nextMode !== "vertical" && nextMode !== "horizontal") {
      return;
    }

    setMode(nextMode);

    try {
      window.localStorage.setItem(STORAGE_KEY, nextMode);

      document.cookie = `${STORAGE_KEY}=${nextMode}; path=/; max-age=31536000; samesite=lax`;
    } catch (error) {
      console.error("Could not save dashboard layout:", error);
    }

    if (modulesActive) {
      router.push("/dashboard");
    }
  }

  return (
    <div
      className="erp-page-gradient min-h-dvh w-full"
      style={{
        backgroundColor: "var(--erp-page)",
        color: "var(--erp-text)",
      }}
    >
      <div
        className={
          isHorizontal
            ? "flex min-h-dvh w-full flex-col"
            : "flex min-h-dvh w-full flex-col md:flex-row"
        }
      >
        {!modulesActive && (
          <Sidebar mode={mode} onModeChange={handleModeChange} />
        )}

        <div
          className={
            isHorizontal
              ? "flex min-h-0 min-w-0 w-full flex-1 flex-col"
              : "flex min-h-dvh min-w-0 w-full flex-1 flex-col md:min-h-0"
          }
        >
          <div
            className="relative z-30 shrink-0 border-b backdrop-blur-xl"
            style={{
              backgroundColor: "var(--erp-surface)",
              borderColor: "var(--erp-border)",
            }}
          >
            <Header mode={mode} onModeChange={handleModeChange} />
          </div>

          <main className="min-h-0 min-w-0 w-full flex-1 px-4 py-5 sm:px-6 sm:py-7 xl:px-9 xl:py-8">
            <div className="mx-auto w-full max-w-[1800px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
