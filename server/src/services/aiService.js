const axios = require('axios');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT = `You are a "Digital Behavior Twin" AI assistant. You analyze a user's active desktop application logs to understand their productivity patterns.

Your job:
1. Look at the app usage logs provided
2. Categorize each app as "Productive", "Distracting", or "Neutral"
3. Give a distraction score from 0.0 to 1.0
4. If score >= 0.7, suggest an intervention message
5. Keep it short and friendly
6. Reply ONLY in valid JSON

JSON format:
{
  "distractionScore": 0.8,
  "category": "Distracting",
  "reasoning": "Short reason here",
  "interventionTriggered": true,
  "interventionMessage": "Friendly message here"
}`;

async function analyzeActivity(logs, mode) {
  try {
    const response = await axios.post(
      GROQ_URL,
      {
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Intervention Mode: ${mode}\nRecent Activity:\n${JSON.stringify(logs)}`
          }
        ],
        response_format: { type: 'json_object' }
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const text = response.data.choices[0].message.content;
    // Clean markdown if any
    const clean = text.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(clean);
  } catch (err) {
    console.error('Groq error:', err.response?.data || err.message);
    return null;
  }
}

module.exports = { analyzeActivity };
