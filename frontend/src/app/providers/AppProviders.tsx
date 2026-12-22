import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { client } from "@/shared/api/access";

export function AppProviders({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
