import { useId } from "react";

/**
 * The Creative Studio OS mark: a clapperboard on a lime tile, with striped arm and band.
 * It is the only place the stripe sits on lime; elsewhere the stripe is a thin accent band.
 */
export function BrandMark({ size = 32 }: { size?: number }) {
  const id = useId();
  const arm = `${id}-arm`;
  const band = `${id}-band`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="Creative Studio OS">
      <defs>
        <clipPath id={arm}>
          <rect x="7" y="8" width="18" height="4" rx="1" />
        </clipPath>
        <clipPath id={band}>
          <rect x="7" y="14.5" width="18" height="3.5" />
        </clipPath>
      </defs>
      <rect width="32" height="32" rx="8" fill="var(--color-primary)" />
      <g transform="rotate(-14 7 12)">
        <rect x="7" y="8" width="18" height="4" rx="1" fill="var(--color-base-100)" />
        <path clipPath={`url(#${arm})`} fill="var(--color-primary)" d="M11 8h3l-3 4H8zM17 8h3l-3 4h-3zM23 8h3l-3 4h-3z" />
      </g>
      <rect x="7" y="14.5" width="18" height="10.5" rx="1.5" fill="var(--color-base-100)" />
      <path clipPath={`url(#${band})`} fill="var(--color-primary)" d="M10 14.5h3l-3 3.5H7zM16 14.5h3l-3 3.5h-3zM22 14.5h3l-3 3.5h-3z" />
    </svg>
  );
}

/** The clapper stripe: the shell's signature band. Decorative only. */
export function SlateStripe() {
  return <div className="stripe h-1.5 w-full" aria-hidden="true" />;
}
