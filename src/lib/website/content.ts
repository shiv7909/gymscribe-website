/** What an owner can put on their website, and the rules for it. Used by the form, the server and the pages. */

export const TEMPLATES = ["iron", "steel", "plate", "bell", "titan", "pulse", "rope", "bloom"] as const;
export type Template = (typeof TEMPLATES)[number];

/** The templates by the kind of gym they suit, each with its picture. The first of each kind is the one we pick for an owner. */
export const KINDS: { kind: string; name: string; feel: string; templates: [template: Template, name: string, detail: string][] }[] = [
  { kind: "Bodybuilding and strength", name: "Bodybuilding gym", feel: "Dark and heavy", templates: [
    ["iron", "Iron", "Dark, with a heavy barbell."],
    ["plate", "Plate", "Dark, with weight plates that carry your gym’s name."],
    ["bell", "Bell", "Dark, with heavy kettlebells."],
    ["titan", "Titan", "Light stone, with marble weights and gold lines."],
  ] },
  { kind: "Fitness gyms", name: "Fitness gym", feel: "Weights, machines and all kinds of members", templates: [
    ["steel", "Steel", "Dark and cool, with black dumbbells."],
    ["pulse", "Pulse", "White, with bright weights that move when you touch them."],
    ["rope", "Rope", "Green, with battle ropes that shake when you touch them."],
  ] },
  { kind: "Women’s gyms", name: "Women’s gym", feel: "Light and soft", templates: [
    ["bloom", "Bloom", "Soft pink, with a flower."],
  ] },
];
export const kindOf = (template: Template) => KINDS.find((k) => k.templates.some(([t]) => t === template))!;

/** Name, colour, and the text colour that can be read on it. */
export const COLORS: Record<Template, [name: string, main: string, on: string][]> = {
  iron: [["Ember", "#ff6a2b", "#1a0d06"], ["Electric lime", "#b9ec3b", "#141a04"], ["Ice blue", "#58b7ff", "#04131f"], ["Racing red", "#d92a32", "#fff"]],
  titan: [["Gold", "#b8862b", "#1a1204"], ["Copper", "#a94f32", "#fff"], ["Lapis", "#2b4a9b", "#fff"], ["Malachite", "#1a7360", "#fff"]],
  steel: [["Blue", "#3f8cff", "#04101f"], ["Orange", "#ff7a1f", "#1c0b00"], ["Green", "#35c26b", "#04180b"], ["White", "#f1f3f5", "#14171b"]],
  plate: [["Red", "#d42f26", "#fff"], ["Yellow", "#f4c020", "#1c1500"], ["Blue", "#2b62d9", "#fff"], ["Green", "#137a48", "#fff"]],
  bell: [["Yellow", "#f7c51e", "#1b1500"], ["Red", "#db322a", "#fff"], ["Lime", "#a8d92f", "#141b02"], ["Sky", "#55b9f3", "#04141f"]],
  rope: [["Tangerine", "#f2601f", "#1c0900"], ["Grape", "#6a35c9", "#fff"], ["Berry", "#c9245f", "#fff"], ["Navy", "#1f3f8f", "#fff"]],
  pulse: [["Cobalt", "#3a45ff", "#fff"], ["Violet", "#8b2be2", "#fff"], ["Forest", "#0a7a55", "#fff"], ["Crimson", "#d3264f", "#fff"]],
  bloom: [["Lotus pink", "#c93274", "#fff"], ["Marigold", "#e07a10", "#1d0f02"], ["Jamun", "#8a3fc4", "#fff"], ["Teal", "#0a7d79", "#fff"]],
};

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** `photos`: the main photo and 20 more. */
export const LIMITS = { photos: 21, offers: 6, reviews: 8, coaches: 8, results: 12, awards: 8, facts: 3, questions: 8 };
/** What a gym can tick. Shown on the website in this order, with these words. */
export const FACILITIES = ["AC", "Parking", "Changing room", "Lockers", "Shower", "Steam bath", "Cardio machines", "Free weights", "Women trainer", "Diet plan", "Drinking water", "Supplement shop", "Power backup", "CCTV", "Music", "Wi-Fi"];
/** How a member can pay. */
export const PAY = ["UPI", "Cash", "Card", "Bank transfer", "EMI"];
export const WHO = { all: "Men and women", women: "Only women", men: "Only men" };

