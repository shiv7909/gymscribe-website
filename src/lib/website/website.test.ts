import { describe, expect, it } from "vitest";
import { cleanContent, COLORS, filesOf, instagramName, KINDS, mapLink, slugFrom, TEMPLATES, typedSlug, videoId, videoLink } from "./content";
import { openNow } from "../../../website/templates/open.js";
import { samples } from "./samples";
import { gymSite, render, sitePlans, type WebsiteRow } from "./site";

const base = "https://x.supabase.co";
const row = (more: Partial<WebsiteRow> = {}): WebsiteRow => ({
  folder: "gym1", slug: "balaji", template: "iron", color: 0, content: {}, gym_name: "Balaji Power Gym", phone: "+91 90000 12345",
  address: "42 Example Street", city: "Pune", plans: [], ...more,
});
const live = (more: Partial<WebsiteRow> = {}) => render(gymSite(row(more), base, "live"));
const all = TEMPLATES;
const plan = (plan_name: string, duration_months: number, price: number) => ({ plan_name, duration_months, price, description: null });

describe("a gym's website", () => {
  it.each(all)("%s: a brand new site shows only what is true, and nothing from the samples", (template) => {
    const page = live({ template, plans: [plan("1 Month", 1, 1500)] });
    for (const words of ["Balaji Power Gym", "42 Example Street", "1 Month", "₹1,500", "tel:+919000012345"]) expect(page).toContain(words);
    const s = samples[template];
    for (const words of [s.gym, s.address.split("\n")[0], ...s.reviews.map((r) => r.text), ...s.coaches.map((c) => c.title)]) expect(page).not.toContain(words);
    expect(page.match(/\/img\/[^"]+/g)).toEqual([`/img/${template}-hero.webp`]); // only the template's own picture
    for (const words of ["free", "sample", "noindex", "undefined", "[object", "null"]) expect(page.toLowerCase()).not.toContain(words);
  });

  it.each(all)("%s: what an owner types can't become code", (template) => {
    const evil = `"><script>alert(1)</script><img src=x onerror=alert(1)>'`;
    const pair = [{ title: evil, text: evil }];
    const page = live({
      template, gym_name: evil, address: evil, city: evil, plans: [{ ...plan(evil, 3, 1), description: evil }],
      content: { headline: evil, intro: evil, about_title: evil, about: evil, facts: pair, offers: pair, reviews: pair, coaches: pair, address: evil, hours: evil, sunday: evil, ladies: evil, who: evil, deal: evil, deal_until: evil, has: [evil], machines: evil, joining: evil, training: evil, results: [{ title: evil, text: evil, photo: evil }], awards: [{ title: evil, text: evil, photo: evil }], owner: { title: evil, text: evil, photo: evil }, has_more: evil, includes: evil, rules: evil, store: evil, map: "javascript:alert(1)", instagram: evil, youtube: "javascript:alert(1)", rating: evil, rated_by: evil, first_day: evil, questions: pair, pay: [evil], landmark: evil, photos: ["../x.jpg", evil], logo: evil },
    });
    expect(page).not.toMatch(/<script>|<img src=x|javascript:/);
    expect(page.match(/<\/script>/g)).toHaveLength(2); // the page's own two
  });

  it("offers every template once, with buttons that can be read in every colour", () => {
    expect(KINDS.flatMap((k) => k.templates.map(([t]) => t)).sort()).toEqual([...TEMPLATES].sort());
    const light = (hex: string) => {
      const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const [template, colors] of Object.entries(COLORS)) for (const [name, main, on] of colors) {
      const [low, high] = [light(main), light(on)].sort((a, b) => a - b);
      expect((high + 0.05) / (low + 0.05), `${template} ${name}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("copes with content of any shape", () => {
    for (const content of [null, "x", 5, [], { offers: "x", reviews: [null, 5, { text: 7 }], photos: [{}], trial: "yes" }]) {
      expect(cleanContent(content)).toEqual(cleanContent({}));
      expect(live({ content })).toContain("Balaji Power Gym");
    }
    expect(live({ template: "nope", color: 77 })).toContain("iron.css");
  });

  it("uses the gym's own photos and links", () => {
    const page = live({ content: { photos: ["photo_1.jpg"], logo: "logo_1.png", instagram: "@iron.temple", map: "https://maps.app.goo.gl/abc", trial: true } });
    for (const words of [`${base}/storage/v1/object/public/gym_websites/gym1/photo_1.jpg`, "logo_1.png", "https://www.instagram.com/iron.temple/", "https://maps.app.goo.gl/abc", "Book a free trial"]) expect(page).toContain(words);
  });

  it.each(all)("%s: its 3D picture comes first, then the name, one button, the prices and the gym's photos", (template) => {
    const page = live({ template, content: { photos: ["photo_1.jpg", "photo_2.jpg"] }, plans: [plan("1 Month", 1, 1500)] });
    const places = [`${template}-hero.webp`, "<h1", 'class="btn big"', 'id="plans"', "gym1/photo_1.jpg", "gym1/photo_2.jpg", 'id="visit"'].map((one) => page.indexOf(one, page.indexOf("<main")));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(0);
    for (const words of ['id="scene"', `/js/${template}.js`]) expect(page).toContain(words);
  });

  it.each(all)("%s: shows what makes this gym different", (template) => {
    const content = {
      has: ["Parking", "AC", "Helicopter"], machines: "Dumbbells up to 50 kg, 6 squat racks\n8 treadmills", joining: "₹500, only once", training: "From ₹5,000 a month", who: "all",
      hours: "5 am to 10 pm", sunday: "Closed", ladies: "11 am to 3 pm", deal: "Diwali offer", deal_until: "2999-01-31", facts: [{ title: "Members", text: "350" }, { title: "Open since", text: "2016" }],
      coaches: [{ title: "Ravi", text: "Strength", photo: "photo_7.jpg" }, { title: "Asha", text: "Yoga", photo: "https://evil.example/x.jpg" }], results: [{ title: "Kiran", text: "Lost 14 kg", photo: "photo_8.jpg" }],
    };
    const page = live({ template, content, plans: [plan("1 Month", 1, 1500)] });
    for (const words of ["<li>AC</li><li>Parking</li>", "<li>6 squat racks</li><li>8 treadmills</li>", "₹500, only once", "From ₹5,000 a month", "Men and women", "5 am to 10 pm", "Closed", "11 am to 3 pm", "Diwali offer", "31 Jan 2999", "Yoga", "350", "gym1/photo_7.jpg", "gym1/photo_8.jpg", "Lost 14 kg"]) expect(page).toContain(words);
    for (const words of ["Helicopter", "evil.example", 'data-count="2016"']) expect(page).not.toContain(words);
    expect(live({ template, content: { ...content, deal_until: "2020-01-31" } })).not.toContain("Diwali offer");
  });

  it.each(all)("%s: shows achievements, supplements, rules, the owner and a map", (template) => {
    const content = {
      owner: { title: "Raghav", text: "Ask me", photo: "photo_1.jpg" }, awards: [{ title: "Mr. Telangana", photo: "photo_2.jpg" }, { title: "", photo: "photo_3.jpg" }, { title: "", photo: "" }],
      results: [{ photo: "photo_4.jpg" }], has: ["AC"], has_more: "Sauna, ac, Boxing ring", includes: "Zumba, Diet plan", rules: "Bring a towel, please\nNo refunds", store: "Whey protein",
    };
    const page = live({ template, content, plans: [plan("1 Month", 1, 1500)] });
    for (const words of ["Ask me", "Raghav", "Our achievements", "Mr. Telangana", "photo_3.jpg", "photo_4.jpg", "<li>AC</li><li>Sauna</li><li>Boxing ring</li>", "All plans include", "<li>Zumba</li><li>Diet plan</li>", "<li>Bring a towel, please</li><li>No refunds</li>", "Whey protein", "https://wa.me/919000012345?text=", "https://www.google.com/maps?q=Balaji%20Power%20Gym"]) expect(page).toContain(words);
    expect(page).not.toContain("<h3></h3>");
    expect(live({ template, content: { ...content, show_map: false } })).not.toContain("<iframe");
    for (const words of ["Our achievements", "Supplements", "Gym rules", "All plans include"]) expect(live({ template })).not.toContain(words);
  });

  it.each(all)("%s: answers what visitors ask first", (template) => {
    const content = {
      rating: "4.8", rated_by: "1,210", first_day: "Bring a towel\nMeet the trainer", questions: [{ title: "Can I pause?", text: "Yes, once." }, { title: "No answer yet", text: "" }], pay: ["Cash", "UPI", "Bitcoin"], landmark: "Opposite SBI bank",
      hours: "5 am to 10 pm", sunday: "Closed", youtube: "https://youtu.be/dQw4w9WgXcQ", machines: "6,000 kg of plates, 6 racks",
    };
    const page = live({ template, content });
    for (const words of ['<b class="star">4.8</b> on Google, 1,210 ratings', "<li>6,000 kg of plates</li><li>6 racks</li>", "<li>Bring a towel</li><li>Meet the trainer</li>", "Can I pause?", "Yes, once.", "UPI, Cash", "Opposite SBI bank", 'data-hours="5 am to 10 pm" data-sunday="Closed"', 'data-video="dQw4w9WgXcQ"', 'aria-label="Contact"']) expect(page).toContain(words);
    for (const words of ["No answer yet", "Bitcoin", "ytimg"]) expect(page).not.toContain(words);
    for (const words of ["on Google", "Your first day", "Good to know", "You can pay by", "See the gym"]) expect(live({ template })).not.toContain(words);
  });

  it.each(all)("%s: shows only the ways to contact the gym that the owner chose", (template) => {
    const coaches = [{ title: "Ravi", text: "Strength" }], has = (contact?: string[]) => {
      const page = live({ template, content: { contact, coaches, store: "Whey" } });
      return { form: page.includes('name="phone"'), whatsapp: page.includes("wa.me") || page.includes("WhatsApp"), call: page.includes("tel:"), trainer: page.includes('data-topic="Trainer Ravi"') };
    };
    expect(has()).toEqual({ form: true, whatsapp: true, call: true, trainer: true }); // websites made before there was a choice
    expect(has(["form"])).toEqual({ form: true, whatsapp: false, call: false, trainer: true });
    expect(has(["whatsapp"])).toEqual({ form: false, whatsapp: true, call: false, trainer: true });
    expect(has(["call"])).toEqual({ form: false, whatsapp: false, call: true, trainer: false });
    expect(live({ template, phone: null, content: { contact: ["call"] } })).toContain('name="phone"'); // no number to call
  });

  it("keeps 20 photos, and shows eight of them first", () => {
    const photos = Array.from({ length: 30 }, (_, i) => `photo_${i}.jpg`);
    expect(cleanContent({ photos }).photos).toHaveLength(20);
    expect(live({ content: { photos } })).toContain("See 12 more photos");
    expect(live({ content: { photos: photos.slice(0, 9) } })).not.toContain("more photos");
  });

  it("only takes a real rating, and a link to one video", () => {
    expect(["4.8", "5", "5.1", "0", "9", "48", "4.85", "x"].map((rating) => cleanContent({ rating }).rating)).toEqual(["4.8", "5", "", "", "", "", "4.8", ""]);
    expect(["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5", "youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/@irongym", "https://evil.com/watch?v=dQw4w9WgXcQ", ""].map(videoId)).toEqual(["dQw4w9WgXcQ", "dQw4w9WgXcQ", "", "", ""]);
  });

  it("knows when the gym is open, by the clock in India", () => {
    const at = (day: number, time: string) => new Date(`2026-12-${day}T${time}:00+05:30`); // the 27th is a Sunday
    const says = (hours: string, when: Date, sunday = "") => openNow(hours, sunday, when)?.text;
    expect(says("5 am to 10 pm", at(28, "21:59"))).toBe("Open now, till 10 pm");
    expect(says("5 am to 10 pm", at(28, "22:00"))).toBe("Closed now");
    expect(says("5:30 am to 11 am, 4 pm to 10.30 pm", at(28, "13:00"))).toBe("Closed now, opens at 4 pm");
    expect(says("5 am - 12 am", at(28, "23:30"))).toBe("Open now, till 12 am");
    expect(says("5 am to 10 pm", at(27, "09:00"), "Closed")).toBe("Closed today");
    expect(says("Open 24 hours", at(28, "03:00"))).toBe("Open 24 hours");
    for (const unsure of ["", "Morning and evening", "5 to 10", "25 am to 3 pm", "5 am to 10 pm, call us"]) expect(says(unsure, at(28, "09:00"))).toBeUndefined();
    expect(says("5 am to 10 pm", at(27, "09:00"))).toBeUndefined();
  });

  it.each(all)("%s: has no list of classes, also when an older draft has one", (template) => {
    for (const page of [live({ template, content: { week: ["7 am HIIT"] } }), render(samples[template])]) expect(page).not.toMatch(/Classes this week|HIIT<|id="classes"/);
  });

  it.each(all)("%s: shows a half day on Sunday, and is closed after it", (template) => {
    const page = live({ template, content: { hours: "5 am to 10 pm", sunday: "7 am to 11 am" } });
    for (const words of ["<span>Sunday</span><b>7 am to 11 am</b>", 'data-sunday="7 am to 11 am"']) expect(page).toContain(words);
    const sunday = (time: string) => openNow("5 am to 10 pm", "7 am to 11 am", new Date(`2026-12-27T${time}:00+05:30`))?.text;
    expect([sunday("09:00"), sunday("17:00")]).toEqual(["Open now, till 11 am", "Closed now"]);
  });

  it("keeps every photo that is in use", () => {
    expect(filesOf(cleanContent({ photos: ["photo_1.jpg"], logo: "logo_1.png", coaches: [{ title: "A", photo: "photo_2.jpg" }, { title: "B" }], results: [{ title: "C", photo: "photo_3.jpg" }], awards: [{ photo: "photo_4.jpg" }], owner: { photo: "photo_5.jpg" } })).sort()).toEqual(["logo_1.png", "photo_1.jpg", "photo_2.jpg", "photo_3.jpg", "photo_4.jpg", "photo_5.jpg"]);
  });

  it("marks one plan as the lowest price a month", () => {
    const best = (...plans: ReturnType<typeof plan>[]) => sitePlans(plans).filter((p) => p.best).map((p) => p.name);
    expect(best(plan("1", 1, 1000), plan("3", 3, 2700), plan("12", 12, 9600))).toEqual(["12"]);
    expect(best(plan("a", 3, 300), plan("b", 6, 600))).toEqual(["a"]);
    expect(best(plan("1", 1, 100), plan("3", 3, 900))).toEqual([]);
    expect(best(plan("12", 12, 9600))).toEqual([]);
  });

  it("only takes links to the places they say", () => {
    for (const bad of ["https://evil.com/maps", "https://google.com.evil.com", "http://maps.google.com/x", "https://a@google.com/x"]) expect(mapLink(bad)).toBe("");
    expect(videoLink("youtu.be/abc")).toBe("https://youtu.be/abc");
    expect([instagramName("https://www.instagram.com/iron.temple/?hl=en"), instagramName("a b")]).toEqual(["iron.temple", ""]);
  });

  it("makes addresses", () => {
    expect([slugFrom("Balaji Power Gym"), slugFrom("जिम"), typedSlug("Iron Temple_K!")]).toEqual(["balajipowergym", "", "iron-templek"]);
  });
});
