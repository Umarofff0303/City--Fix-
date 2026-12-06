<div align="center">
<img width="1200" height="475" alt="City-Fix Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# City-Fix — AI Civic Issue Reporting Platform

A modern civic hazard reporting web app enabling citizens to photograph road potholes, waste, and broken street lights, automatically classify them with **Groq Vision AI**, attach geolocation, and publish real-time reports to **Firebase Firestore**.

## Key Features

- **Vision AI Triage (`Groq`)** — Compresses uploaded photos in-browser (`max 512px`) and analyzes them via Groq Chat Completions (`meta-llama/llama-4-scout-17b-16e-instruct`) into structured JSON (`pothole | trash | light | other`).
- **Real-Time Feed & Persistence** — Live issue stream backed by Cloud Firestore (`onSnapshot`).
- **Authentication** — Google Sign-In powered by Firebase Auth (`signInWithPopup` / `signInWithRedirect`).
- **Geolocation & Motion UI** — Responsive React 19 + Tailwind CSS v4 interface with `motion` animations and Lucide icons.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion, Lucide React
- **AI & Cloud:** Groq Vision API (`Llama 4 Scout`), Firebase Auth & Firestore
- **Backend / Tooling:** Express, `tsx`, Netlify deployment config (`netlify.toml`)

## Run Locally

```bash
npm install
cp .env.example .env.local
# Add VITE_GROQ_API_KEY in .env.local
npm run dev
```

## Environment Variables

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_GROQ_API_KEY` | Groq API key for image classification | Required |
| `VITE_GROQ_VISION_MODEL` | Vision model ID | `meta-llama/llama-4-scout-17b-16e-instruct` |
| `APP_URL` | Deployed frontend URL | Optional |
