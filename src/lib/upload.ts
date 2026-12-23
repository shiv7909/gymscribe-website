import { getBrowserSupabase } from "@/lib/supabase/browser";

const MAX_SIDE = 800;

/** Shrinks a photo in the browser, so a 10 MB phone picture uploads as about 100 KB. */
async function toSmallJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo can't be opened. Choose a JPG, PNG or WebP image.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("This photo can't be saved. Try another one."))),
      "image/jpeg",
      0.85,
    ),
  );
}

/** Uploads into the gym's own folder and returns the link stored in the database. */
async function upload(bucket: "members" | "gym_branding", path: string, body: Blob) {
  const files = getBrowserSupabase().storage.from(bucket);
  const { error } = await files.upload(path, body, { contentType: body.type });
  if (error) throw new Error("The image didn't upload. Check your connection and try again.");
  return files.getPublicUrl(path).data.publicUrl;
}

export const uploadMemberPhoto = async (gymId: string, file: File) =>
  upload("members", `${gymId}/${Date.now()}_member.jpg`, await toSmallJpeg(file));

const extensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function uploadBranding(gymId: string, kind: "logo" | "signature", file: File) {
  const extension = extensions[file.type];
  if (!extension) throw new Error("Choose a PNG, JPG or WebP image.");
  const limit = kind === "logo" ? 2 : 1;
  if (file.size > limit * 1024 * 1024) throw new Error(`Choose an image of ${limit} MB or less.`);
  return upload("gym_branding", `${gymId}/${kind}_${Date.now()}.${extension}`, file);
}
