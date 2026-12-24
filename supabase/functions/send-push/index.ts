// Called by the database on a schedule. It checks a shared secret itself, so platform JWT checking is off.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Row = { endpoint: string; p256dh: string; auth: string; title: string; body: string; href: string };

Deno.serve(async (req: Request) => {
  const { data: config, error } = await db.from("push_config").select("public_key,private_key,cron_secret").single();
  if (error) return new Response("Not ready", { status: 500 });
  if (req.method !== "POST" || req.headers.get("x-cron-secret") !== config.cron_secret) return new Response("Forbidden", { status: 403 });

  let { public_key, private_key } = config;
  if (!public_key) {
    // First run: make the signing keys here, so they are never typed or copied anywhere.
    const keys = webpush.generateVAPIDKeys();
    await db.from("push_config").update({ public_key: keys.publicKey, private_key: keys.privateKey }).eq("id", true).is("public_key", null);
    const { data } = await db.from("push_config").select("public_key,private_key").single();
    public_key = data!.public_key;
    private_key = data!.private_key;
  }
  webpush.setVapidDetails("https://trivuz.official-trivuz.workers.dev", public_key!, private_key!);

  const { data: rows, error: failed } = await db.rpc("push_batch");
  if (failed) return new Response(failed.message, { status: 500 });
  let sent = 0;
  for (const r of (rows ?? []) as Row[]) {
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify({ title: r.title, body: r.body, href: r.href }), { TTL: 43200 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // The browser has dropped this subscription.
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", r.endpoint);
    }
  }
  return Response.json({ sent });
});
