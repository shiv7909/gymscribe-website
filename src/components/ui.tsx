import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { NumberInput } from "@/components/number-input";
import { ShallowLink } from "@/components/shallow-link";
import { initial } from "@/lib/format";

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" ");

const variants = {
  primary: "bg-primary text-white hover:bg-primary-active shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] disabled:shadow-none disabled:bg-disabled disabled:text-muted",
  secondary:
    "border border-line-strong text-ink hover:border-ink hover:bg-surface disabled:bg-transparent disabled:text-muted disabled:hover:border-line-strong",
  danger: "bg-bad text-white hover:bg-bad/80 disabled:bg-disabled disabled:text-muted",
  onDark: "border border-white/40 text-white hover:border-white disabled:border-white/20 disabled:text-hero-muted",
};
type Variant = keyof typeof variants;

export const buttonClass = (variant: Variant = "primary", small = false) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold whitespace-nowrap transition duration-300 ease-glide enabled:active:scale-[0.97]",
    small ? "min-h-11 px-4" : "min-h-12 px-6",
    variants[variant],
  );

type Look = { variant?: Variant; small?: boolean };

/** With `busy`, it shows that it is working and can't be pressed again. */
export const Button = ({ variant, small, className, busy, children, ...props }: ComponentProps<"button"> & Look & { busy?: boolean }) => (
  <button type="button" {...props} disabled={props.disabled || busy} className={cx(buttonClass(variant, small), className)}>
    {busy && <Spinner />}
    {children}
  </button>
);

export const Spinner = () => (
  <span aria-hidden="true" className="spinner size-4 shrink-0 rounded-[50%] border-2 border-current border-r-transparent" />
);

/** With `off`, it shows as a greyed-out button that can't be pressed. */
export const ButtonLink = ({ variant, small, className, off, shallow, ...props }: Omit<ComponentProps<typeof Link>, "href"> & Look & {
  href: string; off?: boolean;
  /** For a link that only opens a dialog or changes a filter on the page it is on. */
  shallow?: boolean;
}) => {
  if (off) return <Button disabled variant={variant} small={small} className={className} aria-label={props["aria-label"]}>{props.children}</Button>;
  const To = shallow ? ShallowLink : Link;
  return <To {...props} className={cx(buttonClass(variant, small), className)} />;
};

export const textLinkClass = "font-bold text-link underline-offset-4 hover:underline";

export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:mb-8">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="-ml-1 mb-1 inline-flex min-h-11 items-center px-1 text-sm text-muted hover:text-ink"
          >
            <span aria-hidden="true" className="mr-2">←</span>
            {back.label}
          </Link>
        )}
        <h1 className="text-2xl leading-tight font-light tracking-tight break-words lg:text-[2rem]">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function Card({
  title,
  action,
  className,
  children,
}: {
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("min-w-0 rounded-card border border-line bg-panel p-5 lg:p-7", className)}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-normal">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const tones = {
  good: "bg-good-tint text-good-active",
  warn: "bg-warn-tint text-warn",
  bad: "bg-bad-tint text-bad-active",
  neutral: "bg-surface text-muted",
};
export type Tone = keyof typeof tones;

export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx("inline-block rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap", tones[tone])}>
    {children}
  </span>
);

/** The same colour for the same number of days left, on every page. */
export const daysTone = (days: number): Tone => (days <= 0 ? "bad" : days <= 7 ? "warn" : "good");

export const statusTone = (status: string): Tone =>
  ({ Active: "good", Expired: "bad", Paid: "good", Partial: "warn", Pending: "warn", Overdue: "bad" } as const)[
    status as "Active"
  ] ?? "neutral";

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  if (src) {
    return (
      // Signed links change every hour, so the image optimizer would never reuse one.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" loading="lazy" style={style} className="shrink-0 rounded-[50%] bg-surface object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="inline-flex shrink-0 items-center justify-center rounded-[50%] bg-primary-tint font-bold text-link"
    >
      {initial(name)}
    </span>
  );
}

export function EmptyState({
  title,
  children,
  action,
  heading: Heading = "h2",
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Use h1 when this is the whole page. */
  heading?: "h1" | "h2";
}) {
  return (
    <div className="rounded-card border border-line bg-panel px-6 py-14 text-center">
      <Heading className="text-lg">{title}</Heading>
      {children && <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function DataList({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 py-3 text-sm first:pt-0 last:pb-0">
          <dt className="shrink-0 font-normal text-muted">{label}</dt>
          <dd className="num min-w-0 text-right font-bold break-words text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const control =
  "min-h-12 w-full rounded-control border border-control bg-field px-4 text-base text-ink placeholder:text-muted focus:border-ink focus:outline-1 focus:-outline-offset-2 focus:outline-ink transition-colors";

type FieldProps = { label: string; hint?: string; optional?: boolean };

function FieldShell({ label, hint, optional, id, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm text-ink">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, optional, ...props }: FieldProps & ComponentProps<"input"> & { name: string }) {
  const id = props.id ?? props.name;
  const Input = props.type === "number" ? NumberInput : "input";
  return (
    <FieldShell {...{ label, hint, optional, id }}>
      <Input
        {...props}
        id={id}
        required={!optional}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={cx(control, props.className)}
      />
    </FieldShell>
  );
}

export function TextArea({ label, hint, optional, ...props }: FieldProps & ComponentProps<"textarea"> & { name: string }) {
  const id = props.id ?? props.name;
  return (
    <FieldShell {...{ label, hint, optional, id }}>
      <textarea
        rows={3}
        {...props}
        id={id}
        required={!optional}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={cx(control, "py-3")}
      />
    </FieldShell>
  );
}

export function Select({ label, hint, optional, ...props }: FieldProps & ComponentProps<"select"> & { name: string }) {
  const id = props.id ?? props.name;
  return (
    <FieldShell {...{ label, hint, optional, id }}>
      <select
        {...props}
        id={id}
        required={!optional}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={control}
      />
    </FieldShell>
  );
}

/** One radio button with a title and a short explanation. */
export const Choice = ({ title, detail, ...props }: Omit<ComponentProps<"input">, "title"> & { title: string; detail: ReactNode }) => (
  <label className={cx("flex gap-3 px-4 py-3", props.disabled ? "text-muted" : "cursor-pointer text-ink hover:bg-surface")}>
    <input type="radio" {...props} className="mt-1 size-4 shrink-0 accent-link" />
    <span>
      <span className="block font-bold">{title}</span>
      <span className="block text-sm font-normal text-muted">{detail}</span>
    </span>
  </label>
);

export const FormError = ({ children }: { children?: ReactNode }) => (
  <p role="alert" className={children ? "rounded-control bg-bad-tint px-4 py-3 text-sm font-normal text-ink" : "sr-only"}>
    {children}
  </p>
);
