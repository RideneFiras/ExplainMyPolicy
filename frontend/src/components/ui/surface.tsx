import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A bento tile. Sizes are expressed as spans so a grid can mix one wide feature
 * with several supporting ones — the pattern that reads as "modern SaaS"
 * without needing an illustration for every claim.
 */
export function Tile({
  children,
  className,
  wide = false,
  tall = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
  tall?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-white/12 bg-white/[0.04] p-6",
        "backdrop-blur-sm transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.07]",
        wide && "md:col-span-2",
        tall && "md:row-span-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A screenshot presented as evidence: hairline, lift, no browser chrome. */
export function Shot({
  src,
  alt,
  caption,
  eager = false,
}: {
  src: string;
  alt: string;
  caption?: string;
  eager?: boolean;
}) {
  return (
    <figure className="m-0">
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        className="block w-full rounded-lg border border-white/15 shadow-[0_20px_60px_rgb(0_0_0/0.4)]"
      />
      {caption && (
        <figcaption className="mt-3 font-mono text-[0.68rem] uppercase tracking-[0.06em] text-[var(--on-seal-dim)]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
