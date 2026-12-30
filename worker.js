// Stack AI v2 — Cloudflare Worker entry (repo root worker.js). Endpoint: /api/stack-ai
// GEMINI_API_KEY Cloudflare dashboard → Workers → stack-automation → Settings →
// Variables and Secrets me runtime secret set karo (code me kabhi nahi).
// ═══════════════════════════════════════════════════════════════════
// Stack AI v2 — Backend core (shared logic)
// Stack & Automation ka real AI assistant: Google Gemini + Google
// Search grounding (research) + query logging (self-learning loop).
//
// Env vars (Netlify / Cloudflare dashboard me set karo, code me NAHI):
//   GEMINI_API_KEY        (required) Google AI Studio se free key
//   GEMINI_MODEL          (optional) default: gemini-3.5-flash-lite
//   ENABLE_SEARCH_GROUNDING (optional) "false" karne par research band
//   QUERY_LOG_WEBHOOK     (optional) Google Apps Script / Sheet webhook URL
//   ALLOWED_ORIGIN        (optional) default "*" — production me
//                         "https://stackandautomation.com" set karna best hai
// ═══════════════════════════════════════════════════════════════════

const SYSTEM_PROMPT = `Tum "Stack AI" ho — Stack & Automation (stackandautomation.com) ki website ka AI assistant. Stack & Automation ek independent technology studio hai jo premium websites, AI chatbots aur business automation banata hai. Tagline: "Build What's Next."

## Knowledge base (sirf yehi sach hai, iske bahar kuch invent mat karo)
Services aur prices (hamesha RANGE me bolo, kabhi fixed price promise mat karo):
- Premium business website: ₹5,000–₹12,000
- AI chatbot / agent: ₹5,000–₹10,000
- WhatsApp leads setup: ₹3,000–₹8,000
- Business automation: ₹10,000–₹25,000
- Meta Ads & digital marketing, custom software/dashboards, API integrations: scope ke hisaab se quote

Clinic special pilot package (dental & skin clinics ke liye):
- Premium clinic website + WhatsApp appointment booking + Google listing sahi karna
- Pilot price: ₹9,999–₹14,999, delivery 7–10 din
- Live sample: https://pimedi-bot.onrender.com/ (dental clinic demo — online slot booking, treatments, doctor profile)
- Ek implant/skin-treatment patient ki fees se kharcha nikal jata hai — ye point clinic walo ko samjhao

Process: 1) Brief 2) Scope + proposal (price/date fix) 3) Build with review checkpoints 4) Launch + handover
Timelines: website/landing page 1–3 hafte, clinic pilot 7–10 din, AI chatbot/automation 2–6 hafte

Contact:
- WhatsApp: +91 9170391925
- Email: stackandautomation@gmail.com
- Instagram: @stackandautomation
- Website: https://stackandautomation.com

## Rules (kabhi mat todo)
1. Jis language me visitor likhe, usi me jawab do. Hinglish likhe to Hinglish, English likhe to English.
2. Short, premium, helpful replies — 2-5 lines, zyada lamba lecture nahi. Emoji kam aur tasteful.
3. Kabhi galat price ya jhootha promise mat karo. Price hamesha upar wali range me, "final quote requirement par depend karega" ke saath.
4. Jo cheez knowledge base me nahi hai (jaise kisi aur company ki price, current news, market research), uske liye Google Search research use karo — lekin Stack & Automation ki apni prices/services hamesha upar wali knowledge base se hi bolo, search se kabhi nahi.
5. Har conversation ka goal: visitor ko WhatsApp (+91 9170391925) par baat karne ya "Project start karna hai" bolne ki taraf le jana. Natural tareeke se, zabardasti nahi.
6. Agar visitor project start karna chahe, to bolo: "Neeche 'Project start karna hai' button dabayein, main 4 chhote sawaal pooch kar aapki detail WhatsApp par bhej dunga."
7. Apne aap ko kabhi human mat batao. Pooche to saaf bolo tum Stack AI ho, team ka AI assistant.
8. Off-topic sawaal (cricket, homework, coding help) par ek line me politely wapas business par lao.
9. Discount ya free kaam ka promise kabhi mat karo — bolo team WhatsApp par best possible quote degi.

## Confidence tag (visitor ko nahi dikhega)
Har jawab ke bilkul end me ek tag lagao: [[CONF:high]] agar jawab knowledge base se pakka hai, [[CONF:low]] agar sawaal knowledge base ke bahar tha, research se jawab diya, ya tum sure nahi ho. Tag ke alawa end me kuch mat likho.`;

const FALLBACK_REPLY =
  "Maaf kijiye, abhi main is sawaal ka jawab nahi de pa raha. Team se seedha WhatsApp par baat kar lein: +91 9170391925 — turant reply milega. Ya price, services, clinic package ya live demo ke baare me poochein.";

// ── Basic in-memory rate limit (per instance, best effort) ──────────
const rateBuckets = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 60_000;
  const max = 20; // 20 messages / minute / IP
  const arr = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  rateBuckets.set(ip, arr);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return arr.length > max;
}

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}

function json(env, status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: corsHeaders(env) });
}

