import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { X, UploadCloud, Copy, Check, Sparkles, Loader2, Hash } from "lucide-react";
import captiqueLogo from "@assets/captique-logo.png";

// ─────────────────────────────────────────────────────────────────────────────
// API KEY CONFIGURATION
// Production (Vercel/Render): set VITE_GEMINI_API_KEY in your environment variables
// Local dev: add VITE_GEMINI_API_KEY=your_key to a .env file in this folder
// Fallback: paste your key directly in the string below for quick testing only
// Get a free key at: https://aistudio.google.com/app/apikey
// ─────────────────────────────────────────────────────────────────────────────
const GEMINI_API_KEY =
  import.meta.env.VITE_GEMINI_API_KEY ?? "YOUR_GEMINI_API_KEY_HERE";
// ─────────────────────────────────────────────────────────────────────────────

const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

// ─────────────────────────────────────────────────────────────────────────────
// Each caption slot has a style label and specific writing instruction so
// Gemini produces genuinely varied outputs, not 8 variations of the same thing.
// ─────────────────────────────────────────────────────────────────────────────
const CAPTION_STYLES = [
  { label: "Short & Punchy",    instruction: "5-8 words maximum. Hard impact. Like a billboard." },
  { label: "Cinematic",         instruction: "Dramatic, visual, observational. Reads like a film tagline." },
  { label: "Emotional",         instruction: "Vulnerable and human. Intimate, sincere, no performance." },
  { label: "Confident",         instruction: "Declarative. Unbothered energy. Nothing to prove." },
  { label: "Minimal",           instruction: "3-5 words only. Every word earns its place." },
  { label: "Trendy",            instruction: "Social-media-native, modern, culturally current. Sounds like a real creator." },
  { label: "Poetic",            instruction: "Lyrical, sensory, atmospheric. Feels like a journal entry." },
  { label: "Conversational",    instruction: "Casual and relatable. Sounds like a text you'd send a close friend." },
] as const;

const MOODS = [
  "aesthetic", "cinematic", "sport",    "luxury",  "chill",
  "emotional", "travel",    "dark",     "gym",     "confident",
  "minimal",   "vintage",   "dreamy",   "hype",
] as const;

type Mood = (typeof MOODS)[number];

const MOOD_DETAILS: Record<Mood, { tone: string; style: string; hashtags: string }> = {
  aesthetic:  { tone: "soft, atmospheric, poetic",                            style: "sensory language, quiet observations",           hashtags: "visual art, soft aesthetics, mood boards" },
  cinematic:  { tone: "dramatic, arthouse film energy",                       style: "sparse heavy sentences, visual language",         hashtags: "film photography, moody edits, cinematography" },
  sport:      { tone: "raw competitive energy, match-day intensity",          style: "punchy, action verbs, pre-match motivation",      hashtags: "athlete, competition, performance, training" },
  luxury:     { tone: "refined, understated, aspirational",                   style: "elegant restraint, never boastful",               hashtags: "luxury lifestyle, high fashion, fine living" },
  chill:      { tone: "relaxed, easy, unbothered",                            style: "breezy, conversational, natural rhythm",          hashtags: "slow living, good vibes, lowkey, cozy" },
  emotional:  { tone: "vulnerable, deeply human",                             style: "sincere, avoids clichés, like a voice note",      hashtags: "real talk, feelings, human, self-reflection" },
  travel:     { tone: "wanderlust, discovery, wonder",                        style: "vivid, place-specific, sensory details",          hashtags: "wanderlust, explore, adventure, destinations" },
  dark:       { tone: "moody, brooding, beauty in shadows",                   style: "cryptic or philosophical, short and weighted",    hashtags: "dark aesthetic, moody, editorial, noir" },
  gym:        { tone: "relentless drive, discipline, grit",                   style: "hard-hitting short lines, no fluff",              hashtags: "fitness, training, gains, discipline, grind" },
  confident:  { tone: "self-assured, settled, nothing to prove",              style: "declarative, no hedging, direct and clear",       hashtags: "self confidence, mindset, power, main character" },
  minimal:    { tone: "quiet, intentional, stripped to the essential",        style: "extremely short, every word earns its place",     hashtags: "minimalism, clean aesthetic, simplicity, calm" },
  vintage:    { tone: "nostalgic, warm, textured memory",                     style: "timeless phrasing, diary-like",                   hashtags: "vintage, nostalgia, film grain, retro, timeless" },
  dreamy:     { tone: "surreal, floating, soft magic",                        style: "flowing, slightly abstract, half-remembered",     hashtags: "dreamy, ethereal, golden hour, cloudcore" },
  hype:       { tone: "electric, loud, turned all the way up",                style: "punchy lines, viral moment energy",               hashtags: "hype, viral, energy, trending, fire, culture" },
};

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
  });

