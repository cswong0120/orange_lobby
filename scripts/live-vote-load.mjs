// Load test for the event's live vote link (D1068): n phones sit on /e/<slug>/vote polling
// /vote/live, the host puts a vote live, every phone reloads, votes, and lands on "Your vote is in".
//
//   run     <slug> <activity-id> [n=700] [base=https://ecphub.vercel.app]
//   cleanup <slug> <activity-id> <since-iso>     delete that activity's open votes cast since the test began
//
// HOW TO RUN: node --env-file=.env.local scripts/live-vote-load.mjs run ecpkom <id> 700
//
// SAFETY: refuses ecphub and uobih2 (live events). Leaves no vote live when it ends.
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }) => { if (error) throw error; return data; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [command, slug, activityId, ...rest] = process.argv.slice(2);
if (["ecphub", "uobih2"].includes(slug)) { console.error("Refusing: live event."); process.exit(1); }

const event = must(await db.from("events").select("id").eq("slug", slug ?? "").maybeSingle());
const activity = event && must(await db.from("activities").select("id, questions").eq("id", activityId ?? "").eq("event_id", event.id).maybeSingle());
if (!activity) { console.error("No such activity on that event."); process.exit(1); }
const setLive = async (id) => must(await db.from("events").update({ live_vote_activity_id: id }).eq("id", event.id));

if (command === "cleanup") {
  const since = rest[0];
  const gone = must(await db.from("open_votes").delete().eq("activity_id", activity.id).gte("created_at", since).select("id"));
  console.log(`deleted ${gone.length} votes`);
  process.exit(0);
}
if (command !== "run") { console.error("Usage: run <slug> <activity-id> [n] [base] | cleanup <slug> <activity-id> <since>"); process.exit(1); }

const n = Number(rest[0] ?? 700);
const base = rest[1] ?? "https://ecphub.vercel.app";
const page = `${base}/e/${slug}/vote`;
const choices = activity.questions.filter((q) => q.type === "select").map((q) => ({ key: q.key, options: q.options }));

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const hiddenInputs = (html) => [...html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)].map((m) => {
  const name = m[0].match(/name="([^"]*)"/)?.[1];
  const value = m[0].match(/value="([^"]*)"/)?.[1] ?? "";
  return name ? [decode(name), decode(value)] : null;
}).filter(Boolean);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const timed = async (fn) => { const t = performance.now(); const r = await fn(); return [r, performance.now() - t]; };

const stats = { idleLoad: [], detect: [], liveLoad: [], vote: [], after: [], errors: {} };
const fail = (why) => { stats.errors[why] = (stats.errors[why] ?? 0) + 1; return false; };
let liveAt = 0;

async function phone(i) {
  // People scan over ~10 s, not all in the same millisecond.
  await sleep(Math.random() * 10_000);
  const [idle, idleMs] = await timed(() => fetch(page));
  const idleHtml = await idle.text();
  stats.idleLoad.push(idleMs);
  if (!idleHtml.includes("Voting opens soon")) return fail(`idle page ${idle.status}`);

  // The page's own watcher: poll every 2 s until the live id shows up.
  await sleep(Math.random() * 2000);
  for (;;) {
    const r = await fetch(`${page}/live`).then((x) => x.json()).catch(() => null);
    if (r?.live === activity.id) break;
    await sleep(2000);
  }
  stats.detect.push(performance.now() - liveAt);

  const [live, liveMs] = await timed(() => fetch(page));
  const html = await live.text();
  stats.liveLoad.push(liveMs);
  if (!html.includes("<form")) return fail(`live page had no form (${live.status})`);

  await sleep(Math.random() * 15_000); // looking at the nominees before tapping one
  const fd = new FormData();
  for (const [k, v] of hiddenInputs(html)) fd.append(k, v);
  for (const q of choices) fd.append(q.key, q.options[i % q.options.length]);
  const [res, voteMs] = await timed(() => fetch(page, { method: "POST", body: fd, redirect: "manual" }));
  stats.vote.push(voteMs);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const to = res.headers.get("location");
  if (res.status !== 303 || !to || to.includes("flash")) return fail(`vote ${res.status} ${to ?? ""}`.slice(0, 120));

  const [after, afterMs] = await timed(() => fetch(new URL(to, page), { headers: { cookie } }));
  stats.after.push(afterMs);
  if (!(await after.text()).includes("Your vote is in")) return fail("no 'Your vote is in' after voting");
  return true;
}

const since = new Date().toISOString();
await setLive(null);
await sleep(5000); // let the CDN's cached "nothing live" catch up
console.log(`${n} phones on ${page}; votes since ${since}`);
const all = Promise.all(Array.from({ length: n }, (_, i) => phone(i).catch((e) => fail(String(e.cause?.code ?? e.message).slice(0, 80)))));
await sleep(20_000); // everyone has scanned and is waiting
liveAt = performance.now();
await setLive(activity.id);
console.log("vote is live");
const ok = (await all).filter((x) => x === true).length;
await setLive(null);

const line = (name, xs) => console.log(`${name.padEnd(22)} n=${xs.length}  p50 ${Math.round(pct(xs, 0.5))} ms  p95 ${Math.round(pct(xs, 0.95))} ms  max ${Math.round(Math.max(...xs))} ms`);
line("idle page load", stats.idleLoad);
line("live seen after", stats.detect);
line("live page load", stats.liveLoad);
line("vote POST", stats.vote);
line("'voted' page load", stats.after);
console.log(`ok ${ok}/${n}; errors`, stats.errors);
const { count } = await db.from("open_votes").select("id", { count: "exact", head: true }).eq("activity_id", activity.id).gte("created_at", since);
console.log(`votes stored since start: ${count}`);
console.log(`cleanup: node --env-file=.env.local scripts/live-vote-load.mjs cleanup ${slug} ${activity.id} ${since}`);
