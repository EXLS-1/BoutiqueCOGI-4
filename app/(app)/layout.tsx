// app/(app)/layout.tsx
// ============================================
// LayoutMetadata — Type for layout metadata
// ============================================
// This file exports the LayoutMetadata type used across the application
// for consistent metadata handling in Server Components and routes.
//
// The type is derived from Next.js Metadata type but customized for
// the Boutique COGI application requirements.

import type { Metadata } from "next";

/**
 * LayoutMetadata — Typed metadata for application layouts.
 *
 * Extends the base Next.js Metadata type to include application-specific
 * fields and ensures type safety across all layout components.
 *
 * @remarks
 * This type is imported by lib/auth/server.ts and other modules that
 * need access to layout metadata without runtime overhead.
 */
export type LayoutMetadata = Metadata & {
  /** Application-specific metadata keys */
  appName?: string;
  /** Optional custom type for metadata */
  type?: string;
  /** Additional metadata not covered by the standard Metadata type */
  [key: string]: unknown;
};

/**
 * DefaultLayoutMetadata — Default metadata values for the layout.
 *
 * Provides sensible defaults that can be overridden by individual pages
 * or layouts. This ensures consistent branding and SEO across the application.
 *
 * @defaultValue Used when no specific metadata is provided by a page
 */
export const DefaultLayoutMetadata: LayoutMetadata = {
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
  metadataBase: new URL("http://localhost:3000"),
  appName: "Boutique COGI",
};

/**
 * Merge layout metadata with default metadata.
 *
 * Combines provided metadata with default metadata, giving precedence
 * to the provided values. This ensures that pages can override specific
 * fields while retaining defaults for others.
 *
 * @param metadata - Partial layout metadata to merge with defaults
 * @returns Merged layout metadata with defaults applied
 */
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

/**
 * Validate that metadata conforms to the LayoutMetadata schema.
 *
 * Performs runtime validation to ensure required fields are present
 * and types are correct. Useful for debugging and ensuring consistency.
 *
 * @param metadata - Metadata to validate
 * @returns True if metadata is valid, false otherwise
 */
export function isValidLayoutMetadata(
  metadata: unknown,
): metadata is LayoutMetadata {
  if (!metadata || typeof metadata !== "object") {
    return false;
  }

  const m = metadata as LayoutMetadata;

  // Check required fields
  if (
    !m.title ||
    typeof m.title !== "string" ||
    !m.description ||
    typeof m.description !== "string"
  ) {
    return false;
  }

  // Check optional metadataBase if provided
  if (m.metadataBase && !(m.metadataBase instanceof URL)) {
    return false;
  }

  return true;
}

