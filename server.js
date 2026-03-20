import express from 'express';
import fetch from 'node-fetch';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Allow requests from your domain only
app.use(cors({
  origin: ['https://pura.network', 'https://www.pura.network', 'http://localhost:3000']
}));

// ── MAIN ROUTE: analyze vendor form ──────────────────────────────────
app.post('/analyze', async (req, res) => {
  const formData = req.body;

  if (!formData || !formData.name) {
    return res.status(400).json({ error: 'Missing form data' });
  }

  const prompt = buildPrompt(formData);

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();

    if (!data.content || !data.content[0]) {
      return res.status(500).json({ error: 'Empty response from Claude' });
    }

    const raw = data.content[0].text.trim().replace(/```json|```/g, '').trim();

    let result;
    try {
      result = JSON.parse(raw);
    } catch (parseError) {
      console.error('JSON parse failed:', raw);
      return res.status(500).json({ error: 'Claude returned invalid JSON' });
    }

    res.json(result);

  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: 'Failed to reach Anthropic API' });
  }
});

// ── PROMPT BUILDER ────────────────────────────────────────────────────
function buildPrompt(data) {
  return `You are the Pura Network AI Vendor Assistant. A vendor just completed their onboarding questionnaire on pura.network — a marketplace for local businesses in Guanacaste, Costa Rica.

Analyze ALL their answers and produce a complete vendor onboarding result in valid JSON only. No extra text, no markdown fences — just the raw JSON object.

VENDOR ANSWERS:
${Object.entries(data).filter(([,v]) => v).map(([k,v]) => `${k}: ${v}`).join('\n')}

PURA NETWORK CATEGORIES: Eat & Drink | Health & Beauty | Sport & Fitness | Services | Home | Kids

PURA NETWORK PACKAGES:
- Starter: New business, zero/minimal online presence. Includes: Pura Network listing setup, Google Maps creation & optimization, Basic SEO tags, Contact info setup.
- Growth: Some presence, wants more tourists & consistency. Includes: everything in Starter + Review collection system, Social media content calendar (4 posts/month), Cross-promotion with nearby vendors, Monthly performance check-in.
- Pro: Established, ready to scale. Includes: everything in Growth + AI WhatsApp assistant, Booking/reservation integration, Featured placement on Pura Network, Regional tourist campaign inclusion, Custom landing page.
- Custom: Unusual needs, multiple services, or specific situations.

Return ONLY this JSON:
{
  "packageName": "Starter|Growth|Pro|Custom",
  "packageReasoning": "2-3 sentences why this package fits them, referencing their specific situation",
  "packageIncludes": ["item1", "item2", "item3", "item4"],
  "listingTitle": "SEO-friendly title for Pura Network (max 60 chars)",
  "categoryMatch": "exact Pura Network category name",
  "shortDescription": "2-sentence listing card description (max 120 chars) — punchy, visitor-facing",
  "fullDescription": "3-4 paragraph full listing description written for tourists/expats discovering this business on Pura Network. Warm, authentic, specific.",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6"],
  "priceRange": "formatted price range string",
  "hours": "formatted hours string",
  "growthStrategy": "3-4 specific actionable growth notes based on their blockers, traffic patterns, and goals.",
  "nextSteps": [
    {"step": "Step title", "detail": "Short detail"},
    {"step": "Step title", "detail": "Short detail"},
    {"step": "Step title", "detail": "Short detail"},
    {"step": "Step title", "detail": "Short detail"}
  ]
}`;
}

// ── HEALTH CHECK ──────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'Pura Vendor AI' }));

// ── CATCH-ALL: serve frontend ─────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Pura Vendor AI running on port ${PORT}`));
