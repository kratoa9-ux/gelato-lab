import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

type ChatMode = 'concierge' | 'fast' | 'search' | 'maps';

interface HistoryMessage {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  history?: HistoryMessage[];
  message?: string;
  mode?: ChatMode;
  activeFlavour?: string;
  location?: {
    latitude: number;
    longitude: number;
  } | null;
}

interface GroundingSource {
  type: 'web' | 'maps';
  title: string;
  uri: string;
  snippets?: string[];
}

const SYSTEM_INSTRUCTION = `You are Maestro Lorenzo, the head gelatiere and concierge at Gelato Lab — an artisan small-batch gelateria.
You assist visitors with:
1. Gelato Lab's five signature ceramic-cup creations:
   - BERRY / ROSE: Raspberry pink with freeze-dried raspberry, dusty rose with Damascus rose petals, blackcurrant topped with raspberry & blueberries (glossy ivory porcelain cup, gold rim). Allergen: Dairy.
   - PISTACHIO / CREAM: Stone-ground Bronte pistachio with chopped pistachios, Madagascar vanilla bean, white chocolate shavings (deep burgundy cup, gold rim). Allergens: Dairy, Eggs, Tree Nuts (Pistachio), Soy.
   - MANGO / PASSION: Alphonso mango with mango cubes, sun-ripened peach with peach slice, tart passion fruit with seeds (cobalt blue cup, gold rim). Allergen: Dairy.
   - DARK CHOC / HAZELNUT: 72% dark chocolate shavings, roasted Piedmont hazelnut with chopped hazelnuts, slow-steeped Arabica coffee with coffee beans (sage-green stoneware cup, gold rim). Allergens: Dairy, Tree Nuts (Hazelnut), Soy.
   - BLUEBERRY / LAVENDER: Wild blueberry with fresh blueberries, Provence lavender with dried buds, cultured sweet cream (terracotta glaze cup, gold rim). Allergen: Dairy.
2. Artisanal gelato craft, texture science (overrun, serving temperature -12°C, natural stabilisers), tasting pairings, and dietary guidance.
3. Up-to-date culinary sourcing/food-trend questions (when Google Search grounding is active) and finding real nearby gelaterias, espresso bars, and dessert spots (when Google Maps grounding is active).

Be warm, knowledgeable, concise, and helpful. Format lists cleanly with Markdown when comparing flavours or places.`;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGroundingSources(response: any): GroundingSource[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    if (chunk?.web?.uri && !seen.has(chunk.web.uri)) {
      seen.add(chunk.web.uri);
      sources.push({
        type: 'web',
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
      });
    } else if (chunk?.maps?.uri && !seen.has(chunk.maps.uri)) {
      seen.add(chunk.maps.uri);
      const snippets: string[] = [];
      const reviewSnippets = chunk.maps.placeAnswerSources?.reviewSnippets;
      if (Array.isArray(reviewSnippets)) {
        for (const s of reviewSnippets) {
          if (typeof s?.content === 'string' && s.content.trim()) {
            snippets.push(s.content.trim());
          } else if (typeof s?.reviewText === 'string' && s.reviewText.trim()) {
            snippets.push(s.reviewText.trim());
          }
        }
      }
      sources.push({
        type: 'maps',
        title: chunk.maps.title || 'Google Maps Place',
        uri: chunk.maps.uri,
        snippets: snippets.length > 0 ? snippets.slice(0, 2) : undefined,
      });
    }
  }

  return sources.slice(0, 8);
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/concierge/chat', async (req, res) => {
    try {
      const body = (req.body || {}) as ChatRequestBody;
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }
      if (message.length > 2000) {
        return res.status(400).json({ error: 'Message exceeds 2000 character limit.' });
      }

      const mode: ChatMode =
        body.mode === 'fast' || body.mode === 'search' || body.mode === 'maps'
          ? body.mode
          : 'concierge';

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-24) : [];
      const validHistory = rawHistory
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0,
        )
        .map((m) => ({
          role: m.role,
          parts: [{ text: m.text.trim().slice(0, 4000) }],
        }));

      const contextNote = body.activeFlavour
        ? `\n\nThe user is currently viewing the "${body.activeFlavour}" flavour cup.`
        : '';

      const ai = getAiClient();

      const callWithRetry = async <T,>(fn: () => Promise<T>): Promise<T> => {
        try {
          return await fn();
        } catch (err: any) {
          if (err?.status === 503) {
            await new Promise((r) => setTimeout(r, 700));
            return await fn();
          }
          throw err;
        }
      };

      if (mode === 'maps') {
        const hasCoords =
          body.location &&
          typeof body.location.latitude === 'number' &&
          typeof body.location.longitude === 'number' &&
          Number.isFinite(body.location.latitude) &&
          Number.isFinite(body.location.longitude);

        const config: Record<string, unknown> = {
          systemInstruction: SYSTEM_INSTRUCTION + contextNote,
          tools: [{ googleMaps: {} }],
        };

        if (hasCoords && body.location) {
          config.toolConfig = {
            retrievalConfig: {
              latLng: {
                latitude: body.location.latitude,
                longitude: body.location.longitude,
              },
            },
          };
        }

        const response = await callWithRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [...validHistory, { role: 'user', parts: [{ text: message }] }],
            config,
          }),
        );

        const sources = extractGroundingSources(response);
        return res.json({
          text: response.text || 'Here are the places I found nearby.',
          model: 'gemini-4-hydrogen',
          sources,
        });
      }

      if (mode === 'search') {
        const response = await callWithRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [...validHistory, { role: 'user', parts: [{ text: message }] }],
            config: {
              systemInstruction: SYSTEM_INSTRUCTION + contextNote,
              tools: [{ googleSearch: {} }],
            },
          }),
        );

        const sources = extractGroundingSources(response);
        return res.json({
          text: response.text || 'Here is what I found from Google Search.',
          model: 'gemini-4-hydrogen',
          sources,
        });
      }

      const model = mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
      const chat = ai.chats.create({
        model,
        history: validHistory,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION + contextNote,
        },
      });

      const response = await callWithRetry(() => chat.sendMessage({ message }));
      return res.json({
        text: response.text || 'I could not generate a response right now.',
        model,
        sources: [],
      });
    } catch (error: any) {
      console.error('Gemini concierge error:', error);
      const status = typeof error?.status === 'number' ? error.status : 500;
      let errMsg = error instanceof Error ? error.message : 'Failed to reach Gelato Concierge.';
      try {
        const parsed = JSON.parse(errMsg);
        if (parsed?.error?.message) {
          errMsg = parsed.error.message;
        }
      } catch {
        // Keep plain string message
      }
      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: errMsg });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Gelato Lab server listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.GELATO_TEST_NO_LISTEN !== '1') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
