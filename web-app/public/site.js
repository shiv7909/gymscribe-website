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

// The sum. The monthly price comes from the 12 month plan.
const yearPrice = +$("sum").dataset.yearPrice;
function sum() {
  const fee = +$("fee").value;
  const late = +$("late").value;
  const months = (fee * 12) / yearPrice;
  $("fee-out").value = rupees(fee);
  $("late-out").value = late;
  $("late-total").textContent = rupees(fee * late);
  const members = Math.ceil(yearPrice / 12 / fee);
  $("worth").textContent = months >= 1
    ? `One member’s fee pays for ${Math.floor(months) === 1 ? "a month" : `${Math.floor(months)} months`} of GymScribe on the 12 month plan.`
    : `${members} members’ fees pay for a month of GymScribe on the 12 month plan.`;
}
$("sum").addEventListener("input", sum);
sum();

// The WhatsApp message, written as you type.
function write() {
  const name = $("f-name").value.trim();
  const gym = $("f-gym").value.trim();
  const size = $("f-size").value;
  const who = name && gym ? `I’m ${name} from ${gym}.` : name ? `I’m ${name}.` : gym ? `I run ${gym}.` : "";
  const message = ["Hi,", who, size && `We have ${size} members.`, "I’d like to try GymScribe free for 40 days."].filter(Boolean).join(" ");
  $("preview").textContent = message;
  $("text").value = message;
}
$("hello").addEventListener("input", write);
write();
