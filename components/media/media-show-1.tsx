"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export type MediaShowImage = {
  src: string;
  alt: string;
};

export const MEDIA_SHOW_IMAGES: readonly MediaShowImage[] = [
  {
    src: "/media/pict14 (1).webp",
    alt: "Robe longue fuchsia à volants et sequins, présentée de face et de dos.",
  },
  {
    src: "/media/pict14 (2).webp",
    alt: "Robe longue vert canard à volants et sequins, présentée de face et de dos.",
  },
  {
    src: "/media/pict14 (3).webp",
    alt: "Robe longue rose poudré à volants et jupe à sequins.",
  },
  {
    src: "/media/pict14 (4).webp",
    alt: "Robe longue camel à volants et jupe à sequins.",
  },
  {
    src: "/media/pict14 (5).webp",
    alt: "Robe longue noire à volants et sequins.",
  },
  {
    src: "/media/pict14 (6).webp",
    alt: "Robe longue brune satinée à manches bouffantes.",
  },
  {
    src: "/media/pict14 (7).webp",
    alt: "Robe blanche à manches bouffantes, nouée à la taille.",
  },
  {
    src: "/media/pict14 (8).webp",
    alt: "Robe longue champagne à volants et jupe à sequins.",
  },
  {
    src: "/media/pict14 (9).webp",
    alt: "Robe longue vert olive à volants et sequins.",
  },
];

type MediaShowProps = {
  images?: readonly MediaShowImage[];
  ariaLabel?: string;
  className?: string;
  autoPlay?: boolean;
  intervalMs?: number;
};

function getClosestSlideIndex(track: HTMLDivElement, slideCount: number): number {
  if (slideCount < 2) return 0;

  const trackRect = track.getBoundingClientRect();
  const trackCenter = trackRect.left + track.clientLeft + track.clientWidth / 2;
  let closestIndex = 0;
  let closestDistance = Number.POSITIVE_INFINITY;

  Array.from(track.children).forEach((slide, index) => {
    const slideRect = slide.getBoundingClientRect();
    const slideCenter = slideRect.left + slideRect.width / 2;
    const distance = Math.abs(slideCenter - trackCenter);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });

  return closestIndex;
}