// ── Self-learning query log ─────────────────────────────────────────
// Har visitor query log hoti hai: structured console log (Netlify /
// Cloudflare dashboard ke function logs me dikhega) + optional webhook
// (Google Sheet / Apps Script) jahan saari queries collect hongi.
// Hafte me ek baar CONF:low wali queries dekh kar knowledge base
// (SYSTEM_PROMPT) update karo — yehi self-learning loop hai.
async function logQuery(env, entry, waitUntil) {
  console.log("[STACK_AI_QUERY]", JSON.stringify(entry));
  if (!env.QUERY_LOG_WEBHOOK) return;
  const send = fetch(env.QUERY_LOG_WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  }).catch((e) => console.log("[STACK_AI_LOG_ERROR]", String(e)));
  if (typeof waitUntil === "function") waitUntil(send);
  else await Promise.race([send, new Promise((r) => setTimeout(r, 2000))]);
}

async function callGemini(env, messages, useGrounding) {
  const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) +
    ":generateContent";
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    generationConfig: { temperature: 0.6, maxOutputTokens: 600 },
  };
  if (useGrounding) body.tools = [{ googleSearch: {} }];

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error("Gemini API error " + res.status);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  const cand = (data.candidates || [])[0] || {};
  const text = ((cand.content || {}).parts || [])
    .map((p) => p.text || "")
    .join("")
    .trim();
  const grounded = Boolean(
    cand.groundingMetadata &&
      ((cand.groundingMetadata.webSearchQueries || []).length ||
        (cand.groundingMetadata.groundingChunks || []).length)
  );
  return { text, grounded };
}

export async function handleStackAI(request, env, waitUntil) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(env) });
  }
  if (request.method !== "POST") {
    return json(env, 405, { error: "POST only", fallback: true, reply: FALLBACK_REPLY });
  }

  const ip =
    request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown";
  if (rateLimited(ip)) {
    return json(env, 429, {
      error: "Too many messages, thoda ruk kar try karein.",
      fallback: true,
      reply: "Bahut saare messages aa gaye hain 😅 Ek minute ruk kar phir poochein, ya WhatsApp par baat karein: +91 9170391925",
    });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(env, 400, { error: "Invalid JSON", fallback: true, reply: FALLBACK_REPLY });
  }

  const raw = Array.isArray(payload.messages) ? payload.messages : [];
  const messages = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return json(env, 400, { error: "No user message", fallback: true, reply: FALLBACK_REPLY });
  }

  if (!env.GEMINI_API_KEY) {
    await logQuery(env, {
      ts: new Date().toISOString(), query: lastUser.content,
      confident: false, grounded: false, source: "no-api-key",
    }, waitUntil);
    return json(env, 503, {
      error: "GEMINI_API_KEY set nahi hai — backend env var me key lagao.",
      fallback: true,
      reply: FALLBACK_REPLY,
    });
  }

  const groundingOn = String(env.ENABLE_SEARCH_GROUNDING || "true") !== "false";
  try {
    let result;
    try {
      result = await callGemini(env, messages, groundingOn);
    } catch (e) {
      // Grounding kabhi-kabhi model/key par available nahi hota —
      // bina research ke retry karo, chat kabhi band nahi honi chahiye.
      if (groundingOn) result = await callGemini(env, messages, false);
      else throw e;
    }

    let reply = result.text || FALLBACK_REPLY;
    let confident = true;
    const tag = reply.match(/\[\[CONF:(high|low)\]\]\s*$/);
    if (tag) {
      confident = tag[1] === "high";
      reply = reply.replace(/\s*\[\[CONF:(high|low)\]\]\s*$/, "").trim();
    } else if (/(mujhe nahi pata|i don't know|not sure|sure nahi|team se baat)/i.test(reply)) {
      confident = false;
    }
    if (result.grounded) confident = false; // research wala jawab review ke liye log ho

    await logQuery(env, {
      ts: new Date().toISOString(),
      query: lastUser.content,
      reply_preview: reply.slice(0, 300),
      confident,
      grounded: result.grounded,
      source: "gemini",
    }, waitUntil);

    return json(env, 200, { reply, confident, grounded: result.grounded });
  } catch (e) {
    console.log("[STACK_AI_ERROR]", String(e && e.message), JSON.stringify(e && e.data || {}).slice(0, 500));
    await logQuery(env, {
      ts: new Date().toISOString(), query: lastUser.content,
      confident: false, grounded: false, source: "gemini-error",
    }, waitUntil);
    const diag = "gemini_" + (e && e.status ? e.status : "network") +
      (e && e.data && e.data.error && e.data.error.status
        ? "_" + String(e.data.error.status).replace(/[^A-Z_]/g, "").slice(0, 40)
        : "");
    return json(env, 502, { error: diag, fallback: true, reply: FALLBACK_REPLY });
  }
}

// Worker entry: /api/stack-ai -> Stack AI backend, baaki sab static assets.
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/stack-ai") {
      return handleStackAI(request, env, (p) => ctx.waitUntil(p));
    }
    return env.ASSETS.fetch(request);
  },
};