/** How a visitor can reach the gym. The owner picks at least one. "form" comes to Enquiries in GymScribe. */
export const CONTACT = ["form", "whatsapp", "call"] as const;
export type ContactWay = (typeof CONTACT)[number];

export type Pair = { title: string; text: string };
/** With a file name inside the gym's own photo folder, or empty. */
export type Person = Pair & { photo: string };
export type Content = {
  trial: boolean;
  contact: ContactWay[];
  headline: string;
  intro: string;
  /** An offer for now, like "Join for 3 months, get 1 month free". It goes away by itself after `deal_until` (2027-01-31). */
  deal: string;
  deal_until: string;
  about_title: string;
  about: string;
  facts: Pair[];
  offers: Pair[];
  /** The person who runs the gym: name, a few words from them, and a photo. Shown in "About us". */
  owner: Person;
  has: string[];
  /** Facilities that aren't in our list, with commas between them. */
  has_more: string;
  /** One machine or weight a line, or with commas between them. */
  machines: string;
  joining: string;
  training: string;
  /** What every plan gives, and the gym's rules, one a line. */
  includes: string;
  rules: string;
  /** What the gym sells, like supplements. */
  store: string;
  /** Monday to Sunday, each like "6 am HIIT, 7 pm Zumba". */
  week: string[];
  reviews: Pair[];
  /** From the gym's Google page: "4.8", and how many people rated it. */
  rating: string;
  rated_by: string;
  /** What happens on the first day, one step a line. */
  first_day: string;
  /** What people ask before they join, with the answers. */
  questions: Pair[];
  /** A name or a photo is enough for these two. */
  results: Person[];
  awards: Person[];
  coaches: Person[];
  /** File names inside the gym's own photo folder, never links. */
  photos: string[];
  logo: string;
  address: string;
  city: string;
  /** "Opposite SBI bank, near metro pillar 210. Parking behind the building." */
  landmark: string;
  pay: string[];
  who: "" | keyof typeof WHO;
  /** Monday to Saturday. */
  hours: string;
  sunday: string;
  ladies: string;
  phone: string;
  map: string;
  /** The map on the page. An owner can hide it when Google shows the wrong place. */
  show_map: boolean;
  instagram: string;
  youtube: string;
};

const FILE = /^[a-z0-9_-]{1,60}\.(jpg|png)$/;
const link = (value: string, hosts: RegExp) => {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === "https:" && !url.username && !url.port && hosts.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
};
export const mapLink = (value: string) => link(value, /^(maps\.app\.goo\.gl|goo\.gl|maps\.google\.(com|co\.in)|www\.google\.(com|co\.in)|google\.com|g\.page|share\.google)$/);
export const videoLink = (value: string) => link(value, /^((www\.|m\.)?youtube\.com|youtu\.be)$/);
/** The video's own id, when the link is one video and not a channel. */
export const videoId = (value: string) => {
  if (!videoLink(value)) return "";
  const url = new URL(videoLink(value));
  const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.pathname === "/watch" ? url.searchParams.get("v") : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? id : "";
};
export const instagramName = (value: string) =>
  /^@?([\w.]{1,30})$/.exec(value)?.[1] ?? /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]{1,30})\/?(?:\?.*)?$/i.exec(value)?.[1] ?? "";
export const tenDigits = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : "";
};

