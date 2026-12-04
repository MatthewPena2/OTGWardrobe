import { auth } from '../../../lib/auth';
import { mongoDb } from '../../../lib/mongodb';
import { isSameOriginRequest } from '../../../lib/request-security';

export const runtime = 'nodejs';

const categories = ['Tops', 'Layering Garments', 'Bottoms', 'One-Pieces', 'Outerwear', 'Intimates & Hosiery', 'Footwear & Accessories'];
const itemTypes = {
  'Tops': ['T-shirts', 'Polo shirts', 'Button-down dress shirts', 'Blouses', 'Tank tops', 'Camisoles'],
  'Layering Garments': ['Hoodies', 'Sweatshirts', 'Sweaters', 'Cardigans', 'Vests'],
  'Bottoms': ['Jeans', 'Chinos', 'Trousers/slacks', 'Cargo pants', 'Joggers', 'Leggings', 'Shorts', 'Skirts'],
  'One-Pieces': ['Dresses', 'Jumpsuits', 'Rompers', 'Suits', 'Coveralls', 'Overalls'],
  'Outerwear': ['Jackets', 'Coats', 'Blazers', 'Anoraks', 'Trench coats', 'Ponchos'],
  'Intimates & Hosiery': ['Underwear', 'Bras', 'Undershirts', 'Socks', 'Tights'],
  'Footwear & Accessories': ['Shoes', 'Boots', 'Hats', 'Belts', 'Scarves', 'Gloves', 'Bags'],
};
const compatibleCategories = {
  'Tops': ['Bottoms', 'Layering Garments', 'Outerwear', 'Footwear & Accessories'],
  'Layering Garments': ['Tops', 'Bottoms', 'Outerwear', 'Footwear & Accessories'],
  'Bottoms': ['Tops', 'Layering Garments', 'Outerwear', 'Footwear & Accessories'],
  'One-Pieces': ['Outerwear', 'Footwear & Accessories'],
  'Outerwear': ['Tops', 'Layering Garments', 'Bottoms', 'One-Pieces', 'Footwear & Accessories'],
  'Intimates & Hosiery': ['Tops', 'Bottoms', 'Layering Garments', 'Footwear & Accessories'],
  'Footwear & Accessories': ['Tops', 'Layering Garments', 'Bottoms', 'One-Pieces', 'Outerwear'],
};
const formalityByType = {
  'Polo shirts': 'Business-casual',
  'Button-down dress shirts': 'Business-casual',
  Sweaters: 'Business-casual',
  Cardigans: 'Business-casual',
  Vests: 'Business-casual',
  Chinos: 'Business-casual',
  'Trousers/slacks': 'Business-casual',
  Blazers: 'Business-casual',
  Suits: 'Professional',
};
function inferFormality(itemType) {
  return formalityByType[itemType] || 'Casual';
}
const excludedTypes = { mens: { Tops: ['Blouses', 'Camisoles'], Bottoms: ['Leggings', 'Skirts'], 'One-Pieces': ['Dresses', 'Jumpsuits', 'Rompers'], 'Intimates & Hosiery': ['Bras', 'Tights'] }, womens: {}, childrens: { Tops: ['Camisoles'], Bottoms: ['Chinos', 'Trousers/slacks', 'Cargo pants'], 'One-Pieces': ['Suits', 'Coveralls'], 'Intimates & Hosiery': ['Bras'] } };
const audienceTerms = { mens: "men's mens man", womens: "women's womens woman", childrens: 'kids children boys girls' };
const retailStores = ['Old Navy', 'JCPenney', 'Target', 'Walmart', 'Amazon', 'Macy\'s', 'Nordstrom', 'Kohl\'s', 'Gap', 'H&M', 'Zara', 'Uniqlo'];
const typeAliases = {
  'T-shirts': ['t shirt', 't shirts', 'tshirt', 'tshirts', 'tee'],
  'Polo shirts': ['polo'],
  'Button-down dress shirts': ['button down', 'button up', 'dress shirt'],
  Blouses: ['blouse'],
  'Tank tops': ['tank top', 'tank'],
  Camisoles: ['camisole', 'cami'],
  Hoodies: ['hoodie'],
  Sweatshirts: ['sweatshirt'],
  Sweaters: ['sweater'],
  Cardigans: ['cardigan'],
  Vests: ['vest'],
  Jeans: ['jeans', 'jean', 'denim'],
  Chinos: ['chinos', 'khakis'],
  'Trousers/slacks': ['trousers', 'slacks', 'dress pants', 'pants'],
  'Cargo pants': ['cargo pants', 'cargo'],
  Joggers: ['joggers'],
  Leggings: ['leggings'],
  Shorts: ['shorts'],
  Skirts: ['skirts'],
  Dresses: ['dress'],
  Jumpsuits: ['jumpsuit'],
  Rompers: ['romper'],
  Suits: ['suit'],
  Coveralls: ['coveralls'],
  Overalls: ['overalls'],
  Jackets: ['jacket'],
  Coats: ['coat'],
  Blazers: ['blazer'],
  Anoraks: ['anorak'],
  'Trench coats': ['trench coat'],
  Ponchos: ['poncho'],
  Underwear: ['underwear'],
  Bras: ['bra'],
  Undershirts: ['undershirt'],
  Socks: ['socks'],
  Tights: ['tights'],
  Shoes: ['shoes', 'sneakers', 'flats', 'loafers'],
  Boots: ['boots'],
  Hats: ['hats', 'caps'],
  Belts: ['belts'],
  Scarves: ['scarves'],
  Gloves: ['gloves'],
  Bags: ['bags', 'handbag', 'backpack'],
};

