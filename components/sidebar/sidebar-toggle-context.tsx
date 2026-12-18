"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type SidebarToggleContextValue = {
  userRole: string | null;
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
};

const SidebarToggleContext = createContext<SidebarToggleContextValue | null>(null);

export function SidebarToggleProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [userRole] = useState<string | null>(null);
  const toggle = useCallback(() => setIsOpen((open) => !open), []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <SidebarToggleContext.Provider
      value={{
        userRole,
        isOpen,
        toggle,
        close,
      }}
    >
      {children}
    </SidebarToggleContext.Provider>
  );
}

export function useSidebarToggle() {
  const context = useContext(SidebarToggleContext);

  if (!context) {
    throw new Error("useSidebarToggle doit être utilisé dans SidebarToggleProvider.");
  }

  return context;
}