/** Turns anything into safe, complete content. What is stored is never trusted to have the right shape. */
export function cleanContent(raw: unknown): Content {
  const from = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const words = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  const file = (value: unknown) => (typeof value === "string" && FILE.test(value) ? value : "");
  const pairs = (key: "facts" | "offers" | "reviews" | "questions", title: number, text: number) =>
    list(from[key])
      .map((item) => ({ title: words(item?.title, title), text: words(item?.text, text) }))
      .filter((item) => (key === "reviews" ? item.text : item.title))
      .slice(0, LIMITS[key]);
  const people = (key: "results" | "awards" | "coaches", title: number, text: number) =>
    list(from[key]).map((item) => ({ title: words(item?.title, title), text: words(item?.text, text), photo: file(item?.photo) })).filter((item) => item.title || (key !== "coaches" && item.photo)).slice(0, LIMITS[key]);
  const owner = (from.owner ?? {}) as Record<string, unknown>;
  const ways = CONTACT.filter((one) => list(from.contact).includes(one));
  return {
    trial: from.trial === true,
    contact: ways.length ? ways : [...CONTACT],
    headline: words(from.headline, 60),
    intro: words(from.intro, 200),
    deal: words(from.deal, 100),
    deal_until: /^\d{4}-\d{2}-\d{2}$/.test(words(from.deal_until, 10)) && !Number.isNaN(Date.parse(words(from.deal_until, 10))) ? words(from.deal_until, 10) : "",
    about_title: words(from.about_title, 80),
    about: words(from.about, 1200),
    facts: pairs("facts", 40, 20).filter((item) => item.text),
    offers: pairs("offers", 40, 240),
    owner: { title: words(owner.title, 50), text: words(owner.text, 240), photo: file(owner.photo) },
    has: FACILITIES.filter((one) => list(from.has).includes(one)),
    has_more: words(from.has_more, 200),
    machines: words(from.machines, 500),
    joining: words(from.joining, 40),
    training: words(from.training, 60),
    includes: words(from.includes, 300),
    rules: words(from.rules, 800),
    store: words(from.store, 300),
    week: DAYS.map((_, i) => words(list(from.week)[i], 200)),
    reviews: pairs("reviews", 60, 300),
    rating: /^[1-5]([.]\d)?$/.test(words(from.rating, 3)) && Number(from.rating) <= 5 ? words(from.rating, 3) : "",
    rated_by: words(from.rated_by, 9).replace(/\D/g, "").replace(/^0+/, ""),
    first_day: words(from.first_day, 500),
    questions: pairs("questions", 120, 400).filter((item) => item.text),
    results: people("results", 50, 120),
    awards: people("awards", 80, 120),
    coaches: people("coaches", 50, 120),
    photos: [...new Set(list(from.photos).filter((name): name is string => typeof name === "string" && FILE.test(name)))].slice(0, LIMITS.photos),
    logo: file(from.logo),
    address: words(from.address, 200),
    city: words(from.city, 40),
    landmark: words(from.landmark, 200),
    pay: PAY.filter((one) => list(from.pay).includes(one)),
    who: typeof from.who === "string" && Object.hasOwn(WHO, from.who) ? (from.who as keyof typeof WHO) : "",
    hours: words(from.hours, 120),
    sunday: words(from.sunday, 60),
    ladies: words(from.ladies, 60),
    phone: tenDigits(words(from.phone, 20)),
    map: mapLink(words(from.map, 400)),
    show_map: from.show_map !== false,
    instagram: instagramName(words(from.instagram, 100)),
    youtube: videoLink(words(from.youtube, 200)),
  };
}

/** Every picture this website uses. */
export const filesOf = (c: Content) => [...c.photos, c.logo, ...[c.owner, ...c.coaches, ...c.results, ...c.awards].map((p) => p.photo)].filter(Boolean);

/** "Balaji Power Gym" becomes "balajipowergym", ready to be an address. */
export const slugFrom = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").slice(0, 40);
/** What someone types into the address box, with spaces turned into dashes. */
export const typedSlug = (value: string) => value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40);

export const isTemplate = (value: unknown): value is Template => TEMPLATES.includes(value as Template);
export const isColor = (value: number) => Number.isInteger(value) && value >= 0 && value <= 3;
