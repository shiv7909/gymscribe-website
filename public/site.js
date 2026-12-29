const $ = (id) => document.getElementById(id);
const rupees = (n) => "₹" + n.toLocaleString("en-IN");

// The register: each handwritten line opens its answer.
const rows = [...document.querySelectorAll(".row")];
function open(row) {
  for (const other of rows) {
    const on = other === row;
    other.setAttribute("aria-selected", on);
    other.tabIndex = on ? 0 : -1;
    $(other.getAttribute("aria-controls")).hidden = !on;
  }
}
rows.forEach((row, i) => {
  row.addEventListener("click", () => {
    open(row);
    // On phones the answer sits under the register and may be off the screen.
    document.querySelector(".answer").scrollIntoView({ block: "nearest" });
  });
  row.addEventListener("keydown", (event) => {
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = rows[(to + rows.length) % rows.length];
    open(next);
    next.focus();
  });
});

// The sum: one month at a gym where everyone is on a 1 month plan. Each member pays once (a receipt) and is
// reminded 3 days before the end. Those who pay late are also reminded on the last day and 2 days after it.
const yearPrice = +$("sum").dataset.yearPrice;
const count = (n) => n.toLocaleString("en-IN");
function sum() {
  const members = +$("members").value;
  const fee = +$("fee").value;
  $("late").max = members; // no more late payers than members
  const late = +$("late").value;
  $("members-out").value = count(members);
  $("fee-out").value = rupees(fee);
  $("late-out").value = count(late);
  for (const slider of ["members", "fee", "late"].map($)) slider.style.setProperty("--at", `${(100 * (slider.value - slider.min)) / (slider.max - slider.min)}%`);
  $("sent").textContent = count(2 * members + 2 * late);
  $("n-receipts").textContent = $("n-before").textContent = count(members);
  $("n-today").textContent = $("n-after").textContent = count(late);
  $("late-total").textContent = rupees(fee * late);
  $("cost").textContent = `${rupees(Math.round(yearPrice / 12))} a month`;
}
$("sum").addEventListener("input", sum);
sum();

// The WhatsApp message, written as you type.
function write() {
  const name = $("f-name").value.trim();
  const gym = $("f-gym").value.trim();
  const size = $("f-size").value;
  const who = name && gym ? `I’m ${name} from ${gym}.` : name ? `I’m ${name}.` : gym ? `I run ${gym}.` : "";
  const message = ["Hi,", who, size && `We have ${size} members.`, "I’d like to try GymScribe free for 30 days."].filter(Boolean).join(" ");
  $("preview").textContent = message;
  $("text").value = message;
}
$("hello").addEventListener("input", write);
write();
