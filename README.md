# Optimus — your first AI chatbot

A small, full-stack ChatGPT-style starter built with React, Express, Node.js, and Google's Gemini SDK.

## Get started

1. Install Node.js 20 or newer.
2. Copy `server/.env.example` to `server/.env` and add your Gemini API key. Get a key in [Google AI Studio](https://aistudio.google.com/apikey).
3. Install the dependencies and start both apps:

   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173).

The React client proxies `/api` requests to Express on port 3001. Keep the Gemini API key on the server; it is never sent to the browser. `server/.env` is ignored by git.

## What's included

- Responsive chat UI with welcome prompts, loading animation, error messages, and copy response.
- Express `POST /api/chat` endpoint calling Gemini 2.5 Flash through `@google/genai`.
- A system instruction and a small example exchange (few-shot prompting) to shape reply style.
- Conversation memory in the browser, saved in local storage and sent with each request.
- Input validation, message size limits, bounded recent context, and output token cap to keep requests useful and prevent runaway prompts.

## API

`POST /api/chat`

```json
{
  "message": "Explain photosynthesis simply",
  "history": [
    { "role": "user", "text": "What is a plant?" },
    { "role": "model", "text": "A plant is a living thing that grows..." }
  ]
}
```

The response is `{ "reply": "..." }`. `GET /api/health` reports server readiness and whether a key is configured.
