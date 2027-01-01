import { createContext, useContext } from "react";

// Only the open, editable Ordem sheet opts into the contained surface.
export const ReadinessContext = createContext(false);
export const useReadiness = () => useContext(ReadinessContext);
