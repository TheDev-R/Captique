import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  X,
  UploadCloud,
  Copy,
  CheckCircle2,
  Sparkles,
  Loader2,
} from "lucide-react";
import captiqueLogo from "@assets/captique-logo-removebg-preview_1779399601998.png";

// ─────────────────────────────────────────────────────────────────────────────
// PASTE YOUR GEMINI API KEY HERE
// Get one free at: https://aistudio.google.com/app/apikey
// ─────────────────────────────────────────────────────────────────────────────
const GEMINI_API_KEY = "AIzaSyDcCUbn2XfANMUaETE3TQE01XVywhZAWpw";
// ─────────────────────────────────────────────────────────────────────────────

// The Gemini model endpoint we'll call
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
// Available mood/style options the user can choose from
const MOODS = [
  "aesthetic",
  "cinematic",
  "gym",
  "luxury",
  "sport",
  "funny",
  "confident",
] as const;

type Mood = (typeof MOODS)[number];

// Each mood maps to a descriptive phrase that shapes the AI's output tone
const MOOD_PROMPTS: Record<Mood, string> = {
  aesthetic: "soft, dreamy, poetic — feel the moment, not just describe it",
  cinematic: "dramatic, visual storytelling, like a movie still",
  gym: "motivational, energetic, fitness-focused, raw hustle",
  luxury: "refined, aspirational, understated elegance",
  sport: "hype, competitive energy, team spirit, match-day intensity",
  funny: "witty, relatable, light-hearted humor",
  confident: "bold, empowered, self-assured",
};

