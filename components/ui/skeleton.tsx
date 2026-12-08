"use client";

import React from "react";

/**
 * Skeleton component reusable across the app.
 * Shows a placeholder with appropriate dimensions and pulsing animation.
 */
export function Skeleton({
  className,
  width,
  height,
  rounds = 6,
}: {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounds?: number;
}) {
  return (
    <div
      className={`
        animate-bounce 
        ${className}
        flex items-center justify-center
      `}
      style={{ width, height }}
    >
      {/* Rounds of pulsing dots */}
      {Array.from({ length: rounds }, (_, i) => (
        <div
          key={i}
          className={`
            animate-pulse
            bg-gray-200
            rounded-full
            ${i === 0 ? "w-2 h-2 mr-1" : i === rounds - 1 ? "w-2 h-2 ml-1" : "w-2 h-2"}
            ${i === 0 ? "mt-1" : i === rounds - 1 ? "mt-1" : "mx-1"}
          `}
        />
      ))}
    </div>
  );
}

/**
 * Skeleton for navigation links - shows bar pattern
 */
export function NavigationSkeleton({
  className,
  items = 4,
}: {
  className?: string;
  items?: number;
}) {
  return (
    <div className={`
      ${className}
      space-y-2
    `}>
      {Array.from({ length: items }, () => (
        <div key={null} className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
      ))}
    </div>
  );
}

/**
 * Skeleton for card grid layout
 */
export function CardGridSkeleton({
  className,
  items = 3,
  cols = 3,
}: {
  className?: string;
  items?: number;
  cols?: number;
}) {
  return (
    <div className={`
      ${className}
      grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-${cols}
    `}>
      {Array.from({ length: items }, () => (
        <div key={null} className="rounded-lg bg-gray-200 h-48 animate-pulse" />
      ))}
    </div>
  );
}

/**
 * Skeleton for footer links
 */
export function FooterSkeleton({
  className,
  links = 3,
}: {
  className?: string;
  links?: number;
}) {
  return (
    <div className={`
      ${className}
      space-y-2
    `}>
      {Array.from({ length: links }, () => (
        <div key={null} className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
      ))}
    </div>
  );
}