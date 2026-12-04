import { auth } from '../../../lib/auth';
import { mongoDb } from '../../../lib/mongodb';
import { isSameOriginRequest } from '../../../lib/request-security';

export const runtime = 'nodejs';

const formalities = ['Casual', 'Business-casual', 'Professional', 'Black-tie', 'White-tie'];
const occasions = ['Everyday', 'Work', 'Interview', 'Date night', 'Wedding', 'Formal event', 'Travel', 'Outdoor activity'];
const allowedRetailers = ['Old Navy', 'JCPenney', 'Target', 'Walmart', 'Macy\'s', 'Kohl\'s', 'Gap', 'H&M', 'Uniqlo', 'Zara', 'Levi\'s', 'American Eagle'];
const excludedMarketplaces = ['eBay', 'Temu', 'Shein', 'AliExpress', 'Wish', 'DHgate', 'Poshmark', 'Mercari', 'Depop'];
const typeChoices = {
  casual: { top: 'T-shirts', bottom: 'Jeans', shoes: 'Shoes' },
  'business-casual': { top: 'Button-down dress shirts', bottom: 'Chinos', shoes: 'Shoes' },
  professional: { top: 'Button-down dress shirts', bottom: 'Trousers/slacks', shoes: 'Shoes' },
  'black-tie': { top: 'Button-down dress shirts', bottom: 'Trousers/slacks', shoes: 'Shoes', outerwear: 'Blazers' },
  'white-tie': { top: 'Button-down dress shirts', bottom: 'Trousers/slacks', shoes: 'Shoes', outerwear: 'Blazers' },
};
const audienceTerms = { mens: "men's mens man", womens: "women's womens woman", childrens: 'kids children boys girls' };
const invalidAudienceTerms = {
  mens: /\b(women'?s|womens|woman|women|girls?|kids?|children)\b/i,
  womens: /\b(men'?s|mens|man|men|boys?|kids?|children)\b/i,
  childrens: /\b(men'?s|mens|women'?s|womens|adult)\b/i,
};
const colorWords = ['black', 'white', 'gray', 'grey', 'navy', 'blue', 'brown', 'beige', 'tan', 'green', 'olive', 'red', 'pink', 'purple', 'yellow'];
const neutralColors = new Set(['black', 'white', 'gray', 'grey', 'navy', 'brown', 'beige', 'tan']);

function cleanText(value, max) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max) : '';
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function normalizeProductName(value) {
  return cleanText(value, 180).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function isAlreadyInWardrobe(product, wardrobeItems) {
  const productLink = safeHttpsUrl(product.product_link || product.link);
  const productName = normalizeProductName(product.title);
  return wardrobeItems.some((item) => {
    const savedLink = safeHttpsUrl(item.productLink);
    if (productLink && savedLink && productLink === savedLink) return true;

    const savedName = normalizeProductName(item.name);
    if (!savedName) return false;
    if (productName === savedName) return true;
    return savedName.split(' ').length >= 2 && productName.includes(savedName);
  });
}

function productPrice(product) {
  if (Number.isFinite(product.extracted_price)) return product.extracted_price;
  const match = typeof product.price === 'string' ? product.price.replace(/,/g, '').match(/[0-9]+(?:\.[0-9]{1,2})?/) : null;
  return match ? Number(match[0]) : null;
}

function normalizeMerchant(value) {
  return cleanText(value, 100).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isAllowedRetailer(source) {
  const merchant = normalizeMerchant(source);
  if (excludedMarketplaces.some((marketplace) => merchant.includes(normalizeMerchant(marketplace)))) return false;
  return allowedRetailers.some((retailer) => {
    const allowed = normalizeMerchant(retailer);
    return merchant === allowed || merchant.startsWith(allowed);
  });
}

function getProduct(product, role, itemType, category, audience, budget) {
  const price = productPrice(product);
  const link = safeHttpsUrl(product.product_link || product.link);
  const title = cleanText(product.title, 180);
  const source = cleanText(product.source, 80);
  if (!title || !link || !isAllowedRetailer(source) || !Number.isFinite(price) || price < 0 || price > budget || invalidAudienceTerms[audience].test(title)) return null;
  return {
    role,
    title,
    itemType,
    category,
    price,
    source,
    link,
    image: safeHttpsUrl(product.thumbnail),
    color: colorWords.find((color) => new RegExp(`\\b${color}\\b`, 'i').test(title)) || 'Unspecified',
    rating: Number.isFinite(product.rating) ? product.rating : null,
  };
}

function colorScore(products) {
  const colors = products.map((product) => product.color).filter((color) => color !== 'Unspecified');
  let score = 0;
  for (let left = 0; left < colors.length; left += 1) {
    for (let right = left + 1; right < colors.length; right += 1) {
      const a = colors[left];
      const b = colors[right];
      score += a === b ? 2 : neutralColors.has(a) || neutralColors.has(b) ? 1 : 0;
    }
  }
  return score;
}

function needsOuterwear(formality, occasion) {
  return (formality === 'Professional' && occasion === 'Interview') || formality === 'Black-tie' || formality === 'White-tie';
}

export async function POST(request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: 'Request origin is not allowed.' }, { status: 403 });
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return Response.json({ error: 'JSON is required.' }, { status: 415 });

  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) return Response.json({ error: 'Sign-in required.' }, { status: 401 });
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > 10_000) return Response.json({ error: 'Search request is too large.' }, { status: 413 });
    const input = JSON.parse(body);
    const formality = cleanText(input?.formality, 40);
    const occasion = cleanText(input?.occasion, 40);
    const budget = Number(input?.budget);
    if (!formalities.includes(formality) || !occasions.includes(occasion) || !Number.isInteger(budget) || budget < 1 || budget > 10_000) {
      return Response.json({ error: 'Choose a formality, occasion, and budget from $1 to $10,000.' }, { status: 400 });
    }

    const wardrobe = await mongoDb.collection('wardrobeData').findOne({ _id: session.user.id }, { projection: { audience: 1, items: 1 } });
    const audience = ['mens', 'womens', 'childrens'].includes(wardrobe?.audience) ? wardrobe.audience : 'mens';
    const wardrobeItems = Array.isArray(wardrobe?.items)
      ? wardrobe.items.filter((item) => item && typeof item === 'object' && (!item.audience || item.audience === audience))
      : [];
    const key = formality.toLowerCase();
    const requested = { ...typeChoices[key] };
    if (audience === 'childrens' && ['Chinos', 'Trousers/slacks'].includes(requested.bottom)) requested.bottom = 'Jeans';
    const includeOuterwear = needsOuterwear(formality, occasion);
    if (!includeOuterwear) delete requested.outerwear;
    const categoryFor = { top: 'Tops', bottom: 'Bottoms', shoes: 'Footwear & Accessories', outerwear: 'Outerwear' };
    const roles = Object.entries(requested).map(([role, itemType]) => ({ role, itemType, category: categoryFor[role] }));
    const apiKey = process.env.SERPAPI_API_KEY;
    if (!apiKey) return Response.json({ code: 'SEARCH_NOT_CONFIGURED', error: 'Online product search is not configured. Add SERPAPI_API_KEY to the server environment.' }, { status: 503 });

    let excludedSavedProducts = false;
    const searches = await Promise.all(roles.map(async ({ role, itemType, category }) => {
      const endpoint = new URL('https://serpapi.com/search.json');
      endpoint.searchParams.set('engine', 'google_shopping');
      endpoint.searchParams.set('q', `${audienceTerms[audience]} ${itemType} ${formality} ${occasion} outfit clothing`);
      endpoint.searchParams.set('api_key', apiKey);
      endpoint.searchParams.set('gl', 'us');
      endpoint.searchParams.set('hl', 'en');
      endpoint.searchParams.set('safe', 'active');
      endpoint.searchParams.set('max_price', String(budget));
      endpoint.searchParams.set('sort_by', '1');
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(20_000), cache: 'no-store' });
      if (!response.ok) throw new Error('The shopping search service is temporarily unavailable. Please try again later.');
      const data = await response.json();
      if (data.error) throw new Error('The shopping search service could not complete this search.');
      return (Array.isArray(data.shopping_results) ? data.shopping_results : [])
        .map((product) => getProduct(product, role, itemType, category, audience, budget))
        .filter((product) => {
          if (!product) return false;
          if (isAlreadyInWardrobe(product, wardrobeItems)) {
            excludedSavedProducts = true;
            return false;
          }
          return true;
        })
        .slice(0, 12);
    }));

    const combos = [];
    const chosen = [];
    function combine(index, total) {
      if (combos.length >= 3000) return;
      if (index === searches.length) {
        combos.push({ items: [...chosen], total, colorScore: colorScore(chosen), rating: chosen.reduce((sum, item) => sum + (item.rating || 0), 0) });
        return;
      }
      for (const product of searches[index]) {
        if (total + product.price > budget) continue;
        chosen.push(product);
        combine(index + 1, total + product.price);
        chosen.pop();
      }
    }
    combine(0, 0);
    combos.sort((a, b) => b.colorScore - a.colorScore || b.rating - a.rating || a.total - b.total);
    const itemUsage = new Map();
    const selected = [];
    for (const outfit of combos) {
      const productLinks = [...new Set(outfit.items.map((item) => item.link))];
      if (productLinks.some((link) => (itemUsage.get(link) || 0) >= 1)) continue;
      selected.push(outfit);
      for (const link of productLinks) itemUsage.set(link, (itemUsage.get(link) || 0) + 1);
      if (selected.length === 6) break;
    }
    const outfits = selected.map((outfit) => ({ ...outfit, name: `${formality} ${occasion.toLowerCase()} outfit` }));
    return Response.json({ formality, occasion, budget, includesOuterwear: includeOuterwear, searchCount: roles.length, excludedSavedProducts, outfits });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    return Response.json({ error: 'Could not build outfit options right now. Please try again later.' }, { status: 502 });
  }
}
