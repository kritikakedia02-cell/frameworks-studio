import { askModel, modelConfig } from "@/lib/ai/model";

/*
 * The only server code in the app: it passes a request to the configured open-weight model and
 * returns the model's plan. The browser checks the plan before using it (parseCalls).
 * With no model configured it says so, and the app runs on the demo planner.
 */

const MAX_BODY = 60_000;
const TIMEOUT_MS = 25_000;

// Read at request time, so a deployment can connect a model without a rebuild.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ model: modelConfig()?.model ?? null });
}

export async function POST(request: Request) {
  const config = modelConfig();
  if (!config) return Response.json({ error: "No model is configured." }, { status: 503 });
  // Stops other websites from spending this server's model time. It is not a replacement for sign-in.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "Not allowed." }, { status: 403 });

  const body = await request.text();
  if (body.length > MAX_BODY) return Response.json({ error: "The request is too large." }, { status: 413 });
  let input: { command?: unknown; context?: unknown };
  try {
    input = JSON.parse(body);
  } catch {
    return Response.json({ error: "The request is not valid JSON." }, { status: 400 });
  }
  if (typeof input?.command !== "string" || !input.command.trim() || input.command.length > 600) {
    return Response.json({ error: "Send a command of up to 600 characters." }, { status: 400 });
  }

  try {
    const plan = await askModel(config, input.command, JSON.stringify(input.context ?? {}), AbortSignal.timeout(TIMEOUT_MS));
    return Response.json({ plan });
  } catch (error) {
    console.error("Model request failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "The model did not give a usable answer." }, { status: 502 });
  }
}
