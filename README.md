# Study Loop

Study Loop is an AI study platform where students learn in one calm, pastel workspace.

## Features

- **Study Plan** — turns materials and deadlines into clear milestones.
- **Tutor Me** — Finn teaches step by step and answers your questions.
- **YouTube** — turns any lecture video into clean notes.
- **Flashcards** — quick review cards from your study material.
- **Quizzes** — practice quizzes with scores and explanations.
- **Notes** — read, highlight, and edit notes with Finn.

## Tech Stack

- React 19, Vite 6, Tailwind CSS 4
- Express server (Vercel serverless API)
- Supabase (auth and database)
- Google Gemini (`@google/genai`)

## Run Locally

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev                  # http://localhost:3111
```

## Build

```bash
npm run build
```
