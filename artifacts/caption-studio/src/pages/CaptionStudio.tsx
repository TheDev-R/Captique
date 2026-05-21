import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { X, UploadCloud, Copy, CheckCircle2, Sparkles, Loader2 } from "lucide-react";

const MOODS = [
  "aesthetic",
  "cinematic",
  "gym",
  "luxury",
  "football",
  "funny",
  "confident"
] as const;

type Mood = typeof MOODS[number];

const MOOD_PROMPTS: Record<Mood, string> = {
  aesthetic: "soft, dreamy, poetic — feel the moment, not just describe it",
  cinematic: "dramatic, visual storytelling, like a movie still",
  gym: "motivational, energetic, fitness-focused, raw hustle",
  luxury: "refined, aspirational, understated elegance",
  football: "hype, team spirit, match-day energy",
  funny: "witty, relatable, light-hearted humor",
  confident: "bold, empowered, self-assured"
};

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

export default function CaptionStudio() {
  const [apiKey, setApiKey] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [selectedMood, setSelectedMood] = useState<Mood>("cinematic");
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [captions, setCaptions] = useState<string[]>([]);
  const [hashtags, setHashtags] = useState<string>("");
  
  const [copiedIndex, setCopiedIndex] = useState<number | 'hashtags' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const stored = localStorage.getItem("gemini_api_key");
    if (stored) setApiKey(stored);
  }, []);

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setApiKey(val);
    localStorage.setItem("gemini_api_key", val);
  };

  const handleFiles = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (validFiles.length === 0) return;
    
    setImages(prev => [...prev, ...validFiles]);
    
    validFiles.forEach(file => {
      const url = URL.createObjectURL(file);
      setImagePreviews(prev => [...prev, url]);
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index]);
      updated.splice(index, 1);
      return updated;
    });
  };

  const generateCaptions = async () => {
    if (!apiKey) {
      toast({ title: "API Key required", description: "Please enter your Gemini API key first.", variant: "destructive" });
      return;
    }
    if (images.length === 0) {
      toast({ title: "Images required", description: "Please upload at least one image.", variant: "destructive" });
      return;
    }

    setIsGenerating(true);
    setCaptions([]);
    setHashtags("");

    try {
      const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

      const imageParts = await Promise.all(
        images.map(async (file) => {
          const base64 = await fileToBase64(file);
          return {
            inlineData: {
              mimeType: file.type,
              data: base64
            }
          };
        })
      );

      const prompt = `You are an expert Instagram content strategist. Analyze all provided images together as a cohesive set.
Generate exactly 3 different Instagram captions for these images. The mood/vibe should be: ${selectedMood} (${MOOD_PROMPTS[selectedMood]}).
Then generate 20-25 relevant hashtags.

IMPORTANT: Format your response EXACTLY like this (no extra text before or after):
CAPTION_1: [your first caption here]
CAPTION_2: [your second caption here]  
CAPTION_3: [your third caption here]
HASHTAGS: [hashtag1 hashtag2 hashtag3 ... all hashtags space-separated]`;

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              ...imageParts
            ]
          }],
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 1024
          }
        })
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!text) throw new Error("Invalid response from Gemini API");

      const c1Match = text.match(/CAPTION_1:\s*(.*?)(?=\nCAPTION_2:|$)/is);
      const c2Match = text.match(/CAPTION_2:\s*(.*?)(?=\nCAPTION_3:|$)/is);
      const c3Match = text.match(/CAPTION_3:\s*(.*?)(?=\nHASHTAGS:|$)/is);
      const htMatch = text.match(/HASHTAGS:\s*(.*)/is);

      const parsedCaptions = [
        c1Match ? c1Match[1].trim() : "",
        c2Match ? c2Match[1].trim() : "",
        c3Match ? c3Match[1].trim() : ""
      ].filter(Boolean);

      setCaptions(parsedCaptions);
      if (htMatch) setHashtags(htMatch[1].trim());

    } catch (err: any) {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (text: string, index: number | 'hashtags') => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8 font-sans selection:bg-white/20">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header */}
        <header className="flex flex-col items-center justify-center pt-8 pb-4 text-center space-y-4">
          <div className="inline-flex items-center justify-center p-3 bg-white/5 rounded-2xl border border-white/10 mb-2">
            <Sparkles className="w-6 h-6 text-white/80" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
            Caption Studio
          </h1>
          <p className="text-white/40 text-lg max-w-md font-light">
            Premium AI Instagram caption generator
          </p>
        </header>

        {/* API Key Section */}
        <section className="glass-panel p-6 space-y-4 max-w-xl mx-auto">
          <div className="flex items-center justify-between">
            <Label htmlFor="api-key" className="text-sm font-medium text-white/70">
              Google Gemini API Key
            </Label>
            <div className="flex items-center gap-2 text-xs">
              <span className="relative flex h-2 w-2">
                {apiKey ? (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </>
                ) : (
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                )}
              </span>
              <span className={apiKey ? "text-green-400/80" : "text-white/30"}>
                {apiKey ? "Connected" : "Disconnected"}
              </span>
            </div>
          </div>
          <Input
            id="api-key"
            type="password"
            placeholder="Paste your Google Gemini API key here"
            value={apiKey}
            onChange={handleApiKeyChange}
            data-testid="input-api-key"
            className="glass-input h-12 px-4 placeholder:text-white/20 text-white"
          />
        </section>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Left Column: Inputs */}
          <div className="space-y-8">
            {/* Upload Section */}
            <section>
              <h2 className="text-lg font-medium text-white/90 mb-4">Visuals</h2>
              <div 
                className="glass-panel p-8 flex flex-col items-center justify-center text-center cursor-pointer border-dashed border-2 hover:bg-white/10 transition-colors"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                data-testid="dropzone-images"
              >
                <UploadCloud className="w-8 h-8 text-white/40 mb-4" />
                <p className="text-sm font-medium text-white/80">Click or drag images here</p>
                <p className="text-xs text-white/40 mt-2">Supports JPG, PNG, WEBP</p>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  multiple 
                  accept="image/*"
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                />
              </div>

              {/* Previews */}
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-4">
                  {imagePreviews.map((src, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden group border border-white/10">
                      <img src={src} alt="preview" className="object-cover w-full h-full" />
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

            {/* Mood Section */}
            <section>
              <h2 className="text-lg font-medium text-white/90 mb-4">Mood</h2>
              <div className="flex flex-wrap gap-2">
                {MOODS.map(mood => (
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
            
            {!captions.length && !isGenerating && (
              <div className="glass-panel h-[400px] flex flex-col items-center justify-center text-center p-8 border-white/5">
                <Sparkles className="w-8 h-8 text-white/20 mb-4" />
                <p className="text-white/40 text-sm">Your generated captions will appear here.</p>
              </div>
            )}

            {isGenerating && (
              <div className="space-y-4 animate-pulse">
                {[1, 2, 3].map(i => (
                  <div key={i} className="glass-panel p-6 h-32 flex flex-col gap-3">
                    <div className="h-4 bg-white/10 rounded w-3/4"></div>
                    <div className="h-4 bg-white/10 rounded w-full"></div>
                    <div className="h-4 bg-white/10 rounded w-5/6"></div>
                  </div>
                ))}
              </div>
            )}

            {captions.length > 0 && !isGenerating && (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
                {captions.map((caption, i) => (
                  <div key={i} className="glass-panel p-5 group relative transition-all hover:bg-white/10 hover:border-white/20">
                    <p className="text-white/90 text-sm leading-relaxed whitespace-pre-wrap mb-4 pr-8">
                      {caption}
                    </p>
                    <button
                      data-testid={`button-copy-caption-${i+1}`}
                      onClick={() => copyToClipboard(caption, i)}
                      className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      {copiedIndex === i ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                ))}

                {hashtags && (
                  <div className="glass-panel p-5 group relative transition-all hover:bg-white/10 hover:border-white/20 mt-8">
                    <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Hashtags</h3>
                    <p className="text-white/70 text-sm leading-relaxed pr-8">
                      {hashtags}
                    </p>
                    <button
                      data-testid="button-copy-hashtags"
                      onClick={() => copyToClipboard(hashtags, 'hashtags')}
                      className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      {copiedIndex === 'hashtags' ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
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
