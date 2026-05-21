import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { X, UploadCloud, Copy, Check, Sparkles, Loader2 } from "lucide-react";
import captiqueLogo from "@assets/captique-logo-removebg-preview_1779399601998.png";

// ─────────────────────────────────────────────────────────────────────────────
// PASTE YOUR GEMINI API KEY HERE
// Get one free at: https://aistudio.google.com/app/apikey
// ─────────────────────────────────────────────────────────────────────────────
const GEMINI_API_KEY = "AIzaSyDcCUbn2XfANMUaETE3TQE01XVywhZAWpw";
// ─────────────────────────────────────────────────────────────────────────────

const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

// ─────────────────────────────────────────────────────────────────────────────
// MOOD SYSTEM
// Each mood has a label (displayed), a tone description, a writing style guide,
// and a hashtag direction — all used to shape the AI output meaningfully.
// ─────────────────────────────────────────────────────────────────────────────
const MOODS = [
  "aesthetic",
  "cinematic",
  "sport",
  "luxury",
  "chill",
  "emotional",
  "travel",
  "dark",
  "gym",
  "confident",
  "minimal",
  "vintage",
  "dreamy",
  "hype",
] as const;

type Mood = (typeof MOODS)[number];

// Detailed per-mood prompt instructions passed directly to Gemini
const MOOD_DETAILS: Record<Mood, { tone: string; style: string; hashtags: string }> = {
  aesthetic: {
    tone: "soft, atmospheric, poetic, tender — the feeling of a perfect moment frozen in time",
    style: "short lyrical lines, sensory language, white space in the writing, no forced rhymes, reads like a journal entry or a quiet thought",
    hashtags: "visual art, photography, soft aesthetics, mood boards, quiet luxury",
  },
  cinematic: {
    tone: "dramatic, intentional, like a frame pulled from an arthouse film",
    style: "sparse but heavy sentences, strong visual language, feels like a movie tagline or a director's note, third-person or observational perspective",
    hashtags: "film photography, cinematography, visual storytelling, directors, moody edits",
  },
  sport: {
    tone: "raw competitive energy, match-day intensity, team spirit, the hunger to win",
    style: "punchy, direct, short sentences that hit hard, action verbs, reads like commentary or pre-match motivation",
    hashtags: "sports, athlete, competition, matchday, performance, training, winning",
  },
  luxury: {
    tone: "refined, understated, aspirational — the kind of wealth that doesn't announce itself loudly",
    style: "elegant phrasing, minimal punctuation, confident restraint, reads like a high-end brand campaign, never boastful",
    hashtags: "luxury lifestyle, high fashion, fine living, premium brands, exclusive",
  },
  chill: {
    tone: "relaxed, easy, unbothered — a slow Sunday morning energy",
    style: "conversational, breezy, natural rhythm, lowercase feel even if written properly, reads like a text you'd send a friend",
    hashtags: "slow living, good vibes, relaxed, weekend, peace, lowkey, cozy",
  },
  emotional: {
    tone: "vulnerable, honest, deeply human — touches something real",
    style: "sincere and personal, intimate observations, no performance, could read like a voice note transcribed, avoids clichés",
    hashtags: "real talk, feelings, vulnerability, human, personal growth, self-reflection",
  },
  travel: {
    tone: "wanderlust, discovery, that untranslatable feeling of being somewhere new",
    style: "vivid and place-specific, sensory details, a mix of wonder and grounded observation, reads like a well-written travel journal",
    hashtags: "travel, wanderlust, explore, adventure, destinations, journey, passport",
  },
  dark: {
    tone: "moody, brooding, intense — beauty found in shadows and contrasts",
    style: "cryptic or philosophical phrasing, short and weighted, could double as a lyric or a poem fragment, avoids trying too hard",
    hashtags: "dark aesthetic, moody vibes, contrast, editorial, shadow, noir, raw",
  },
  gym: {
    tone: "relentless drive, grit, the discipline of showing up every day",
    style: "hard-hitting short sentences, no fluff, first person or imperative voice, reads like something written on a gym wall or a training log",
    hashtags: "fitness, gym, training, gains, workout, discipline, athlete, grind",
  },
  confident: {
    tone: "self-assured, unbothered, secure — not arrogant, just deeply settled",
    style: "declarative sentences, no hedging, direct and clear, reads like someone who has nothing to prove and knows it",
    hashtags: "self confidence, mindset, unbothered, power, self-love, main character energy",
  },
  minimal: {
    tone: "quiet, intentional, stripped to the essential — less is more",
    style: "extremely short captions, sometimes just one sentence or even a phrase, no excess words, every word earns its place",
    hashtags: "minimalism, clean aesthetic, less is more, simplicity, white space, calm",
  },
  vintage: {
    tone: "nostalgic, warm, tinged with the texture of memory and old photographs",
    style: "timeless phrasing, references to feeling rather than trends, reads like something written in an old diary or on the back of a photo",
    hashtags: "vintage, nostalgia, film grain, retro, analog, timeless, old soul",
  },
  dreamy: {
    tone: "surreal, floating, somewhere between sleep and waking — soft magic",
    style: "flowing sentences, dreamy imagery, slightly abstract, reads like a half-remembered dream or a slow-motion moment",
    hashtags: "dreamy, surreal, soft light, golden hour, ethereal, fantasy, cloudcore",
  },
  hype: {
    tone: "electric, loud, turned all the way up — pure energy and momentum",
    style: "short punchy lines, exclamation points used sparingly but powerfully, reads like a hype reel intro or a viral moment caption",
    hashtags: "hype, viral, energy, moments, trending, fire, culture, wave",
  },
};

