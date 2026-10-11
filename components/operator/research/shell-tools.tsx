"use client";
import { createContext, type ReactNode } from "react";

// The redesigned Research frame reuses the authenticated shell's search and account controls.
export const ResearchShellTools = createContext<ReactNode>(null);
