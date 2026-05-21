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

## Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/Captique.git
   cd Captique
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Add your Gemini API key**

   Open `artifacts/caption-studio/src/pages/CaptionStudio.tsx` and paste your key:
   ```ts
   const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE";
   ```
   Get a free key at [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

4. **Run the app**
   ```bash
   pnpm --filter @workspace/caption-studio run dev
   ```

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
