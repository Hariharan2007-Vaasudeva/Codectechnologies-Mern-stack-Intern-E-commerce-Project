import { GoogleGenAI } from '@google/genai';

let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export async function generateProductRecommendations(input) {
  const ai = getAiClient();
  const inStockCatalog = input.catalog.filter((p) => p.stock > 0);
  if (inStockCatalog.length === 0) {
    return {
      summary: 'No products are currently in stock to recommend.',
      recommendations: [],
    };
  }

  const catalogDigest = inStockCatalog.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    material: p.material,
    summary: p.summary,
    tags: p.tags,
  }));

  const cartNames = (input.cartProductIds || [])
    .map((id) => input.catalog.find((p) => p.id === id)?.name)
    .filter(Boolean);
  const viewedNames = (input.viewedProductIds || [])
    .map((id) => input.catalog.find((p) => p.id === id)?.name)
    .filter(Boolean);
  const focusProduct = input.focusProductId
    ? input.catalog.find((p) => p.id === input.focusProductId)
    : undefined;

  const userContext = [
    input.prompt?.trim()
      ? `Shopper request: "${input.prompt.trim()}"`
      : 'Shopper request: Recommend complementary products for their setup.',
    focusProduct
      ? `Currently viewing: ${focusProduct.name} (${focusProduct.category}, ₹${focusProduct.price}, ${focusProduct.material}). Exclude this exact item from results.`
      : '',
    cartNames.length
      ? `Items already in cart: ${cartNames.join(', ')}. Avoid duplicating items already in the cart unless requested.`
      : '',
    viewedNames.length ? `Recently viewed: ${viewedNames.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are the smart shopping assistant for Morrow, a modern electronics, desk hardware, lighting, and home essentials marketplace. Recommend strictly 3 complementary in-stock products from the provided catalog JSON using ONLY exact product IDs from the catalog. Keep each reason crisp (1 short sentence, under 22 words), practical, and specific to value, budget, or pairing. Keep matchLabel concise (2 to 3 words, e.g., "Top Pairing", "Best Value", "Desk Essential"). Keep summary to 1 concise sentence.',
    input: `${userContext}\n\nAvailable in-stock catalog:\n${JSON.stringify(catalogDigest)}`,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          picks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                matchLabel: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['productId', 'matchLabel', 'reason'],
            },
          },
        },
        required: ['summary', 'picks'],
      },
    },
  });

  const rawText = interaction.output_text?.trim() ?? '';
  if (!rawText) {
    throw new Error('Empty recommendation response received.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Unable to parse structured recommendations.');
  }

  const seen = new Set();
  const recommendations = [];
  for (const pick of parsed.picks ?? []) {
    const id = typeof pick.productId === 'string' ? pick.productId.trim() : '';
    if (!id || seen.has(id)) continue;
    const product = inStockCatalog.find((p) => p.id === id);
    if (!product) continue;
    seen.add(id);
    recommendations.push({
      product,
      matchLabel: String(pick.matchLabel ?? 'Recommended').slice(0, 32),
      reason: String(pick.reason ?? product.summary).slice(0, 180),
    });
    if (recommendations.length >= 3) break;
  }

  return {
    summary: String(parsed.summary ?? 'Recommended based on your shopping activity.').slice(0, 220),
    recommendations,
  };
}
