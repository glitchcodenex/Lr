/**
 * Optional Secure Proxy for NVIDIA Build API
 * Configure NVIDIA_API_KEY, NVIDIA_API_URL, and NVIDIA_MODEL in environment variables.
 * Never commit real keys to Git.
 */
import express from "express";
import cors from "cors";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
app.use(express.json({ limit: "64kb" }));
app.set("trust proxy", 1);
const __dirname = dirname(fileURLToPath(import.meta.url));

app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN || "*"
  })
);

const PORT = process.env.PORT || 3000;
const NVIDIA_API_URL =
  process.env.NVIDIA_API_URL || "https://integrate.api.nvidia.com/v1/chat/completions";
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_MODEL = process.env.NVIDIA_MODEL;
const rateLimitWindowMs = 60 * 1000;
const rateLimitMaxRequests = 30;
const rateLimitByIp = new Map();

app.use("/api/", (req, res, next) => {
  const now = Date.now();
  const ip = req.ip || "unknown";

  for (const [knownIp, value] of rateLimitByIp) {
    if (now - value.startedAt >= rateLimitWindowMs) {
      rateLimitByIp.delete(knownIp);
    }
  }

  const entry = rateLimitByIp.get(ip);

  if (!entry || now - entry.startedAt >= rateLimitWindowMs) {
    rateLimitByIp.set(ip, { startedAt: now, count: 1 });
    return next();
  }

  if (entry.count >= rateLimitMaxRequests) {
    res.set("Retry-After", Math.ceil((rateLimitWindowMs - (now - entry.startedAt)) / 1000));
    return res.status(429).json({ error: "Too many requests. Please try again shortly." });
  }

  entry.count += 1;
  next();
});

app.get("/healthz", (_req, res) => {
  res.json({
    status: "ok",
    aiConfigured: Boolean(NVIDIA_API_KEY && NVIDIA_MODEL)
  });
});

app.post("/api/generate", async (req, res) => {
  const { subject, topic, notes = "", targetIndex = null, questions = [] } = req.body || {};

  if (typeof subject !== "string" || !subject.trim() || typeof topic !== "string" || !topic.trim()) {
    return res.status(400).json({ error: "subject and topic are required." });
  }
  if (typeof notes !== "string") {
    return res.status(400).json({ error: "notes must be a string." });
  }
  if (!Array.isArray(questions) || questions.length !== 4 ||
      questions.some((question) => typeof question !== "string" || !question.trim())) {
    return res.status(400).json({ error: "questions must contain exactly 4 strings." });
  }
  if (targetIndex !== null &&
      (typeof targetIndex !== "number" || !Number.isInteger(targetIndex) ||
       targetIndex < 0 || targetIndex >= questions.length)) {
    return res.status(400).json({ error: "targetIndex must be null or an integer from 0 to 3." });
  }
  if (!NVIDIA_API_KEY || !NVIDIA_MODEL) {
    return res.status(503).json({
      error: "Server is missing NVIDIA_API_KEY or NVIDIA_MODEL environment variables."
    });
  }

  const prompt = `You are helping a college student draft concise, natural first-person Learning Reflection answers.
Subject: ${subject.trim()}
Topic: ${topic.trim()}
Additional notes: ${notes.trim() || "None"}

Rules:
- Use natural first-person student language.
- Keep answers concise, meaningful, and technically accurate.
- Avoid repeating information across answers.
- Never invent experiments, projects, classroom activities, or personal experiences.
- Return valid JSON only.`;

  const userTask =
    typeof targetIndex === "number"
      ? `${prompt}\nAnswer ONLY question ${targetIndex + 1}: "${questions[targetIndex]}"\nReturn JSON: {"answer": "..."}`
      : `${prompt}\nAnswer all 4 questions:\n${questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}\nReturn JSON: {"answers": ["...", "...", "...", "..."]}`;

  try {
    const upstreamController = new AbortController();
    const upstreamTimeout = setTimeout(() => upstreamController.abort(), 30000);
    try {
      const apiRes = await fetch(NVIDIA_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${NVIDIA_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: NVIDIA_MODEL,
          messages: [{ role: "user", content: userTask }],
          temperature: 0.4,
          max_tokens: 700
        }),
        signal: upstreamController.signal
      });

      if (!apiRes.ok) {
        const detail = await apiRes.text();
        return res.status(502).json({
          error: `NVIDIA API returned HTTP ${apiRes.status}. Check NVIDIA_API_URL and NVIDIA_MODEL.`,
          upstreamStatus: apiRes.status,
          detail: detail.slice(0, 500)
        });
      }

      const data = await apiRes.json();
      const content = data?.choices?.[0]?.message?.content || "";
      let parsed;
      try {
        const cleaned = content
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, "");
        parsed = JSON.parse(cleaned);
      } catch (_) {
        throw new Error("The NVIDIA API returned invalid JSON.");
      }

      if (typeof targetIndex === "number") {
        if (!parsed || typeof parsed.answer !== "string" || !parsed.answer.trim()) {
          return res.status(502).json({ error: "NVIDIA API returned an invalid single-answer response." });
        }
        return res.json({ answer: parsed.answer.trim() });
      }
      if (!parsed || !Array.isArray(parsed.answers) || parsed.answers.length !== 4 ||
          parsed.answers.some((answer) => typeof answer !== "string" || !answer.trim())) {
        return res.status(502).json({ error: "NVIDIA API returned an invalid answers array." });
      }
      parsed.answers = parsed.answers.map((answer) => answer.trim());
      return res.json(parsed);
    } finally {
      clearTimeout(upstreamTimeout);
    }
  } catch (err) {
    if (err?.name === "AbortError") {
      return res.status(504).json({ error: "NVIDIA API request timed out." });
    }
    return res.status(500).json({ error: err.message || "Proxy error." });
  }
});

app.get("/", (_req, res) => res.sendFile(`${__dirname}/index.html`));
app.get("/index.html", (_req, res) => res.sendFile(`${__dirname}/index.html`));
app.get("/ai.js", (_req, res) => res.sendFile(`${__dirname}/ai.js`));
app.get("/script.js", (_req, res) => res.sendFile(`${__dirname}/script.js`));
app.get("/style.css", (_req, res) => res.sendFile(`${__dirname}/style.css`));
app.get("/favicon.svg", (_req, res) => res.sendFile(`${__dirname}/favicon.svg`));
app.use((_req, res) => res.sendStatus(404));

export { app };

const isMainModule = process.argv[1] === fileURLToPath(import.meta.url);
if (isMainModule) {
  app.listen(PORT, () => {
    console.log(`LR//GENERATOR backend listening on port ${PORT}`);
  });
}
