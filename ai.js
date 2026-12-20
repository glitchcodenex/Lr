/**
 * LR//GENERATOR — Modular AI Integration Layer
 *
 * Security Rules:
 * - Never place NVIDIA API keys in this public frontend file.
 * - Never persist API keys in localStorage, sessionStorage, or cookies.
 * - When deploying on GitHub Pages, point BACKEND_ENDPOINT to your secure
 *   server-side proxy (see /backend/server.js).
 * - While BACKEND_ENDPOINT is empty, the app runs in a clearly labelled Demo Mode.
 */

window.LR_AI = (function () {
  "use strict";

  const CONFIG = {
    // Example when deployed: "https://your-proxy-service.example.com/api/generate"
    BACKEND_ENDPOINT:
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
       window.location.hostname === "127.0.0.1" ||
       window.location.hostname.endsWith(".onrender.com"))
        ? "/api/generate"
        : "",
    REQUEST_TIMEOUT_MS: 25000
  };
  const NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
  let sessionNvidiaConfig = null;

  const QUESTIONS = [
    "What are the key things you learned today?",
    "What was the most important takeaway from today's class?",
    "Can you relate today's learning to a practical example or real-life situation?",
    "Is there any concept you need further clarification on?"
  ];

  function isLiveMode() {
    return Boolean(CONFIG.BACKEND_ENDPOINT && CONFIG.BACKEND_ENDPOINT.trim().length > 0);
  }

  function parseNvidiaSnippet(snippet) {
    const model = snippet.match(/(?:["']model["']|model)\s*[:=]\s*["']([^"']+)["']/i)?.[1];
    const apiKey = snippet.match(/\bnvapi-[A-Za-z0-9_-]{20,}\b/i)?.[0];

    if (!model || !apiKey) {
      throw new Error("Paste NVIDIA's generated code with the model ID and actual nvapi key included.");
    }

    const apiUrl = snippet.match(
      /https:\/\/integrate\.api\.nvidia\.com\/v1\/chat\/completions/i
    )?.[0] || NVIDIA_API_URL;
    return { apiKey, model: model.trim(), apiUrl };
  }

  function readErrorMessage(bodyText) {
    try {
      const body = JSON.parse(bodyText);
      return [body.error, body.detail]
        .filter((message) => typeof message === "string" && message.trim())
        .join(" ");
    } catch (_) {
      return bodyText;
    }
  }

  async function connectNvidia(snippet) {
    if (!isLiveMode()) {
      throw new Error("NVIDIA setup requires the Render web service, not the GitHub Pages demo.");
    }
    sessionNvidiaConfig = null;
    if (typeof snippet !== "string" || !snippet.trim()) {
      throw new Error("Paste your NVIDIA Build code first.");
    }

    const candidate = parseNvidiaSnippet(snippet);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(CONFIG.BACKEND_ENDPOINT.replace(
        /\/api\/generate$/,
        "/api/test-connection"
      ), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nvidiaConfig: candidate }),
        signal: controller.signal
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        const message = readErrorMessage(bodyText);
        throw new Error(`Connection test failed (HTTP ${response.status})${message ? `: ${message}` : ""}`);
      }

      const result = await response.json();
      if (result?.ok !== true || typeof result.model !== "string") {
        throw new Error("NVIDIA connection test returned an invalid response.");
      }
      sessionNvidiaConfig = candidate;
      return { model: result.model };
    } catch (error) {
      if (error?.name === "AbortError") {
        throw new Error("The NVIDIA connection test timed out. Please try again.");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function forgetNvidiaConfig() {
    sessionNvidiaConfig = null;
  }

  function generateDemoAnswers(subject, topic, notes, targetIndex = null) {
    const cleanSubject = subject.trim();
    const cleanTopic = topic.trim();
    const hasNotes = Boolean(notes && notes.trim().length > 0);

    const subjectExamples = {
      "Probability & Statistics":
        `In real life, ${cleanTopic} helps quantify uncertainty when making decisions from data—such as estimating risk, quality control checks, or interpreting survey results.`,
      "Optics and Optical Fibres":
        `A practical example of ${cleanTopic} is in optical communication systems, sensors, and precision instruments where controlling or detecting light accurately is essential.`,
      "Electronic Devices & Systems":
        `In practical electronics, ${cleanTopic} relates directly to how modern sensing, signal conditioning, and semiconductor-based circuits operate reliably in everyday devices.`,
      "Environment Science":
        `In everyday life, ${cleanTopic} connects to how we assess environmental impact, manage resources sustainably, and evaluate pollution or conservation measures.`,
      "Gender, Human Rights & Ethics":
        `In real-world situations, ${cleanTopic} applies to workplace fairness, respectful communication, and evaluating everyday policies against ethical standards.`,
      "Job Readiness":
        `A practical application of ${cleanTopic} is preparing effectively for interviews, team communication, and professional problem-solving in a workplace setting.`
    };

    const practicalExample =
      subjectExamples[cleanSubject] ||
      `A practical way to relate ${cleanTopic} in ${cleanSubject} is to look at how the core principle solves a concrete problem or improves accuracy in everyday work.`;

    const noteLine = hasNotes
      ? ` I also reviewed the specific points from my notes to keep the core definitions connected.`
      : "";

    const pool = [
      `Today in ${cleanSubject}, I learned the fundamental concepts and structure behind ${cleanTopic}, including how its main principles relate to what we are studying in the unit.${noteLine}`,
      `The most important takeaway from today's class on ${cleanTopic} is understanding the core principle clearly so I can apply the concept correctly rather than only memorizing terms.`,
      practicalExample,
      `I would appreciate further clarification on the edge cases and finer details of ${cleanTopic}, especially how to avoid common mistakes when applying the concept to different problems.`
    ];

    if (typeof targetIndex === "number" && targetIndex >= 0 && targetIndex < 4) {
      return pool[targetIndex];
    }
    return pool;
  }

  async function callBackendAPI({ subject, topic, notes, targetIndex = null }) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(CONFIG.BACKEND_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          subject,
          topic,
          notes,
          targetIndex,
          questions: QUESTIONS,
          ...(sessionNvidiaConfig ? { nvidiaConfig: sessionNvidiaConfig } : {})
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        let errMessage = "";
        try {
          const errJson = JSON.parse(errText);
          errMessage = [errJson.error, errJson.detail]
            .filter((message) => typeof message === "string" && message.trim())
            .join(" ");
        } catch (_) {
          errMessage = errText;
        }
        throw new Error(
          `Backend responded with HTTP ${response.status}${errMessage ? `: ${errMessage}` : ""}`
        );
      }

      const data = await response.json();

      if (typeof targetIndex === "number") {
        if (!data || typeof data.answer !== "string") {
          throw new Error("Invalid response format from backend for single answer.");
        }
        return data.answer.trim();
      }

      if (!data || !Array.isArray(data.answers) || data.answers.length !== 4 ||
          data.answers.some((answer) => typeof answer !== "string" || !answer.trim())) {
        throw new Error("Backend must return an array of exactly 4 reflection answers.");
      }

      return data.answers.map((a) => String(a || "").trim());
    } catch (error) {
      if (error && error.name === "AbortError") {
        throw new Error("The AI request timed out. Please try again.");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function generateAll({ subject, topic, notes }) {
    if (!isLiveMode()) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      return {
        mode: "demo",
        answers: generateDemoAnswers(subject, topic, notes)
      };
    }

    const answers = await callBackendAPI({ subject, topic, notes });
    return { mode: "live", answers };
  }

  async function regenerateOne({ subject, topic, notes, index }) {
    if (!isLiveMode()) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return {
        mode: "demo",
        answer: generateDemoAnswers(subject, topic, notes, index)
      };
    }

    const answer = await callBackendAPI({ subject, topic, notes, targetIndex: index });
    return { mode: "live", answer };
  }

  return {
    QUESTIONS,
    isLiveMode,
    connectNvidia,
    forgetNvidiaConfig,
    generateAll,
    regenerateOne
  };
})();
