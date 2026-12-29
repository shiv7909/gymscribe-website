import { isTemplate, TEMPLATES } from "@/lib/website/content";
import { samples } from "@/lib/website/samples";
import { render } from "@/lib/website/site";

/** The samples owners can try, made by the same code as real gym websites. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => TEMPLATES.map((template) => ({ template }));

export async function GET(_: Request, { params }: RouteContext<"/build-your-website/[template]">) {
  const { template } = await params;
  if (!isTemplate(template)) return new Response("Not found", { status: 404 });
  return new Response(render(samples[template]), { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
