import type { Metadata } from "next";

export type LayoutMetadata = Metadata & {
  appName?: string;
  type?: string;
  [key: string]: unknown;
};

export const DefaultLayoutMetadata: LayoutMetadata = {
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
  metadataBase: new URL("http://localhost:3000"),
  appName: "Boutique COGI",
};

export function mergeLayoutMetadata(
  metadata: Partial<LayoutMetadata>,
): LayoutMetadata {
  return {
    ...DefaultLayoutMetadata,
    ...metadata,
    metadataBase:
      metadata.metadataBase ?? DefaultLayoutMetadata.metadataBase,
  };
}

export function isValidLayoutMetadata(
  metadata: unknown,
): metadata is LayoutMetadata {
  if (!metadata || typeof metadata !== "object") return false;

  const candidate = metadata as LayoutMetadata;
  if (
    typeof candidate.title !== "string" ||
    typeof candidate.description !== "string"
  ) {
    return false;
  }

  return !candidate.metadataBase || candidate.metadataBase instanceof URL;
}
