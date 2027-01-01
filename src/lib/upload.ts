import { SUPABASE_URL } from "@/lib/env";
import { getBrowserSupabase } from "@/lib/supabase/browser";

/** Shrinks a picture in the browser, so a 10 MB phone photo uploads as about 100 KB. */
async function shrink(file: File, type: "image/jpeg" | "image/png", side = type === "image/png" ? 600 : 800, quality = 0.85): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo can't be opened. Choose a JPG, PNG or WebP image.");
  }
  // Even the worst 600 px PNG stays under 2 MB.
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  if (type === "image/jpeg") {
    context.fillStyle = "#fff"; // a JPEG can't be see-through
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Not toBlob(): Chrome leaves that until the page is quiet, which took 7 seconds for each photo while the website beside it was changing
  const [, data] = canvas.toDataURL(type, quality).split(",");
  if (!data) throw new Error("This photo can't be saved. Try another one.");
  return new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], { type });
}

/** Uploads into the gym's own folder and returns the link stored in the database. */
async function upload(bucket: "members" | "gym_branding" | "gym_websites", path: string, body: Blob) {
  const files = getBrowserSupabase().storage.from(bucket);
  const { error } = await files.upload(path, body, { contentType: body.type });
  if (error) throw new Error("The image didn't upload. Check your connection and try again.");
  return files.getPublicUrl(path).data.publicUrl;
}

export const uploadMemberPhoto = async (gymId: string, file: File) =>
  upload("members", `${gymId}/${Date.now()}_member.jpg`, await shrink(file, "image/jpeg"));

/** Always a small PNG: the WhatsApp receipt leaves out WebP files and pictures over 2 MB. */
export const uploadBranding = async (gymId: string, kind: "logo" | "signature", file: File) =>
  upload("gym_branding", `${gymId}/${kind}_${Date.now()}.png`, await shrink(file, "image/png"));

/** The time, but never the same twice: photos are sent a few at once, and two with one name would be one photo. */
let last = 0;
const stamp = () => (last = Math.max(Date.now(), last + 1));

/** For the gym's website: about 150 KB each. Gives back only the file's name, which is what the website stores. */
export async function uploadWebsitePhoto(gymId: string, file: File, kind: "photo" | "logo") {
  const name = `${kind}_${stamp()}.${kind === "logo" ? "png" : "jpg"}`;
  await upload("gym_websites", `${gymId}/${name}`, kind === "logo" ? await shrink(file, "image/png", 320) : await shrink(file, "image/jpeg", 1280, 0.75));
  return name;
}
export const websitePhotoUrl = (gymId: string, name: string) => `${SUPABASE_URL}/storage/v1/object/public/gym_websites/${gymId}/${name}`;