// Converts a File to raw base64 (strips the data URI prefix Gemini doesn't want)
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
      toast({
        title: "API key not configured",
        description: "Open CaptionStudio.tsx and paste your Gemini API key into the GEMINI_API_KEY constant.",
        variant: "destructive",
      });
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
      // Convert all images to Gemini's inlineData format in parallel
      const imageParts = await Promise.all(
        images.map(async (file) => ({
          inlineData: { mimeType: file.type, data: await fileToBase64(file) },
        }))
      );

      const { tone, style, hashtags: hashtagDir } = MOOD_DETAILS[selectedMood];

      // ── Prompt Engineering ────────────────────────────────────────────────
      // Instructs Gemini to deeply read the visuals, then produce three
      // genuinely different captions that feel human-written and social-ready.
      const prompt = `You are a world-class creative copywriter who specialises in social media content for creators, brands, and cultural figures. You have an exceptional eye for visual storytelling and tone.

Study ALL provided images carefully as a single cohesive set. Observe:
- Subject matter and composition
- Mood, lighting, colour palette and contrast
- Emotion, energy, and atmosphere
- Setting, fashion, objects, and environment
- Any implicit narrative or feeling the images suggest

Your task: write 3 completely distinct captions for this content using the "${selectedMood}" mood.

MOOD DEFINITION FOR "${selectedMood.toUpperCase()}":
- Tone: ${tone}
- Writing style: ${style}
- Hashtag direction: ${hashtagDir}

CAPTION RULES (follow strictly):
- Each caption must feel GENUINELY DIFFERENT in structure and approach — vary between short/punchy, mid-length cinematic, and something more personal or poetic
- Write like a real human creator, not an AI assistant
- Never start two captions the same way
- No generic filler phrases like "capturing the moment", "embracing life", "living my best life"
- No excessive punctuation, no ellipsis overuse
- No robotic sentence structures like "In a world where..."
- Maximum 1 emoji per caption, only if it genuinely adds to the mood — most captions should have zero
- Each caption should feel ready to post as-is

HASHTAG RULES:
- Generate exactly 22 hashtags
- Mix: 6 broad reach tags, 8 niche community tags, 5 mood/aesthetic tags, 3 highly specific tags
- No spaces within hashtags, all lowercase, no punctuation
- Make them feel curated, not auto-generated

OUTPUT FORMAT — respond with ONLY this, no preamble, no commentary:
CAPTION_1: [caption text]
CAPTION_2: [caption text]
CAPTION_3: [caption text]
HASHTAGS: [22 hashtags space-separated]`;

      const response = await fetch(GEMINI_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, ...imageParts] }],
          generationConfig: {
            temperature: 0.9,        // Higher creativity for varied outputs
            topP: 0.95,
            maxOutputTokens: 1200,
          },
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error?.message || `API error ${response.status}`);
      }

      const data = await response.json();
      const text: string | undefined = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Empty response from Gemini. Please try again.");

      // Parse the structured labels out of the response
      const c1 = text.match(/CAPTION_1:\s*(.*?)(?=\nCAPTION_2:|$)/is)?.[1]?.trim() ?? "";
      const c2 = text.match(/CAPTION_2:\s*(.*?)(?=\nCAPTION_3:|$)/is)?.[1]?.trim() ?? "";
      const c3 = text.match(/CAPTION_3:\s*(.*?)(?=\nHASHTAGS:|$)/is)?.[1]?.trim() ?? "";
      const ht = text.match(/HASHTAGS:\s*(.*)/is)?.[1]?.trim() ?? "";

      const parsed = [c1, c2, c3].filter(Boolean);
      if (!parsed.length) throw new Error("Could not parse captions. Please try again.");

      setCaptions(parsed);
      if (ht) setHashtags(ht);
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

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-white/20">
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-14">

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

        {/* ── Main Grid ──────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">

          {/* LEFT — Inputs */}
          <div className="flex flex-col gap-8">

            {/* Upload */}
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-white/50 uppercase tracking-widest">Visuals</h2>
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                data-testid="dropzone-images"
                className={`
                  relative rounded-2xl border-2 border-dashed p-10 flex flex-col items-center justify-center text-center cursor-pointer
                  transition-all duration-300
                  ${isDragging
                    ? "border-white/40 bg-white/8 scale-[1.01]"
                    : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                  }
                `}
              >
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center mb-4">
                  <UploadCloud className="w-5 h-5 text-white/40" />
                </div>
                <p className="text-sm font-medium text-white/70 mb-1">
                  {isDragging ? "Drop to upload" : "Click or drag images here"}
                </p>
                <p className="text-xs text-white/30">JPG, PNG, WEBP — multiple supported</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  multiple
                  accept="image/*"
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                />
              </div>

              {/* Image previews */}
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-4 gap-2 mt-1">
                  {imagePreviews.map((src, i) => (
                    <div
                      key={i}
                      className="relative aspect-square rounded-xl overflow-hidden group border border-white/8"
                    >
                      <img src={src} alt={`preview-${i}`} className="object-cover w-full h-full" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all duration-200" />
                      <button
                        onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                        className="absolute top-1.5 right-1.5 w-5 h-5 bg-black/70 backdrop-blur-sm rounded-full flex items-center justify-center text-white/80 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/90"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mood selector */}
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-white/50 uppercase tracking-widest">Mood</h2>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    data-testid={`button-mood-${mood}`}
                    onClick={() => setSelectedMood(mood)}
                    className={`
                      px-3.5 py-1.5 rounded-full text-sm font-medium capitalize transition-all duration-200
                      ${selectedMood === mood
                        ? "bg-white text-black shadow-[0_0_18px_rgba(255,255,255,0.25)]"
                        : "bg-white/5 text-white/50 border border-white/8 hover:bg-white/10 hover:text-white/80 hover:border-white/15"
                      }
                    `}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </section>

            {/* Generate button */}
            <Button
              size="lg"
              onClick={generateCaptions}
              disabled={isGenerating}
              data-testid="button-generate"
              className="w-full h-13 bg-white text-black hover:bg-white/92 active:bg-white/80 rounded-xl font-semibold text-[15px] transition-all duration-200 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_40px_rgba(255,255,255,0.08)]"
            >
              {isGenerating ? (
                <span className="flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating...
                </span>
              ) : (
                "Generate Captions"
              )}
            </Button>
          </div>

          {/* RIGHT — Results */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-white/50 uppercase tracking-widest">Results</h2>

            {/* Empty state */}
            {!captions.length && !isGenerating && (
              <div className="rounded-2xl border border-white/8 bg-white/[0.02] flex flex-col items-center justify-center text-center p-12 gap-4 min-h-[380px]">
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white/20" />
                </div>
                <p className="text-white/25 text-sm leading-relaxed max-w-[200px]">
                  Upload images, pick a mood, and generate
                </p>
              </div>
            )}

            {/* Loading skeleton */}
            {isGenerating && (
              <div className="flex flex-col gap-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/8 bg-white/[0.03] p-5 animate-pulse"
                    style={{ animationDelay: `${i * 120}ms` }}
                  >
                    <div className="h-3 bg-white/8 rounded-full w-16 mb-4" />
                    <div className="space-y-2.5">
                      <div className="h-3.5 bg-white/8 rounded-full w-full" />
                      <div className="h-3.5 bg-white/8 rounded-full w-5/6" />
                      <div className="h-3.5 bg-white/8 rounded-full w-4/6" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Generated results */}
            {captions.length > 0 && !isGenerating && (
              <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-3 duration-500">
                {captions.map((caption, i) => (
                  <div
                    key={i}
                    className="group relative rounded-2xl border border-white/8 bg-white/[0.03] p-5 hover:bg-white/[0.06] hover:border-white/14 transition-all duration-200"
                  >
                    <p className="text-[11px] font-semibold text-white/25 uppercase tracking-widest mb-3">
                      Option {i + 1}
                    </p>
                    <p className="text-white/85 text-[14px] leading-[1.75] pr-10 whitespace-pre-wrap">
                      {caption}
                    </p>
                    <button
                      data-testid={`button-copy-caption-${i + 1}`}
                      onClick={() => copyToClipboard(caption, i)}
                      className={`
                        absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200
                        ${copiedIndex === i
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-white/5 text-white/40 opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-white/70"
                        }
                      `}
                    >
                      {copiedIndex === i ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}

                {/* Hashtag block */}
                {hashtags && (
                  <div className="group relative rounded-2xl border border-white/8 bg-white/[0.02] p-5 hover:bg-white/[0.04] hover:border-white/12 transition-all duration-200 mt-2">
                    <p className="text-[11px] font-semibold text-white/25 uppercase tracking-widest mb-3">
                      Hashtags
                    </p>
                    <p className="text-white/45 text-[13px] leading-[1.9] pr-10 font-light">
                      {hashtags}
                    </p>
                    <button
                      data-testid="button-copy-hashtags"
                      onClick={() => copyToClipboard(hashtags, "hashtags")}
                      className={`
                        absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200
                        ${copiedIndex === "hashtags"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-white/5 text-white/40 opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-white/70"
                        }
                      `}
                    >
                      {copiedIndex === "hashtags" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
