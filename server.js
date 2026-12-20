/**
 * Optional Secure Proxy for NVIDIA Build API
 * Configure NVIDIA_API_KEY, NVIDIA_API_URL, and NVIDIA_MODEL in environment variables.
 * Never commit real keys to Git.
 */
import express from "express";
import cors from "cors";

const app = express();
app.use(express.json({ limit: "64kb" }));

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

app.post("/api/generate", async (req, res) => {
  if (!NVIDIA_API_KEY || !NVIDIA_MODEL) {
    return res.status(503).json({
      error: "Server is missing NVIDIA_API_KEY or NVIDIA_MODEL environment variables."
    });
  }

  const { subject, topic, notes = "", targetIndex = null, questions = [] } = req.body || {};

  if (!subject || !topic) {
    return res.status(400).json({ error: "subject and topic are required." });
  }

  const prompt = `You are helping a college student draft concise, natural first-person Learning Reflection answers.
Subject: ${subject}
Topic: ${topic}
Additional notes: ${notes || "None"}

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
      })
    });

    if (!apiRes.ok) {
      const detail = await apiRes.text();
      return res.status(apiRes.status).send(detail);
    }

    const data = await apiRes.json();
    const content = data?.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(content);
    return res.json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Proxy error." });
  }
});

app.listen(PORT, () => {
  console.log(`LR//GENERATOR backend listening on port ${PORT}`);
});
