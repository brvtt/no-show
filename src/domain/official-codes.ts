import { type OfficialCode } from "./types.ts";

export function officialValue(
  catalog: readonly OfficialCode[],
  code: string,
): string | undefined {
  return catalog.find((row) => row.code === code)?.value;
}
