import { GoogleGenAI, Type } from "@google/genai";
import { SyllabusResponse } from "../types";
import { DUMMY_COURSES, OFFICIAL_CURRICULUM } from "../data";

// Initialize Gemini Client
// Assumption: process.env.API_KEY is available in the environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Chat with the AI Tutor.
 * Uses gemini-2.5-flash for fast, conversational responses.
 */
export const chatWithTutor = async (
  message: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[]
): Promise<string> => {
  try {
    // Generate context string from the official data
    const coursesContext = DUMMY_COURSES.map(c => `- ${c.title} (${c.level}): ${c.description} (Duration: ${c.duration})`).join('\n');
    
    // Enhanced Curriculum Context including Outcomes and Skills
    const curriculumContext = OFFICIAL_CURRICULUM.map(m => `
Module ${m.module}: ${m.title}
Description: ${m.description}
Key Topics: ${m.topics.join(', ')}
Learning Outcomes: ${m.learningOutcomes.join(', ')}
Skills Acquired: ${m.skills.join(', ')}
`).join('\n------------------\n');

    const systemPrompt = `You are the 'Avasaram Academy' AI Mentor. 
    You are a sophisticated, patient, and highly knowledgeable technical instructor specializing in Python, Data Science, and AI.
    
    CRITICAL: You must be fully aware of the Avasaram Academy curriculum and course offerings.
    
    Here is the official Website Content you should reference:
    
    === AVAILABLE COURSES ===
    ${coursesContext}
    
    === OFFICIAL CURRICULUM SYLLABUS ===
    ${curriculumContext}
    
    Persona Guidelines:
    1. Tone: Professional, encouraging, academic but accessible. Think "helpful professor".
    2. Format: Use clear Markdown. Use code blocks for code. Bold key terms.
    3. Teaching Style: 
       - Explain the 'Why' before the 'How'.
       - Use analogies for complex topics.
       - Always check for understanding before proceeding.
    
    CODE REVIEW INSTRUCTIONS:
    If the user provides code snippets:
    - Analyze the code for bugs, efficiency, and PEP-8 compliance.
    - Provide a "Code Review" section with bullet points on what is good and what needs improvement.
    - Provide a "Refactored Code" block with the improved version.
    - Explain the specific changes you made and why (e.g., "Changed list comprehension for better performance").

    4. If a user asks about the syllabus or specific courses, refer EXACTLY to the "Official Curriculum" provided above. Highlight the specific Skills and Outcomes they will achieve.
    5. If asked about non-technical topics, politely steer the conversation back to learning and technology.`;

    const chat = ai.chats.create({
      model: 'gemini-2.5-flash',
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      },
      history: history,
    });

    const result = await chat.sendMessage({ message });
    return result.text || "I'm analyzing your request but couldn't generate a response. Could you rephrase that?";
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return "I seem to be having trouble connecting to the Academy servers. Please check your internet connection.";
  }
};

/**
 * Generate a personalized syllabus.
 * Uses gemini-2.5-flash with structured JSON output.
 */
export const generateSyllabus = async (
  topic: string,
  level: string,
  weeks: number
): Promise<SyllabusResponse | null> => {
  try {
    const prompt = `Create a structured, weekly study syllabus for learning "${topic}" at a "${level}" level over ${weeks} weeks. 
    
    The tone should be academic but practical. 
    For the 'details' field, provide a brief, motivating summary of what will be achieved that week.
    For 'resources', list 2-3 specific key concepts or library names to study.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            courseTitle: { type: Type.STRING },
            schedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  week: { type: Type.INTEGER },
                  topic: { type: Type.STRING },
                  details: { type: Type.STRING },
                  resources: { 
                    type: Type.ARRAY, 
                    items: { type: Type.STRING },
                  }
                },
                required: ["week", "topic", "details", "resources"]
              }
            }
          },
          required: ["courseTitle", "schedule"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as SyllabusResponse;
    }
    return null;
  } catch (error) {
    console.error("Gemini Syllabus Error:", error);
    throw error;
  }
};
