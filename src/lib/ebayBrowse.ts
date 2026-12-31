/**
 * eBay Buy / Browse API Client (Sandbox only: https://api.sandbox.ebay.com).
 *
 * - Reads EBAY_CLIENT_ID, EBAY_CLIENT_SECRET, and EBAY_DEV_ID strictly from process.env at runtime.
 * - Read-only catalog discovery (OAuth 2.0 client_credentials + item search).
 * - Intentionally contains NO auto-checkout and NO seller listing logic.
 */

export const EBAY_SANDBOX_BASE_URL = "https://api.sandbox.ebay.com";
const EBAY_OAUTH_SCOPE = "https://api.ebay.com/oauth/api_scope";
const TOKEN_REFRESH_BUFFER_MS = 60_000;

export interface EbayCredentials {
  clientId: string;
  clientSecret: string;
  devId: string;
}

export interface EbayBrowseSearchParams {
  query: string;
  limit?: number;
  offset?: number;
  marketplaceId?: string;
  categoryIds?: string;
  sort?: string;
  filter?: string;
}

export interface EbayBrowseItemSummary {
  itemId: string;
  title: string;
  price?: {
    value: string;
    currency: string;
  };
  condition?: string;
  imageUrl?: string;
  itemWebUrl?: string;
  sellerUsername?: string;
  buyingOptions?: string[];
  itemLocationCountry?: string;
}

export interface EbayBrowseSearchResult {
  environment: "sandbox";
  marketplaceId: string;
  query: string;
  total: number;
  limit: number;
  offset: number;
  items: EbayBrowseItemSummary[];
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  cacheKey: string;
}

let cachedToken: CachedToken | null = null;

export function getEbayCredentialsFromEnv(): EbayCredentials {
  const clientId = process.env.EBAY_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.EBAY_CLIENT_SECRET?.trim() ?? "";
  const devId = process.env.EBAY_DEV_ID?.trim() ?? "";

  const missing: string[] = [];
  if (!clientId) missing.push("EBAY_CLIENT_ID");
  if (!clientSecret) missing.push("EBAY_CLIENT_SECRET");
  if (!devId) missing.push("EBAY_DEV_ID");

  if (missing.length > 0) {
    throw new Error(
      `Missing required eBay environment variable(s): ${missing.join(", ")}`
    );
  }

  return { clientId, clientSecret, devId };
}

export function clearEbayTokenCache(): void {
  cachedToken = null;
}

export async function fetchEbaySandboxAccessToken(
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const { clientId, clientSecret } = getEbayCredentialsFromEnv();
  const cacheKey = `${clientId.length}:${clientSecret.length}`;

  if (
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    Date.now() + TOKEN_REFRESH_BUFFER_MS < cachedToken.expiresAtMs
  ) {
    return cachedToken.accessToken;
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString(
    "base64"
  );

  const response = await fetchImpl(
    `${EBAY_SANDBOX_BASE_URL}/identity/v1/oauth2/token`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        scope: EBAY_OAUTH_SCOPE,
      }).toString(),
    }
  );

  if (!response.ok) {
    let errorDetail = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as {
        error?: string;
        error_description?: string;
      };
      if (errBody.error) {
        errorDetail = `${errBody.error}${errBody.error_description ? `: ${errBody.error_description}` : ""}`;
      }
    } catch {
      // Keep status-only message if body is not JSON
    }
    throw new Error(`eBay Sandbox OAuth token request failed (${errorDetail})`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    throw new Error("eBay Sandbox OAuth response did not include access_token");
  }

  const expiresInSec = typeof data.expires_in === "number" ? data.expires_in : 7200;
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + expiresInSec * 1000,
    cacheKey,
  };

  return data.access_token;
}

interface RawEbayItemSummary {
  itemId?: string;
  title?: string;
  price?: { value?: string; currency?: string };
  condition?: string;
  image?: { imageUrl?: string };
  itemWebUrl?: string;
  seller?: { username?: string };
  buyingOptions?: string[];
  itemLocation?: { country?: string };
}

interface RawEbaySearchResponse {
  total?: number;
  limit?: number;
  offset?: number;
  itemSummaries?: RawEbayItemSummary[];
}

export async function searchEbaySandboxItems(
  params: EbayBrowseSearchParams,
  fetchImpl: typeof fetch = fetch
): Promise<EbayBrowseSearchResult> {
  const query = params.query.trim();
  if (!query) {
    throw new Error("Search query (q) is required");
  }

  const limit = Math.min(Math.max(Math.trunc(params.limit ?? 10), 1), 50);
  const offset = Math.max(Math.trunc(params.offset ?? 0), 0);
  const marketplaceId = (params.marketplaceId?.trim() || "EBAY_US").toUpperCase();

  const accessToken = await fetchEbaySandboxAccessToken(fetchImpl);

  const searchUrl = new URL(
    `${EBAY_SANDBOX_BASE_URL}/buy/browse/v1/item_summary/search`
  );
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("limit", String(limit));
  if (offset > 0) searchUrl.searchParams.set("offset", String(offset));
  if (params.categoryIds) searchUrl.searchParams.set("category_ids", params.categoryIds);
  if (params.sort) searchUrl.searchParams.set("sort", params.sort);
  if (params.filter) searchUrl.searchParams.set("filter", params.filter);

  const response = await fetchImpl(searchUrl.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-EBAY-C-MARKETPLACE-ID": marketplaceId,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`eBay Sandbox Browse search failed (HTTP ${response.status})`);
  }

  const raw = (await response.json()) as RawEbaySearchResponse;
  const items: EbayBrowseItemSummary[] = (raw.itemSummaries ?? [])
    .filter((item): item is RawEbayItemSummary & { itemId: string; title: string } =>
      Boolean(item.itemId && item.title)
    )
    .map((item) => ({
      itemId: item.itemId,
      title: item.title,
      price:
        item.price?.value && item.price?.currency
          ? { value: item.price.value, currency: item.price.currency }
          : undefined,
      condition: item.condition,
      imageUrl: item.image?.imageUrl,
      itemWebUrl: item.itemWebUrl,
      sellerUsername: item.seller?.username,
      buyingOptions: item.buyingOptions,
      itemLocationCountry: item.itemLocation?.country,
    }));

  return {
    environment: "sandbox",
    marketplaceId,
    query,
    total: raw.total ?? items.length,
    limit: raw.limit ?? limit,
    offset: raw.offset ?? offset,
    items,
  };
}
