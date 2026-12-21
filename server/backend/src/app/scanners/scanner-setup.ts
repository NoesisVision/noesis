import { z } from 'zod';

export const ScannerStack = z.enum(['java', 'dotnet']);
export type ScannerStack = z.infer<typeof ScannerStack>;

export const ScanningState = z.enum(['ready', 'missing', 'invalid']);
export type ScanningState = z.infer<typeof ScanningState>;
