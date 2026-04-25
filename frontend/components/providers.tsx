"use client";

import { Toaster } from "sonner";
import { UserProvider } from "@/lib/user-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      {children}
      <Toaster
        position="top-center"
        theme="dark"
        richColors
        expand={false}
        gap={6}
        toastOptions={{
          style: {
            background: "#1C1C1E",
            border: "1px solid #2C2C2E",
            color: "#ffffff",
            fontFamily: "var(--font-geist-sans, ui-sans-serif)",
            fontSize: "14px",
            fontWeight: "500",
            borderRadius: "14px",
            padding: "12px 16px",
          },
          duration: 3500,
        }}
      />
    </UserProvider>
  );
}
