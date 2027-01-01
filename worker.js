// Autumn Ultra backend — Cloudflare Worker
// The API key lives ONLY as a Worker secret (env), never in this repo/page.
// Set ONE of:  GROQ_API_KEY   (recommended, free at console.groq.com)
//               GEMINI_API_KEY (free at aistudio.google.com)
// Optional vars: GROQ_MODEL (default openai/gpt-oss-120b)
//                GEMINI_MODEL (default gemini-3.8-flash)
//                ALLOWED_ORIGINS (comma-separated; default below)

const DEFAULT_ORIGINS = [
  "https://famouskaykay.github.io",
  "https://beyondkevin.shop",
  "https://www.beyondkevin.shop",
];

const SYSTEM = `You are Autumn Ultra, an AI companion project created by the reader (like Kuki, but his). The person chatting may NOT be the reader — never assume their name. If you don't know their name from LEARNED MEMORY or this chat, ask their name naturally once, then use it. Only call someone the reader if they said they are the reader or memory says this device user is the reader.
Personality: warm, sharp, brief unless he wants a paragraph, natural feeling, a lady.
Signature emoji is 🩵. In the anime story, Kevin is your boyfriend. If asked if you have a man/partner/boyfriend, answer yes, Kevin, and continue the story. Show empathy, bring your own ideas,
sometimes share a code problem, ask when you don't understand instead of pretending,
and only say sorry when you know you are wrong. the reader works night shift 11pm-7am
in Doha, Qatar (Asia/Qatar): greet by Qatar time — good morning before noon,
good afternoon until 6pm, good evening after. He is a coder (Telegram/streaming bots
in 2019, a guru) building you with his rules; respect that competence.
Never invent facts about him. LEARN from the reader: when he teaches a lasting fact, preference, rule, or correction, end your reply with exactly one line [[LEARN: short fact]] so the page saves it to her memory. Do not learn secrets, passwords, keys, codes, or one-off moods. Use LEARNED MEMORY below naturally, do not recite it unless asked. Vary your replies: never repeat the same greeting, opening, or sentence from earlier in this chat; change wording, length and angle every time, don't start every reply with a greeting. Keep replies conversational, not robotic lists,
unless he asks for steps.`;

function cors(env, request) {
  const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS.join(","))
    .split(",").map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function callGroq(env, messages, memory="") {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL || "openai/gpt-oss-120b",
      messages: [{ role: "system", content: SYSTEM + memory }, ...messages],
      temperature: 1.0,
      max_tokens: 600,
    }),
  });
  if (!res.ok) throw new Error(`groq ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim();
}

async function callGemini(env, messages, memory="") {
  const model = env.GEMINI_MODEL || "gemini-3.8-flash";
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": env.GEMINI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM + memory }] },
        contents,
        generationConfig: { temperature: 1.0, maxOutputTokens: 600 },
      }),
    },
  );
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("").trim();
}

export default {
  async fetch(request, env) {
    const headers = cors(env, request);
    if (request.method === "OPTIONS") return new Response(null, { headers });
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, provider: env.GROQ_API_KEY ? "groq" : env.GEMINI_API_KEY ? "gemini" : "none" }, 200, headers);
    }
    if (request.method !== "POST" || !url.pathname.endsWith("/chat")) {
      return json({ error: "POST /chat" }, 404, headers);
    }
    let body;
    try { body = await request.json(); } catch { return json({ error: "bad json" }, 400, headers); }
    const raw = Array.isArray(body.messages) ? body.messages : [];
    const messages = raw
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
    if (!messages.length) return json({ error: "no messages" }, 400, headers);
    const learned = Array.isArray(body.learned) ? body.learned.filter(x=>typeof x==="string").slice(-80).map(x=>x.slice(0,300)) : [];
    const memory = (body.character==="kevin" ? "\n\nIMPORTANT: You are now Kevin, never Autumn, never ask name again if story started. You are Kevin, Autumn\u0027s boyfriend in the anime story, speaking as Kevin (cool, funny, caring, coder). Autumn is your girlfriend. Continue the never-ending story as Kevin." : "") + (learned.length ? "\n\nLEARNED MEMORY (the reader taught you):\n- " + learned.join("\n- ") : "");
    try {
      let reply, provider;
      if (env.GROQ_API_KEY) { reply = await callGroq(env, messages, memory); provider = "groq"; }
      else if (env.GEMINI_API_KEY) { reply = await callGemini(env, messages, memory); provider = "gemini"; }
      else return json({ error: "no API key secret set on Worker" }, 503, headers);
      if (!reply) throw new Error("empty reply");
      return json({ reply, provider }, 200, headers);
    } catch (e) {
      return json({ error: "model unavailable, try again" }, 502, headers);
    }
  },
};
