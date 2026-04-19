import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export async function generateObjectives(
  club: string,
  league: string,
  season: string,
  budget: number
) {
  const prompt = `Gerar objetivos realistas para o clube ${club} jogando a ${league} na temporada ${season} com uma verba de transferência de ${budget}. 
  Considere o prestígio real do clube e a competitividade da liga.
  Retorne exatamente no formato JSON solicitado.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction: "Você é um assistente especialista em modo carreira de FIFA/EA FC. Gere 3 objetivos categorizados em 'Curto', 'Médio' e 'Longo' prazo.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ["Short", "Medium", "Long"] },
            title: { type: Type.STRING },
            description: { type: Type.STRING }
          },
          required: ["type", "title", "description"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return [];
  }
}
