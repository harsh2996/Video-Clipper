import { GoogleGenAI, Type } from "@google/genai";
import { Clip, ClipStyle } from "../types";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const clipSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "A short, viral-style title for the clip (max 10 words).",
    },
    description: {
      type: Type.STRING,
      description: "A brief, exciting description of the clip's content.",
    },
    startTime: {
      type: Type.STRING,
      description: "The start time of the clip in HH:MM:SS format.",
    },
    endTime: {
      type: Type.STRING,
      description: "The end time of the clip in HH:MM:SS format, ensuring the clip duration adheres to the requested length.",
    },
  },
  required: ["title", "description", "startTime", "endTime"],
};

const fileToGenerativePart = async (file: File) => {
    const base64EncodedDataPromise = new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
};


export const generateClipIdeas = async (
  videoFile: File,
  styles: ClipStyle[],
  clipCount: number,
  selectionMode: 'include' | 'exclude',
  durationRange: [number, number]
): Promise<Clip[]> => {
  let stylePromptPart: string;

  if (selectionMode === 'include') {
    stylePromptPart = `The styles for these clips should be inspired by the following categories: ${styles.join(', ')}. If multiple styles are provided, you can generate a mix of clips that reflect these different styles.`;
  } else { // exclude
    if (styles.length > 0) {
      stylePromptPart = `Generate clips in any engaging style, BUT you must explicitly AVOID generating clips in the following styles: ${styles.join(', ')}. Focus on other creative styles not on this list.`;
    } else {
      stylePromptPart = 'Generate a variety of clip styles that would perform well on social media.';
    }
  }

  const prompt = `
    You are an expert anime video editor specializing in creating viral clips for social media (TikTok, Instagram Reels, YouTube Shorts).
    Analyze the provided anime video file and generate exactly ${clipCount} distinct, engaging clip ideas that would perform well on these platforms.
    
    The generated clips must be between ${durationRange[0]} and ${durationRange[1]} seconds long.
    
    ${stylePromptPart}

    Based on the video's content, visuals, and audio, identify the most high-impact, emotional, or exciting moments. For each clip idea, provide a viral title, a short description, and precise start/end timestamps.
    Ensure the output is a valid JSON array of objects.
  `;

  try {
    const videoPart = await fileToGenerativePart(videoFile);
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: { parts: [videoPart, { text: prompt }] },
      config: {
        thinkingConfig: { thinkingBudget: 32768 },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: clipSchema,
        },
      },
    });

    const jsonText = response.text.trim();
    const clips = JSON.parse(jsonText);
    return clips;
  } catch (error) {
    console.error("Error generating clip ideas:", error);
    throw new Error("AI failed to analyze the video. It may be too long, in an unsupported format, or a network issue occurred. Please try again.");
  }
};

export const transcribeAudio = async (audioFile: File): Promise<string> => {
    try {
        const audioPart = await fileToGenerativePart(audioFile);
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: { parts: [audioPart, {text: "Transcribe this audio accurately, including punctuation."}] },
        });
        return response.text;
    } catch (error) {
        console.error("Error transcribing audio:", error);
        throw new Error("Failed to transcribe audio. Please check the audio file and try again.");
    }
};