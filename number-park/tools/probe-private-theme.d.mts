export interface PrivateThemeProbeResult {
  presentFiles: string[];
  missingFiles: string[];
  itemsMap: Record<string, string>;
}

export function probeUltramanAssets(): PrivateThemeProbeResult;
