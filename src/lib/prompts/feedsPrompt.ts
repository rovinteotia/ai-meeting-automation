export const getFeedAnalysisPrompt = (title: string, contentSnippet: string) => `Analyze this technical blog post:
Title: ${title}
Content snippet: ${contentSnippet.substring(0, 1500)}

Please provide a JSON response with the following fields:
- "summary": A concise, engaging summary of the article (maximum 4 short lines).
- "skills": An array of up to 3 technical skills/tags relevant to this article (e.g., ["AI-assisted dev", "Security", "DevOps"]). Keep tags very short.
- "reviewer": Who this article is useful for (e.g., "Software Engineers", "Platform Teams", "Security Analysts").
- "ai_score": A score from 0-100 evaluating the technical depth and relevance.

Respond ONLY with valid JSON. Do not include markdown formatting or backticks.`;