function cleanText(value, max) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max)
    : '';
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function normalizeMerchant(value) {
  return cleanText(value, 100).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function readPrice(product) {
  if (Number.isFinite(product.extracted_price)) return product.extracted_price;
  const match = typeof product.price === 'string' ? product.price.replace(/,/g, '').match(/[0-9]+(?:\.[0-9]{1,2})?/) : null;
  return match ? Number(match[0]) : null;
}

function safeProduct(product, budget) {
  const price = readPrice(product);
  const link = safeHttpsUrl(product.product_link || product.link);
  if (!link || (price !== null && (!Number.isFinite(price) || price < 0)) || (budget !== null && (price === null || price > budget))) return null;
  return {
    title: cleanText(product.title, 180),
    price,
    source: cleanText(product.source, 80),
    link,
    image: safeHttpsUrl(product.thumbnail),
    rating: Number.isFinite(product.rating) ? product.rating : null,
    reviews: Number.isFinite(product.reviews) ? product.reviews : null,
  };
}

function productMatchesAudience(title, audience) {
  const value = title.toLowerCase();
  const patterns = {
    mens: /\b(women'?s|womens|woman|women|girls?|kids?|children)\b/i,
    womens: /\b(men'?s|mens|man|men|boys?|kids?|children)\b/i,
    childrens: /\b(men'?s|mens|women'?s|womens|adult)\b/i,
  };
  return !patterns[audience]?.test(value);
}

function normalizedWords(value) {
  return cleanText(value, 180).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map((word) => word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 4 && word.endsWith('es') ? word.slice(0, -2) : word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word).join(' ');
}

function classifyProduct(title, targetCategories, audience) {
  const normalizedTitle = ` ${normalizedWords(title)} `;
  const matches = [];
  for (const category of targetCategories) {
    for (const itemType of itemTypes[category]) {
      if ((excludedTypes[audience]?.[category] || []).includes(itemType)) continue;
      const aliases = typeAliases[itemType] || [itemType.toLowerCase()];
      for (const alias of aliases) {
        const normalizedAlias = normalizedWords(alias);
        if (normalizedAlias && normalizedTitle.includes(` ${normalizedAlias} `)) {
          matches.push({ category, itemType, specificity: normalizedAlias.length });
        }
      }
    }
  }
  matches.sort((a, b) => b.specificity - a.specificity);
  return matches[0] ? { category: matches[0].category, itemType: matches[0].itemType } : { category: '', itemType: '' };
}

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: 'Request origin is not allowed.' }, { status: 403 });
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'JSON is required.' }, { status: 415 });
  }

  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) return Response.json({ error: 'Sign-in required.' }, { status: 401 });

    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > 10_000) {
      return Response.json({ error: 'Search request is too large.' }, { status: 413 });
    }
    const input = JSON.parse(body);
    const itemId = typeof input?.itemId === 'string' && /^[\w-]{1,80}$/.test(input.itemId) ? input.itemId : '';
    if (input?.itemId !== undefined && !itemId) return Response.json({ error: 'That wardrobe item could not be found.' }, { status: 400 });
    const itemType = cleanText(input?.itemType, 50);
    const color = cleanText(input?.color, 40);
    const store = cleanText(input?.store, 40);
    const formality = inferFormality(itemType);
    const hasBudget = input?.budget !== undefined && input.budget !== null && input.budget !== '';
    const budget = hasBudget ? Number(input.budget) : null;
    if (!itemType || (color && color.length > 40) || (store && !retailStores.includes(store)) || (hasBudget && (!Number.isInteger(budget) || budget < 1 || budget > 10_000))) {
      return Response.json({ error: 'Choose a clothing item. Color and budget are optional; a set budget must be from $1 to $10,000.' }, { status: 400 });
    }

    const wardrobe = await mongoDb.collection('wardrobeData').findOne(
      { _id: session.user.id },
      { projection: { items: 1, audience: 1 } },
    );
    const item = itemId ? wardrobe?.items?.find((entry) => entry.id === itemId) : null;
    if (itemId && (!item || !categories.includes(item.category))) {
      return Response.json({ error: 'That wardrobe item could not be found.' }, { status: 404 });
    }

    const audience = ['mens', 'womens', 'childrens'].includes(wardrobe?.audience) ? wardrobe.audience : 'mens';
    if (item?.audience && item.audience !== audience) {
      return Response.json({ error: 'That item is outside the selected wardrobe audience.' }, { status: 400 });
    }
    const targetCategories = (item ? compatibleCategories[item.category] : categories).filter((category) => itemTypes[category].some((type) => !(excludedTypes[audience][category] || []).includes(type)));
    const typeIsAllowed = targetCategories.some((category) => itemTypes[category].includes(itemType) && !(excludedTypes[audience][category] || []).includes(itemType));
    if (!typeIsAllowed) return Response.json({ error: 'Choose a clothing type compatible with this item and audience.' }, { status: 400 });
    const query = `${store ? `${store} ` : ''}${audienceTerms[audience]} ${itemType} ${color} ${formality} clothing${item ? ` to coordinate with ${cleanText(item.color, 50)} ${cleanText(item.itemType || item.category, 70)}` : ''}`;
    const apiKey = process.env.SERPAPI_API_KEY;
    if (!apiKey) {
      return Response.json({
        code: 'SEARCH_NOT_CONFIGURED',
        error: 'Online product search is not configured. Add SERPAPI_API_KEY to the server environment.',
      }, { status: 503 });
    }

    const endpoint = new URL('https://serpapi.com/search.json');
    endpoint.searchParams.set('engine', 'google_shopping');
    endpoint.searchParams.set('q', query);
    endpoint.searchParams.set('api_key', apiKey);
    endpoint.searchParams.set('gl', 'us');
    endpoint.searchParams.set('hl', 'en');
    endpoint.searchParams.set('safe', 'active');
    if (budget !== null) endpoint.searchParams.set('max_price', String(budget));
    endpoint.searchParams.set('sort_by', '1');

    const response = await fetch(endpoint, { signal: AbortSignal.timeout(20_000), cache: 'no-store' });
    if (!response.ok) {
      return Response.json({ error: 'The product search service is temporarily unavailable. Please try again later.' }, { status: 502 });
    }
    const data = await response.json();
    if (data.error) {
      return Response.json({ error: 'The product search service could not complete this search.' }, { status: 502 });
    }
    const products = Array.isArray(data.shopping_results)
      ? data.shopping_results.map((product) => {
        const safe = safeProduct(product, budget);
        if (!safe || !productMatchesAudience(safe.title, audience)) return null;
        const classified = { ...safe, ...classifyProduct(safe.title, targetCategories, audience) };
        return classified.itemType === itemType ? classified : null;
      }).filter((product) => product?.title && (!store || normalizeMerchant(product.source).includes(normalizeMerchant(store)))).slice(0, 16)
      : [];

    return Response.json({ query, targetCategories, itemType, store, color, formality, budget, products });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    return Response.json({ error: 'Could not search for products right now.' }, { status: 500 });
  }
}
