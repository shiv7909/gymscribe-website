/** Small readers for submitted forms. The database makes the final checks. */
export const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

/** undefined when left empty, NaN when it isn't a number. */
export const amount = (form: FormData, name: string) => {
  const value = text(form, name);
  return value === "" ? undefined : Number(value);
};

export const isAmount = (value: number | undefined) =>
  value === undefined || (Number.isFinite(value) && value >= 0);
