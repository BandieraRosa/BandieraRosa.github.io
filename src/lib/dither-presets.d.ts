export type PrintPresetName = "bayer" | "atkinson" | "stochastic";

export interface PrintPresetMeta {
  readonly id: PrintPresetName;
  readonly label: string;
  readonly character: string;
  readonly summary: string;
}

export interface ApplyPrintPresetOptions {
  tones: Float32Array;
  width: number;
  height: number;
  preset?: PrintPresetName;
  bayerSize?: number;
  contrast?: number;
  bias?: number;
  grainMix?: number;
  softness?: number;
  organicWobble?: number;
}

export const PRINT_PRESETS: Readonly<Record<PrintPresetName, PrintPresetMeta>>;
export const PRESET_NAMES: readonly PrintPresetName[];
export function isValidPreset(value: unknown): value is PrintPresetName;
export function normalizePreset(
  value: unknown,
  fallback?: PrintPresetName,
): PrintPresetName;
export function getBayerMatrix(size?: number): Float32Array;
export function getBlueNoiseTile(size?: number): Float32Array;
export function applyPrintPreset(
  options: ApplyPrintPresetOptions,
): Float32Array;
export function smoothstep(edge0: number, edge1: number, x: number): number;
