# Captique

AI-powered caption generator for every moment. Upload images, pick a mood, and generate 8 high-quality captions using the Gemini Vision API.

## Features

- Upload multiple images — analyzed together as a cohesive set
- 14 mood options: Aesthetic, Cinematic, Sport, Luxury, Chill, Emotional, Travel, Dark, Gym, Confident, Minimal, Vintage, Dreamy, Hype
- 8 caption styles per generation: Short & Punchy, Cinematic, Emotional, Confident, Minimal, Trendy, Poetic, Conversational
- 20 curated hashtags in a dedicated block
- One-click copy for every caption and the full hashtag set
- Premium matte black UI with glassmorphism and smooth animations
- Fully mobile responsive

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS v4
- shadcn/ui components
- Google Gemini Vision API (`gemini-2.5-flash`)
- pnpm workspaces (monorepo)

## Getting Started (Local)

1. **Clone the repository**
   ```bash
   git clone https://github.com/TheDev-R/Captique.git
   cd Captique/artifacts/caption-studio
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Add your Gemini API key**

   Create a `.env` file inside `artifacts/caption-studio/`:
   ```bash
   cp .env.example .env
   ```
   Then open `.env` and replace the placeholder with your real key:
   ```
   VITE_GEMINI_API_KEY=AIza...your_key_here
   ```
   Get a free key at [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

4. **Run the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173)

---

## Deploy to Vercel (Recommended)

Captique is a pure frontend app — no server required. Vercel is the ideal host.

### One-click setup

1. Push this repo to GitHub (already done at `github.com/TheDev-R/Captique`)
2. Go to [vercel.com/new](https://vercel.com/new) and import the `Captique` repository
3. In the **Configure Project** screen set:
   - **Root Directory:** `artifacts/caption-studio`
   - **Framework Preset:** Vite (auto-detected)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Under **Environment Variables** add:
   ```
   VITE_GEMINI_API_KEY = AIza...your_key_here
   ```
5. Click **Deploy** — live in ~60 seconds

### Redeploy after changes

Every push to `main` on GitHub will trigger an automatic redeploy on Vercel.

---

## Deploy to Render

1. Go to [render.com](https://render.com) → **New Static Site**
2. Connect your `TheDev-R/Captique` GitHub repo
3. Set:
   - **Root Directory:** `artifacts/caption-studio`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `artifacts/caption-studio/dist`
4. Add environment variable `VITE_GEMINI_API_KEY`
5. Click **Create Static Site**

## Project Structure

```
artifacts/
  caption-studio/        # Main React + Vite web app
    src/
      pages/
        CaptionStudio.tsx  # Core app logic and UI
      index.css            # Global styles and theme
    public/
      favicon.png          # Captique favicon
      captique-logo.png    # Captique logo
lib/                       # Shared libraries (TypeScript)
scripts/                   # Utility scripts
```

## Environment Variables

No `.env` file is required. The Gemini API key is set directly in the source file as a constant.

> For production use, consider moving the key to an environment variable prefixed with `VITE_` and accessing it via `import.meta.env.VITE_GEMINI_API_KEY`.

## License

MIT
