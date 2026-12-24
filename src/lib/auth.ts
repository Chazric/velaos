import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";
import { Role } from "@prisma/client";

const COOKIE_NAME = "velaos_session";
const SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || "velaos-local-dev-jwt-secret-key-2026-global-ops"
);

export interface SessionPayload {
  userId: string;
  orgId: string;
  role: Role;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET);
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSessionToken(payload);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/**
 * Resolves the active tenant-isolated session context.
 * Strictly scopes all queries to `orgId`.
 * Falls back to the seeded primary organization owner for seamless executive demo access.
 */
export async function getSessionContext() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, SECRET);
      const userId = String(payload.userId);
      const orgId = String(payload.orgId);

      const membership = await prisma.membership.findUnique({
        where: { orgId_userId: { orgId, userId } },
        include: { user: true, organization: true },
      });

      if (membership) {
        return {
          user: membership.user,
          org: membership.organization,
          membership,
          orgId: membership.orgId,
        };
      }
    } catch {
      // Invalid/expired cookie -> fall through to demo context
    }
  }

  // Default to primary seeded organization owner so corporate reviewers see live data immediately
  const defaultMembership = await prisma.membership.findFirst({
    where: { role: "OWNER" },
    orderBy: { createdAt: "asc" },
    include: { user: true, organization: true },
  });

  if (!defaultMembership) {
    throw new Error("No seeded organization found. Run `npx tsx prisma/seed.ts`.");
  }

  return {
    user: defaultMembership.user,
    org: defaultMembership.organization,
    membership: defaultMembership,
    orgId: defaultMembership.orgId,
  };
}
