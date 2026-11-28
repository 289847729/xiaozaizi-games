/// <reference types="vite/client" />

export interface PrivateThemeProbe {
  presentFiles: string[];
  missingFiles: string[];
  itemsMap: Record<string, string>;
}

declare global {
  const __ULTRAMAN_ASSETS__: PrivateThemeProbe;
}
