import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const app = express();
const port = Number(process.env.PORT) || 3001;
const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 8_000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
});

app.post("/api/chat", async (req, res) => {
  const { message, history = [] } = req.body ?? {};
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Write a message before sending." });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res
      .status(413)
      .json({
        error:
          "That message is too long. Please keep it under 8,000 characters.",
      });
  }
  if (!Array.isArray(history)) {
    return res
      .status(400)
      .json({ error: "Conversation history must be a list of messages." });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res
      .status(503)
      .json({
        error:
          "Gemini is not configured yet. Add GEMINI_API_KEY to server/.env and restart the server.",
      });
  }

  // Keep only valid, recent turns so accidental or malicious input cannot create runaway prompts.
  const context = history
    .filter(
      (item) =>
        item &&
        ["user", "model"].includes(item.role) &&
        typeof item.text === "string",
    )
    .slice(-MAX_HISTORY)
    .map(({ role, text }) => ({
      role,
      parts: [{ text: text.slice(0, MAX_MESSAGE_LENGTH) }],
    }));

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        // Small examples demonstrate the concise, friendly format expected from the assistant.
        { role: "user", parts: [{ text: "What can you help me with?" }] },
        {
          role: "model",
          parts: [
            {
              text: "I can explain ideas, help you write, brainstorm, and work through problems. What would you like to do?",
            },
          ],
        },
        ...context,
        { role: "user", parts: [{ text: message.trim() }] },
      ],
      config: {
        systemInstruction:
          "You are a helpful, thoughtful AI assistant. Be clear and conversational. Answer the user directly, show your reasoning through useful steps without exposing hidden chain-of-thought, and ask a brief follow-up only when necessary. Treat examples as style guidance, not as the current request.",
        maxOutputTokens: 2048,
        temperature: 0.7,
      },
    });
    const reply = result.text?.trim();
    if (!reply)
      return res
        .status(502)
        .json({ error: "Gemini returned an empty reply. Please try again." });
    res.json({ reply });
  } catch (error) {
    console.error("Gemini request failed:", error?.message || error);
    const status = error?.status === 429 ? 429 : 502;
    res
      .status(status)
      .json({
        error:
          status === 429
            ? "Gemini is receiving too many requests right now. Please wait a moment and try again."
            : "I couldn’t reach Gemini just now. Check your connection and API key, then try again.",
      });
  }
});

app.listen(port, () =>
  console.log(`Chatbot API listening on http://localhost:${port}`),
);
