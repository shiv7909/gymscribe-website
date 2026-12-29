import { site } from "@/lib/site";

/** A square G holding a barbell. The app icons are the same shapes in white and yellow on navy. */
export const Logo = ({ size = 32, name = true }: { size?: number; name?: boolean }) => (
  <span className="inline-flex items-center gap-3 font-bold text-ink">
    <svg
      width={size} height={size} viewBox="0 0 76 76" className="shrink-0"
      {...(name ? { "aria-hidden": true } : { role: "img", "aria-label": site.name })}
    >
      <path className="fill-ink" d="M64 2H0V74H64V52H50V60H14V16H64Z" />
      <path className="fill-[#4d93f5]" d="M32 24H40V34H62V24H70V34H76V42H70V52H62V42H40V52H32V42H26V34H32Z" />
    </svg>
    {name && <span className="text-lg">{site.name}</span>}
  </span>
);
