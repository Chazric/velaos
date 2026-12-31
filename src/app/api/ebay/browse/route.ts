import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchEbaySandboxItems } from "@/lib/ebayBrowse";

const BrowseQuerySchema = z.object({
  q: z.string().trim().min(1, "Query parameter 'q' is required").max(200),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  offset: z.coerce.number().int().min(0).max(500).optional().default(0),
  marketplaceId: z
    .string()
    .trim()
    .regex(/^EBAY_[A-Z]{2,3}$/, "Invalid eBay marketplace ID")
    .optional()
    .default("EBAY_US"),
  categoryIds: z.string().trim().max(100).optional(),
  sort: z.string().trim().max(64).optional(),
  filter: z.string().trim().max(300).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const parsed = BrowseQuerySchema.safeParse({
      q: sp.get("q") ?? "",
      limit: sp.get("limit") ?? undefined,
      offset: sp.get("offset") ?? undefined,
      marketplaceId: sp.get("marketplaceId") ?? undefined,
      categoryIds: sp.get("categoryIds") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      filter: sp.get("filter") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid browse query parameters",
          issues: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const result = await searchEbaySandboxItems({
      query: parsed.data.q,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
      marketplaceId: parsed.data.marketplaceId,
      categoryIds: parsed.data.categoryIds,
      sort: parsed.data.sort,
      filter: parsed.data.filter,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "eBay Sandbox Browse request failed";
    const status = message.startsWith("Missing required eBay") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