// Converts a File object into a base64 string (required by Gemini's inlineData format)
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      // Strip the "data:image/...;base64," prefix — Gemini only wants the raw base64
      const result = reader.result as string;
      resolve(result.split(",")[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};

export default function CaptionStudio() {
  // Uploaded File objects (used for API calls)
  const [images, setImages] = useState<File[]>([]);
  // Object URLs for displaying image previews in the UI
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  // Currently selected mood/style
  const [selectedMood, setSelectedMood] = useState<Mood>("cinematic");
  // True while the Gemini API request is in-flight
  const [isGenerating, setIsGenerating] = useState(false);
  // The three captions returned by Gemini
  const [captions, setCaptions] = useState<string[]>([]);
  // The hashtag block returned by Gemini
  const [hashtags, setHashtags] = useState<string>("");
  // Tracks which copy button was just clicked (for the checkmark animation)
  const [copiedIndex, setCopiedIndex] = useState<number | "hashtags" | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Accepts files from either the drag-drop handler or the file input
  const handleFiles = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (validFiles.length === 0) return;

    setImages((prev) => [...prev, ...validFiles]);

    // Create preview URLs for display
    validFiles.forEach((file) => {
      const url = URL.createObjectURL(file);
      setImagePreviews((prev) => [...prev, url]);
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  // Remove a single image from the list and clean up its object URL
  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index]); // Free browser memory
      updated.splice(index, 1);
      return updated;
    });
  };

  // Main function: converts images to base64, builds the Gemini prompt, and parses the response
  const generateCaptions = async () => {
    // Guard: API key must be set by the developer
    if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
      toast({
        title: "API key not set",
        description:
          "Open CaptionStudio.tsx and paste your Gemini API key into the GEMINI_API_KEY variable.",
        variant: "destructive",
      });
      return;
    }

    // Guard: at least one image must be uploaded
    if (images.length === 0) {
      toast({
        title: "No images uploaded",
        description: "Upload at least one image before generating.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setCaptions([]);
    setHashtags("");

    try {
      // Convert every uploaded image to Gemini's inlineData format
      const imageParts = await Promise.all(
        images.map(async (file) => {
          const base64 = await fileToBase64(file);
          return {
            inlineData: {
              mimeType: file.type, // e.g. "image/jpeg"
              data: base64,
            },
          };
        }),
      );

      // Build the prompt — universal (not platform-specific), mood-aware
      const prompt = `You are an expert content strategist and copywriter. Carefully analyze all provided images together as a cohesive visual set.

Generate exactly 3 distinct captions for this content. The tone and style must be: ${selectedMood} (${MOOD_PROMPTS[selectedMood]}).
Then generate 20-25 relevant hashtags that match the visuals and the selected mood.

IMPORTANT: Format your response EXACTLY like this structure, with no additional text before or after:
CAPTION_1: [your first caption here]
CAPTION_2: [your second caption here]
CAPTION_3: [your third caption here]
HASHTAGS: [hashtag1 hashtag2 hashtag3 ... all hashtags space-separated]`;

      // Send the request to Gemini with all image parts + the text prompt
      const response = await fetch(GEMINI_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                ...imageParts, // All images sent together in one request
              ],
            },
          ],
          generationConfig: {
            temperature: 0.8, // Slightly creative but coherent
            maxOutputTokens: 1024, // Enough room for 3 captions + hashtags
          },
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
          errData?.error?.message || `API error: ${response.statusText}`,
        );
      }

      const data = await response.json();

      // Extract the text from Gemini's nested response structure
      const text: string | undefined =
        data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text)
        throw new Error("Empty response from Gemini. Please try again.");

      // Parse the structured response using regex labels
      const c1 =
        text.match(/CAPTION_1:\s*(.*?)(?=\nCAPTION_2:|$)/is)?.[1]?.trim() ?? "";
      const c2 =
        text.match(/CAPTION_2:\s*(.*?)(?=\nCAPTION_3:|$)/is)?.[1]?.trim() ?? "";
      const c3 =
        text.match(/CAPTION_3:\s*(.*?)(?=\nHASHTAGS:|$)/is)?.[1]?.trim() ?? "";
      const ht = text.match(/HASHTAGS:\s*(.*)/is)?.[1]?.trim() ?? "";

      const parsedCaptions = [c1, c2, c3].filter(Boolean);
      if (parsedCaptions.length === 0)
        throw new Error("Could not parse captions from the response.");

      setCaptions(parsedCaptions);
      if (ht) setHashtags(ht);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      toast({
        title: "Generation failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Copies text to clipboard and briefly shows a checkmark on the button
  const copyToClipboard = (text: string, index: number | "hashtags") => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8 font-sans selection:bg-white/20">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* ── Header ───────────────────────────────────────────────────── */}
        <header className="flex flex-col items-center justify-center pt-8 pb-4 text-center space-y-4">
          {/* Logo image — transparent background version, sized elegantly */}
          <img
            src={captiqueLogo}
            alt="Captique"
            className="w-20 h-20 md:w-24 md:h-24 object-contain select-none"
            draggable={false}
          />
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
            Captique
          </h1>
          <p className="text-white/40 text-lg max-w-md font-light">
            AI-powered caption generator for every moment
          </p>
        </header>

        {/* ── Main Content Grid ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Column: Inputs */}
          <div className="space-y-8">
            {/* Upload Section */}
            <section>
              <h2 className="text-lg font-medium text-white/90 mb-4">
                Visuals
              </h2>

              {/* Drag-and-drop zone */}
              <div
                className="glass-panel p-8 flex flex-col items-center justify-center text-center cursor-pointer border-dashed border-2 hover:bg-white/10 transition-colors"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                data-testid="dropzone-images"
              >
                <UploadCloud className="w-8 h-8 text-white/40 mb-4" />
                <p className="text-sm font-medium text-white/80">
                  Click or drag images here
                </p>
                <p className="text-xs text-white/40 mt-2">
                  Supports JPG, PNG, WEBP
                </p>
                {/* Hidden native file input */}
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  multiple
                  accept="image/*"
                  onChange={(e) =>
                    e.target.files && handleFiles(e.target.files)
                  }
                />
              </div>

              {/* Image preview grid — shown once images are added */}
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-4">
                  {imagePreviews.map((src, i) => (
                    <div
                      key={i}
                      className="relative aspect-square rounded-xl overflow-hidden group border border-white/10"
                    >
                      <img
                        src={src}
                        alt={`preview-${i}`}
                        className="object-cover w-full h-full"
                      />
                      {/* Remove button — only visible on hover */}
                      <button
                        onClick={() => removeImage(i)}
                        className="absolute top-1 right-1 p-1 bg-black/60 backdrop-blur-sm rounded-full text-white/80 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mood Selector */}
            <section>
              <h2 className="text-lg font-medium text-white/90 mb-4">Mood</h2>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    data-testid={`button-mood-${mood}`}
                    onClick={() => setSelectedMood(mood)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 capitalize ${
                      selectedMood === mood
                        ? "bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] scale-105"
                        : "glass-panel text-white/60 hover:text-white/90 hover:bg-white/10"
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </section>

            {/* Generate Button */}
            <Button
              size="lg"
              onClick={generateCaptions}
              disabled={isGenerating}
              data-testid="button-generate"
              className="w-full h-14 bg-white text-black hover:bg-white/90 rounded-xl font-semibold text-base transition-all active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Crafting magic...
                </>
              ) : (
                "Generate Captions"
              )}
            </Button>
          </div>

          {/* Right Column: Results */}
          <div className="space-y-8">
            <h2 className="text-lg font-medium text-white/90">Results</h2>

            {/* Empty state — nothing generated yet */}
            {!captions.length && !isGenerating && (
              <div className="glass-panel h-[400px] flex flex-col items-center justify-center text-center p-8 border-white/5">
                <Sparkles className="w-8 h-8 text-white/20 mb-4" />
                <p className="text-white/40 text-sm">
                  Your generated captions will appear here.
                </p>
              </div>
            )}

            {/* Loading skeleton — pulsing placeholder cards while Gemini works */}
            {isGenerating && (
              <div className="space-y-4 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="glass-panel p-6 h-32 flex flex-col gap-3"
                  >
                    <div className="h-4 bg-white/10 rounded w-3/4"></div>
                    <div className="h-4 bg-white/10 rounded w-full"></div>
                    <div className="h-4 bg-white/10 rounded w-5/6"></div>
                  </div>
                ))}
              </div>
            )}

            {/* Generated captions — fade in smoothly */}
            {captions.length > 0 && !isGenerating && (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
                {/* Caption cards */}
                {captions.map((caption, i) => (
                  <div
                    key={i}
                    className="glass-panel p-5 group relative transition-all hover:bg-white/10 hover:border-white/20"
                  >
                    {/* Caption label */}
                    <p className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-2">
                      Caption {i + 1}
                    </p>
                    <p className="text-white/90 text-sm leading-relaxed whitespace-pre-wrap mb-4 pr-8">
                      {caption}
                    </p>
                    {/* Copy button */}
                    <button
                      data-testid={`button-copy-caption-${i + 1}`}
                      onClick={() => copyToClipboard(caption, i)}
                      className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      {copiedIndex === i ? (
                        <CheckCircle2 className="w-4 h-4 text-green-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}

                {/* Hashtag block */}
                {hashtags && (
                  <div className="glass-panel p-5 group relative transition-all hover:bg-white/10 hover:border-white/20 mt-8">
                    <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
                      Hashtags
                    </h3>
                    <p className="text-white/70 text-sm leading-relaxed pr-8">
                      {hashtags}
                    </p>
                    <button
                      data-testid="button-copy-hashtags"
                      onClick={() => copyToClipboard(hashtags, "hashtags")}
                      className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      {copiedIndex === "hashtags" ? (
                        <CheckCircle2 className="w-4 h-4 text-green-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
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