export default function CaptionStudio() {
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [selectedMood, setSelectedMood] = useState<Mood>("cinematic");
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [captions, setCaptions] = useState<string[]>([]);
  const [hashtags, setHashtags] = useState<string>("");
  const [copiedIndex, setCopiedIndex] = useState<number | "hashtags" | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFiles = (files: FileList | File[]) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) return;
    setImages((prev) => [...prev, ...valid]);
    valid.forEach((f) => setImagePreviews((prev) => [...prev, URL.createObjectURL(f)]));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      const next = [...prev];
      URL.revokeObjectURL(next[index]);
      next.splice(index, 1);
      return next;
    });
  };

  const generateCaptions = async () => {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
      toast({ title: "API key not configured", description: "Paste your Gemini API key into the GEMINI_API_KEY constant in the source file.", variant: "destructive" });
      return;
    }
    if (!images.length) {
      toast({ title: "No images uploaded", description: "Upload at least one image to continue.", variant: "destructive" });
      return;
    }

    setIsGenerating(true);
    setCaptions([]);
    setHashtags("");

    try {
      const imageParts = await Promise.all(
        images.map(async (file) => ({
          inlineData: { mimeType: file.type, data: await fileToBase64(file) },
        }))
      );

      const { tone, style, hashtags: hashDir } = MOOD_DETAILS[selectedMood];

      // Build the caption instructions block — each slot has a named style and rule
      const captionInstructions = CAPTION_STYLES.map((s, i) =>
        `CAPTION_${i + 1} (${s.label}): ${s.instruction}`
      ).join("\n");

      const prompt = `You are a world-class creative copywriter for creators, brands, and cultural figures. You have a sharp eye for visual storytelling and authentic social voice.

Carefully study ALL provided images as a single cohesive visual set. Read the:
- Subject, composition, and framing
- Mood, lighting, colour palette, contrast
- Emotion, energy, and atmosphere
- Setting, fashion, objects, and environment
- Any implicit narrative or feeling the images carry

SELECTED MOOD: "${selectedMood.toUpperCase()}"
- Tone: ${tone}
- Writing style: ${style}
- Hashtag direction: ${hashDir}

YOUR TASK: Write exactly 8 captions. Each must follow its specific style instruction and ALSO be written in the selected mood above. Both constraints apply at once.

${captionInstructions}

UNIVERSAL RULES (apply to every caption):
- Write like a real human creator — not an AI assistant
- Zero generic filler: no "capturing the moment", "living my best life", "embracing the journey"
- No robotic openers like "In a world where..." or "Sometimes..."
- No excessive ellipsis (...) overuse
- Maximum 1 emoji per caption — most should have zero
- Each caption must be meaningfully different from every other
- Every caption should feel ready to post immediately as-is

HASHTAG RULES:
- Generate exactly 20 hashtags
- Mix: 5 broad reach + 7 niche community + 5 mood/aesthetic + 3 highly specific
- All lowercase, no spaces within tags, no punctuation inside tags
- Feel curated, not auto-generated bulk

RESPOND WITH ONLY THIS FORMAT — no preamble, no commentary, no extra lines:
CAPTION_1: [text]
CAPTION_2: [text]
CAPTION_3: [text]
CAPTION_4: [text]
CAPTION_5: [text]
CAPTION_6: [text]
CAPTION_7: [text]
CAPTION_8: [text]
HASHTAGS: [20 hashtags space-separated]`;

      const response = await fetch(GEMINI_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, ...imageParts] }],
          generationConfig: { temperature: 0.92, topP: 0.95, maxOutputTokens: 2048 },
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error?.message || `API error ${response.status}`);
      }

      const data = await response.json();
      const text: string | undefined = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Empty response from Gemini. Please try again.");

      // Parse all 8 captions with a loop
      const parsed: string[] = [];
      for (let i = 1; i <= 8; i++) {
        const nextLabel = i < 8 ? `CAPTION_${i + 1}` : "HASHTAGS";
        const match = text.match(new RegExp(`CAPTION_${i}:\\s*(.*?)(?=\\n${nextLabel}:|$)`, "is"));
        const val = match?.[1]?.trim();
        if (val) parsed.push(val);
      }

      if (!parsed.length) throw new Error("Could not parse captions from the response. Please try again.");

      const htMatch = text.match(/HASHTAGS:\s*(.*)/is)?.[1]?.trim() ?? "";

      setCaptions(parsed);
      if (htMatch) setHashtags(htMatch);
    } catch (err: unknown) {
      toast({
        title: "Generation failed",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (text: string, index: number | "hashtags") => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const hasResults = captions.length > 0 && !isGenerating;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-white/20">
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-14">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <header className="flex flex-col items-center text-center gap-4">
          <img
            src={captiqueLogo}
            alt="Captique"
            className="w-16 h-16 md:w-20 md:h-20 object-contain select-none"
            draggable={false}
          />
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/50">
            Captique
          </h1>
          <p className="text-white/35 text-base md:text-lg max-w-sm font-light leading-relaxed">
            AI-powered captions for every moment
          </p>
        </header>

        {/* ── Controls ───────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">

          {/* Upload */}
          <section className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest">Visuals</h2>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              data-testid="dropzone-images"
              className={`
                rounded-2xl border-2 border-dashed p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300
                ${isDragging ? "border-white/35 bg-white/8 scale-[1.01]" : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"}
              `}
            >
              <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center mb-4">
                <UploadCloud className="w-5 h-5 text-white/40" />
              </div>
              <p className="text-sm font-medium text-white/65 mb-1">
                {isDragging ? "Drop to upload" : "Click or drag images here"}
              </p>
              <p className="text-xs text-white/25">JPG, PNG, WEBP — multiple supported</p>
              <input
                type="file" ref={fileInputRef} className="hidden"
                multiple accept="image/*"
                onChange={(e) => e.target.files && handleFiles(e.target.files)}
              />
            </div>

            {imagePreviews.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {imagePreviews.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden group border border-white/8">
                    <img src={src} alt={`preview-${i}`} className="object-cover w-full h-full" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all duration-200" />
                    <button
                      onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                      className="absolute top-1.5 right-1.5 w-5 h-5 bg-black/70 backdrop-blur-sm rounded-full flex items-center justify-center text-white/80 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Mood + Generate */}
          <section className="flex flex-col gap-6 justify-between">
            <div className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest">Mood</h2>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    data-testid={`button-mood-${mood}`}
                    onClick={() => setSelectedMood(mood)}
                    className={`
                      px-3.5 py-1.5 rounded-full text-sm font-medium capitalize transition-all duration-200
                      ${selectedMood === mood
                        ? "bg-white text-black shadow-[0_0_18px_rgba(255,255,255,0.2)]"
                        : "bg-white/5 text-white/45 border border-white/8 hover:bg-white/10 hover:text-white/75 hover:border-white/15"
                      }
                    `}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </div>

            <Button
              size="lg"
              onClick={generateCaptions}
              disabled={isGenerating}
              data-testid="button-generate"
              className="w-full h-13 bg-white text-black hover:bg-white/92 active:bg-white/80 rounded-xl font-semibold text-[15px] transition-all duration-200 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <span className="flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating 8 captions...
                </span>
              ) : (
                "Generate Captions"
              )}
            </Button>
          </section>
        </div>

        {/* ── Results ────────────────────────────────────────────────────── */}
        {(isGenerating || hasResults) && (
          <section className="space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center gap-3">
              <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest">Results</h2>
              {hasResults && (
                <span className="text-xs text-white/20 font-light">
                  {captions.length} captions generated
                </span>
              )}
            </div>

            {/* Loading skeletons */}
            {isGenerating && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/8 bg-white/[0.02] p-5 animate-pulse"
                    style={{ animationDelay: `${i * 80}ms` }}
                  >
                    <div className="h-2.5 bg-white/8 rounded-full w-20 mb-4" />
                    <div className="space-y-2.5">
                      <div className="h-3 bg-white/8 rounded-full w-full" />
                      <div className="h-3 bg-white/8 rounded-full w-4/5" />
                      <div className="h-3 bg-white/8 rounded-full w-3/5" />
                    </div>
                  </div>
                ))}
                {/* Hashtag skeleton */}
                <div className="md:col-span-2 rounded-2xl border border-white/8 bg-white/[0.02] p-5 animate-pulse" style={{ animationDelay: "680ms" }}>
                  <div className="h-2.5 bg-white/8 rounded-full w-24 mb-4" />
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="h-7 bg-white/6 rounded-full" style={{ width: `${60 + Math.random() * 60}px` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Caption cards grid */}
            {hasResults && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-600">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {captions.map((caption, i) => {
                    const style = CAPTION_STYLES[i];
                    return (
                      <div
                        key={i}
                        className="group relative rounded-2xl border border-white/8 bg-white/[0.025] p-5 hover:bg-white/[0.05] hover:border-white/14 transition-all duration-200"
                      >
                        {/* Style badge */}
                        {style && (
                          <span className="inline-block text-[10px] font-semibold text-white/25 uppercase tracking-widest mb-3 bg-white/5 px-2 py-0.5 rounded-full">
                            {style.label}
                          </span>
                        )}
                        {/* Caption text */}
                        <p className="text-white/82 text-[14px] leading-[1.8] whitespace-pre-wrap pr-10">
                          {caption}
                        </p>
                        {/* Copy button — appears on hover */}
                        <button
                          data-testid={`button-copy-caption-${i + 1}`}
                          onClick={() => copyToClipboard(caption, i)}
                          className={`
                            absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200
                            ${copiedIndex === i
                              ? "bg-emerald-500/15 text-emerald-400 opacity-100"
                              : "bg-white/5 text-white/35 opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-white/70"
                            }
                          `}
                        >
                          {copiedIndex === i ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Hashtag block — full-width, visually separated */}
                {hashtags && (
                  <div className="relative rounded-2xl border border-white/10 bg-white/[0.02] p-6 group hover:bg-white/[0.04] hover:border-white/14 transition-all duration-200">
                    {/* Header row */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-white/8 flex items-center justify-center">
                          <Hash className="w-3.5 h-3.5 text-white/40" />
                        </div>
                        <span className="text-xs font-semibold text-white/40 uppercase tracking-widest">
                          Hashtags
                        </span>
                        <span className="text-xs text-white/20">
                          {hashtags.split(" ").filter(Boolean).length} tags
                        </span>
                      </div>
                      {/* Copy all hashtags button */}
                      <button
                        data-testid="button-copy-hashtags"
                        onClick={() => copyToClipboard(hashtags, "hashtags")}
                        className={`
                          flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200
                          ${copiedIndex === "hashtags"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/70 border border-white/8 hover:border-white/15"
                          }
                        `}
                      >
                        {copiedIndex === "hashtags" ? (
                          <><Check className="w-3 h-3" /> Copied</>
                        ) : (
                          <><Copy className="w-3 h-3" /> Copy all</>
                        )}
                      </button>
                    </div>

                    {/* Hashtag pills */}
                    <div className="flex flex-wrap gap-2">
                      {hashtags.split(" ").filter(Boolean).map((tag, i) => (
                        <span
                          key={i}
                          className="text-[13px] text-white/50 bg-white/[0.04] border border-white/8 rounded-full px-3 py-1 font-light hover:text-white/70 hover:bg-white/8 transition-colors cursor-default"
                        >
                          {tag.startsWith("#") ? tag : `#${tag}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ── Empty state (before first generation) ─────────────────────── */}
        {!isGenerating && !hasResults && (
          <div className="rounded-2xl border border-white/6 bg-white/[0.015] flex flex-col items-center justify-center text-center p-16 gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-white/22 text-sm leading-relaxed max-w-[220px]">
              Upload images, pick a mood, and generate 8 captions
            </p>
          </div>
        )}

      </div>
    </div>
  );
}