export function MediaShow1({
  images = MEDIA_SHOW_IMAGES,
  ariaLabel = "Galerie d’images",
  className = "",
  autoPlay = true,
  intervalMs = 5000,
}: MediaShowProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pendingIndexRef = useRef<number | null>(null);
  const lastSettledIndexRef = useRef(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [autoOverride, setAutoOverride] = useState<boolean | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(true);
  const autoEnabled = autoOverride ?? autoPlay;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let animationFrame = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const supportsScrollEnd = "onscrollend" in track;

    const settle = () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }

      const index = getClosestSlideIndex(track, images.length);
      setCurrentIndex(index);
      pendingIndexRef.current = null;

      if (lastSettledIndexRef.current !== index) {
        lastSettledIndexRef.current = index;
        setAnnouncement(`${index + 1} sur ${images.length}`);
      }
    };

    const handleScroll = () => {
      if (!animationFrame) {
        animationFrame = requestAnimationFrame(() => {
          animationFrame = 0;
          setCurrentIndex(getClosestSlideIndex(track, images.length));
        });
      }

      if (!supportsScrollEnd) {
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(settle, 150);
      }
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    if (supportsScrollEnd) track.addEventListener("scrollend", settle);

    return () => {
      track.removeEventListener("scroll", handleScroll);
      if (supportsScrollEnd) track.removeEventListener("scrollend", settle);
      if (animationFrame) cancelAnimationFrame(animationFrame);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, [images.length]);

  const scrollToIndex = useCallback((index: number) => {
    const track = trackRef.current;
    const slide = track?.children.item(index);
    if (!track || !(slide instanceof HTMLElement)) return;

    const trackLeft = track.getBoundingClientRect().left + track.clientLeft;
    const targetLeft = slide.getBoundingClientRect().left - trackLeft + track.scrollLeft;
    if (Math.abs(targetLeft - track.scrollLeft) < 1) {
      pendingIndexRef.current = null;
      return;
    }

    pendingIndexRef.current = index;
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    track.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, []);

  const moveBy = (offset: number) => {
    if (images.length < 2) return;
    const baseIndex = pendingIndexRef.current ?? currentIndex;
    scrollToIndex((baseIndex + offset + images.length) % images.length);
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (
      !autoEnabled ||
      isHovered ||
      hasFocus ||
      isPointerDown ||
      prefersReducedMotion ||
      images.length < 2 ||
      !Number.isFinite(intervalMs) ||
      intervalMs <= 0
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.hidden) return;

      const track = trackRef.current;
      if (!track) return;

      const index = pendingIndexRef.current ?? getClosestSlideIndex(track, images.length);
      scrollToIndex((index + 1) % images.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    autoEnabled,
    hasFocus,
    images.length,
    intervalMs,
    isPointerDown,
    isHovered,
    prefersReducedMotion,
    scrollToIndex,
  ]);

  const isAutoRotating =
    autoEnabled &&
    !isHovered &&
    !hasFocus &&
    !isPointerDown &&
    !prefersReducedMotion &&
    images.length > 1 &&
    Number.isFinite(intervalMs) &&
    intervalMs > 0;

  return (
    <section
      role="region"
      aria-roledescription="carrousel"
      aria-label={ariaLabel}
      className={`w-full ${className}`.trim()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={() => setIsPointerDown(true)}
      onPointerUp={() => setIsPointerDown(false)}
      onPointerCancel={() => setIsPointerDown(false)}
      onFocusCapture={() => setHasFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setHasFocus(false);
        }
      }}
    >
      {images.length === 0 ? (
        <p className="rounded-lg bg-muted px-4 py-8 text-center text-sm text-muted-foreground">
          Aucune image disponible.
        </p>
      ) : (
        <>
          <div className="relative">
            <div
              ref={trackRef}
              role="group"
              aria-label="Diapositives"
              tabIndex={0}
              className="relative flex aspect-9/16 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth motion-reduce:scroll-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {images.map((image, index) => (
                <div
                  key={`${image.src}-${index}`}
                  role="group"
                  aria-roledescription="diapositive"
                  aria-label={`${index + 1} sur ${images.length}`}
                  className="relative h-full w-full flex-none snap-center overflow-hidden bg-muted"
                  style={{ position: "relative" }}
                >
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 768px"
                    unoptimized
                    loading={index === 0 ? "eager" : "lazy"}
                    className="object-cover"
                  />
                </div>
              ))}
            </div>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => moveBy(-1)}
                  aria-label="Image précédente"
                  className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full bg-white/90 text-slate-900 shadow hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700 focus-visible:ring-offset-2"
                >
                  <ArrowLeft aria-hidden="true" className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBy(1)}
                  aria-label="Image suivante"
                  className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full bg-white/90 text-slate-900 shadow hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700 focus-visible:ring-offset-2"
                >
                  <ArrowRight aria-hidden="true" className="size-5" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <nav aria-label="Choisir une image" className="flex justify-center gap-1">
                {images.map((image, index) => (
                  <button
                    key={`marker-${image.src}-${index}`}
                    type="button"
                    onClick={() => scrollToIndex(index)}
                    aria-label={`Afficher l’image ${index + 1}`}
                    aria-current={index === currentIndex ? "true" : undefined}
                    className="flex size-8 touch-manipulation items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700 focus-visible:ring-offset-2"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2.5 rounded-full transition-[width,border-radius] ${index === currentIndex
                        ? "w-5 rounded-full bg-cyan-700"
                        : "bg-slate-400"
                        }`}
                    />
                  </button>
                ))}
              </nav>

              {!prefersReducedMotion && (
                <button
                  type="button"
                  onClick={() => setAutoOverride(!autoEnabled)}
                  aria-label={
                    autoEnabled
                      ? "Mettre en pause le défilement automatique"
                      : "Reprendre le défilement automatique"
                  }
                  className="flex size-8 touch-manipulation items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700 focus-visible:ring-offset-2"
                >
                  {autoEnabled ? (
                    <Pause aria-hidden="true" className="size-4" />
                  ) : (
                    <Play aria-hidden="true" className="size-4" />
                  )}
                </button>
              )}
            </div>
          )}

          <p
            className="sr-only"
            role="status"
            aria-live={isAutoRotating ? "off" : "polite"}
            aria-atomic="true"
          >
            {announcement}
          </p>
        </>
      )}
    </section>
  );
}
