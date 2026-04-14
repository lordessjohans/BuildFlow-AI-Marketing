import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const generateAdCopy = async (platform: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Generate three distinct sets of ad copy for a construction contractor's social media campaign specifically tailored for ${platform}. Each set must include: 1. A punchy Headline. 2. Vibrant Body Text tailored to ${platform}'s audience and typical format (e.g., short/punchy/trending for TikTok, visual/aesthetic-focused for Instagram, community/story-driven for Facebook). 3. A clear Call-to-Action (CTA). Focus on different angles: one for 'Luxury Renovations', one for 'Speed/Efficiency', and one for 'Reliability/Trust'. Use emojis appropriate for ${platform} and high-energy language.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            angle: { type: Type.STRING },
            headline: { type: Type.STRING },
            body: { type: Type.STRING },
            cta: { type: Type.STRING }
          },
          required: ["angle", "headline", "body", "cta"]
        }
      }
    }
  });

  return JSON.parse(response.text);
};
