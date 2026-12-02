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
const legacyCategories = {
  Tops: 'Tops', Bottoms: 'Bottoms', Dresses: 'One-Pieces', Outerwear: 'Outerwear',
  Shoes: 'Footwear & Accessories', Accessories: 'Footwear & Accessories', Formalwear: 'One-Pieces',
};

function cleanText(value, max) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
    : '';
}

function normalizeFormality(value) {
  const cleaned = cleanText(value, 50);
  const key = cleaned.toLowerCase().replace(/[\s_-]+/g, '');
  const aliases = {
    casual: 'Casual',
    businesscasual: 'Business-casual',
    smartcasual: 'Business-casual',
    professional: 'Professional',
    smart: 'Professional',
    blacktie: 'Black-tie',
    whitetie: 'White-tie',
  };
  return Object.hasOwn(aliases, key) ? aliases[key] : (!cleaned || key === 'other' ? '' : cleaned);
}

function validImage(value, ownership) {
  if (typeof value !== 'string') return false;
  if (value.length <= 3_400_000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return true;
  if (ownership !== 'wishlist' || value.length > 2_048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function safeProductLink(value) {
  if (typeof value !== 'string' || value.length > 2_048) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : '';
  } catch {
    return '';
  }
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function sanitizeItems(value) {
  if (!Array.isArray(value) || value.length > 500) throw new Error('Invalid wardrobe items.');
  return value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Invalid clothing item.');
    const name = cleanText(item.name, 70);
    const category = categories.includes(item.category)
      ? item.category
      : Object.hasOwn(legacyCategories, item.category) ? legacyCategories[item.category] : '';
    const itemType = cleanText(item.itemType, 50);
    const color = cleanText(item.color, 50);
    const formality = normalizeFormality(item.formality);
    const ownership = item.ownership === undefined ? 'owned' : item.ownership;
    const audience = ['mens', 'womens', 'childrens'].includes(item.audience) ? item.audience : 'mens';
    const productLink = ownership === 'wishlist' ? safeProductLink(item.productLink) : '';
    const image = item.image || '';
    if (!['owned', 'wishlist'].includes(ownership)) throw new Error('Invalid clothing ownership.');
    if (!name || !/^[\w-]{1,80}$/.test(item.id || '') || !category) throw new Error('Invalid clothing item details.');
    if (itemType && !itemTypes[category].includes(itemType)) throw new Error('Invalid clothing item type.');
    if (typeof item.color !== 'string' || item.color.length > 50) throw new Error('Invalid clothing color.');
    if (typeof item.formality !== 'string' || item.formality.length > 50) throw new Error('Invalid clothing formality.');
    if (ownership === 'wishlist' && (!itemType || !color || !formality || !productLink)) throw new Error('Invalid wishlist item details.');
    if (image && !validImage(image, ownership)) throw new Error('Invalid clothing image.');
    return {
      id: item.id,
      name,
      category,
      itemType,
      color,
      formality,
      ownership,
      audience,
      productLink,
      image,
      season: cleanText(item.season, 30),
      occasion: cleanText(item.occasion, 50),
      notes: cleanText(item.notes, 500),
      palette: cleanText(item.palette, 20),
      shape: cleanText(item.shape, 20),
    };
  });
}

function sanitizeOutfits(value, itemIds) {
  if (!Array.isArray(value) || value.length > 500) throw new Error('Invalid outfits.');
  return value.map((outfit) => {
    if (!outfit || typeof outfit !== 'object' || Array.isArray(outfit)) throw new Error('Invalid outfit.');
    const name = cleanText(outfit.name, 70);
    if (!name || !/^[\w-]{1,80}$/.test(outfit.id || '') || !Array.isArray(outfit.items) || outfit.items.length > 50) {
      throw new Error('Invalid outfit details.');
    }
    const date = validDate(outfit.date) ? outfit.date : '';
    return {
      id: outfit.id,
      name,
      items: [...new Set(outfit.items.filter((id) => typeof id === 'string' && itemIds.has(id)))],
      occasion: cleanText(outfit.occasion, 50),
      date,
      notes: cleanText(outfit.notes, 500),
      created: Number.isFinite(outfit.created) ? Math.min(outfit.created, Date.now()) : Date.now(),
    };
  });
}

async function getUserId(request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user?.id || null;
}

export async function GET(request) {
  try {
    const userId = await getUserId(request);
    if (!userId) return Response.json({ error: 'Sign-in required.' }, { status: 401 });
    const document = await mongoDb.collection('wardrobeData').findOne({ _id: userId });
    return Response.json({
      exists: Boolean(document),
      audience: ['mens', 'womens', 'childrens'].includes(document?.audience) ? document.audience : 'mens',
      items: document?.items || [],
      outfits: document?.outfits || [],
    });
  } catch {
    return Response.json({ error: 'Could not load wardrobe data.' }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: 'Request origin is not allowed.' }, { status: 403 });
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'JSON is required.' }, { status: 415 });
  }

  try {
    const userId = await getUserId(request);
    if (!userId) return Response.json({ error: 'Sign-in required.' }, { status: 401 });
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > 4_300_000) {
      return Response.json({ error: 'Wardrobe data is too large to save.' }, { status: 413 });
    }
    const payload = JSON.parse(body);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return Response.json({ error: 'Invalid wardrobe data.' }, { status: 400 });
    }
    const audience = ['mens', 'womens', 'childrens'].includes(payload.audience) ? payload.audience : 'mens';
    const items = sanitizeItems(payload.items);
    const itemIds = new Set(items.map((item) => item.id));
    const outfits = sanitizeOutfits(payload.outfits, itemIds);
    await mongoDb.collection('wardrobeData').replaceOne(
      { _id: userId },
      { _id: userId, items, outfits, audience, updatedAt: new Date() },
      { upsert: true },
    );
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    if (error instanceof Error && error.message.startsWith('Invalid ')) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ error: 'Could not save wardrobe data.' }, { status: 500 });
  }
}
