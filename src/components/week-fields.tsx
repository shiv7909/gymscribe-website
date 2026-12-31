"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Field } from "@/components/ui";
import { plural } from "@/lib/format";
import { DAYS, MOVES, tidyWeek, type Day, type Move } from "@/lib/training";

const input = "min-h-12 w-full min-w-0 rounded-control border border-control bg-field px-3 text-base text-ink placeholder:text-muted focus:border-ink focus:outline-1 focus:-outline-offset-2 focus:outline-ink";

/** Monday to Sunday, one day open at a time. The form gets the whole week as one field. */
export function WeekFields({ week, onChange }: { week: Day[]; onChange: (week: Day[]) => void }) {
  const [open, setOpen] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const edit = (index: number, change: Partial<Day>) => onChange(week.map((day, i) => (i === index ? { ...day, ...change } : day)));
  const shown = tidyWeek(week);

  return (
    <div ref={box}>
      <input type="hidden" name="week" value={JSON.stringify(week)} />
      <datalist id="exercises">{MOVES.map((name) => <option key={name} value={name} />)}</datalist>
      <ul className="divide-y divide-line overflow-hidden rounded-control border border-line-strong">
        {week.map((day, i) => {
          const { title, moves } = shown[i];
          return (
            <li key={DAYS[i]}>
              <button
                type="button" aria-expanded={open === i} aria-controls={`day-${i}`} onClick={() => setOpen(open === i ? -1 : i)}
                className="group flex min-h-14 w-full items-center gap-4 px-4 py-2 text-left hover:bg-surface"
              >
                <span className="w-24 shrink-0 font-bold text-ink">{DAYS[i]}</span>
                <span className="min-w-0 grow text-sm break-words text-muted">
                  {title ? <><span className="text-ink">{title}</span>{moves.length > 0 && `, ${plural(moves.length, "exercise")}`}</> : "Rest day"}
                </span>
                <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-aria-expanded:rotate-180" />
              </button>
              {open === i && (
                <div id={`day-${i}`} className="space-y-4 px-4 pt-2 pb-5">
                  <Field
                    label={`${DAYS[i]} workout`} name={`title-${i}`} optional placeholder="Chest" maxLength={60} autoComplete="off"
                    hint="Leave everything empty for a rest day." value={day.title} onChange={(e) => edit(i, { title: e.target.value })}
                  />
                  <Moves day={DAYS[i]} moves={day.moves} onChange={(next) => edit(i, { moves: next })} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const MOST = 20;

function Moves({ day, moves, onChange }: { day: string; moves: Move[]; onChange: (moves: Move[]) => void }) {
  const list = useRef<HTMLUListElement>(null);
  const edit = (index: number, change: Partial<Move>) => onChange(moves.map((move, i) => (i === index ? { ...move, ...change } : move)));
  function focus(index: number, field: "name" | "amount") {
    const box = () => list.current?.querySelector<HTMLInputElement>(`[data-at="${index}-${field}"]`);
    if (box()) box()!.focus(); // at once, so fast typing never lands in the box before
    else setTimeout(() => box()?.focus()); // a new row isn't on the page yet
  }
  function add() {
    if (moves.length >= MOST) return;
    onChange([...moves, { name: "", amount: "" }]);
    focus(moves.length, "name");
  }
  /** Enter goes to the next box, and doesn't save a half-filled plan. */
  const enter = (index: number, field: "name" | "amount") => (event: KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (field === "name") focus(index, "amount");
    else if (index < moves.length - 1) focus(index + 1, "name");
    else add();
  };

  return (
    <div>
      {moves.length > 0 && (
        <ul ref={list} className="mb-3 space-y-2">
          {moves.map((move, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_6.5rem_2.75rem] gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_2.75rem]">
              <input
                data-at={`${i}-name`} aria-label={`${day} exercise ${i + 1}`} list="exercises" autoComplete="off" maxLength={80} placeholder="Exercise"
                value={move.name} onChange={(e) => edit(i, { name: e.target.value })} onKeyDown={enter(i, "name")} className={input}
              />
              <input
                data-at={`${i}-amount`} aria-label={`${day} exercise ${i + 1}, how much`} autoComplete="off" maxLength={40} placeholder="4 × 10"
                value={move.amount} onChange={(e) => edit(i, { amount: e.target.value })} onKeyDown={enter(i, "amount")} className={input}
              />
              <button
                type="button" aria-label={`Remove ${move.name || `exercise ${i + 1}`}`} onClick={() => onChange(moves.filter((_, n) => n !== i))}
                className="flex min-h-11 items-center justify-center rounded-control text-muted hover:bg-surface hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" small onClick={add} disabled={moves.length >= MOST}><Plus size={16} aria-hidden="true" />Add exercise</Button>
    </div>
  );
}
