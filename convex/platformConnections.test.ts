/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { combinedGoogleConnection } from "../src/lib/googleSources";

const modules = import.meta.glob("./**/*.ts");
const secret = "test-service-secret";

beforeEach(() => vi.stubEnv("CONVEX_SERVICE_SECRET", secret));

async function setup(managed = false) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email: "member@example.com" });
    const workspaceId = await ctx.db.insert("workspaces", {
      name: "Agency", slug: "agency", workspaceType: "agency", plan: "agency",
      createdAt: "2026-12-17", ...(managed ? { managedByAgencyUserId: userId } : {}),
    });
    await ctx.db.insert("members", { userId, workspaceId, role: "owner", createdAt: "2026-12-17" });
    return { userId, workspaceId };
  });
  const user = t.withIdentity({ subject: ids.userId });
  const connect = (accountId: string, provider = "google") => t.mutation(api.platformConnections.upsert, {
    _serviceSecret: secret, workspaceId: ids.workspaceId, provider,
    accountId, accountEmail: `${accountId}@choquer.agency`, encryptedTokens: `tokens-${accountId}`,
    tokensIv: "iv", scopes: "test", tokenExpiresAt: Date.now() + 3600000,
  });
  const resolve = (resource?: { id: string; kind: string }, accountId?: string) => t.query(
    api.platformConnections.getByProviderForService,
    { _serviceSecret: secret, workspaceId: ids.workspaceId, provider: "google", resource, accountId }
  );
  return { t, user, ...ids, connect, resolve };
}

test("adding another Google account preserves the first; reconnect updates only that identity", async () => {
  const { t, connect, resolve } = await setup();
  const bryce = await connect("bryce");
  const hello = await connect("hello");
  expect(hello).not.toBe(bryce);
  expect(await connect("hello")).toBe(hello);
  expect((await resolve(undefined, "bryce"))?.encryptedTokens).toBe("tokens-bryce");
  await t.mutation(api.platformConnections.updateTokens, {
    _serviceSecret: secret, connectionId: hello, encryptedTokens: "refreshed", tokensIv: "new-iv",
  });
  expect((await resolve(undefined, "hello"))?.encryptedTokens).toBe("refreshed");
  expect((await resolve(undefined, "bryce"))?.encryptedTokens).toBe("tokens-bryce");
});

test("resource routing matches kind and normalized IDs; unknown resources never pick an arbitrary account", async () => {
  const { t, connect, resolve } = await setup();
  const bryce = await connect("bryce");
  const hello = await connect("hello");
  await t.mutation(api.platformConnections.updateAvailableAccounts, {
    _serviceSecret: secret, connectionId: bryce, availableAccounts: [{ id: "123", name: "GA4", kind: "ga4_property" }],
  });
  await t.mutation(api.platformConnections.updateAvailableAccounts, {
    _serviceSecret: secret, connectionId: hello, availableAccounts: [
      { id: "sc-domain:client.com", name: "Site", kind: "gsc_site" },
      { id: "456789", name: "Ads", kind: "ads_customer" },
    ],
  });
  expect((await resolve({ id: "properties/123", kind: "ga4_property" }))?._id).toBe(bryce);
  expect((await resolve({ id: "sc-domain:client.com", kind: "gsc_site" }))?._id).toBe(hello);
  expect((await resolve({ id: "456-789", kind: "ads_customer" }))?._id).toBe(hello);
  expect(await resolve({ id: "123", kind: "gsc_site" })).toBeNull();
  expect(await resolve(undefined, "unknown")).toBeNull();
});

test("single-account workspaces retain manually assigned property support", async () => {
  const { connect, resolve } = await setup();
  const id = await connect("bryce");
  expect((await resolve({ id: "manual-property", kind: "ga4_property" }))?._id).toBe(id);
});

test("combined inventories deduplicate shared resources and exclude errored accounts", async () => {
  const { t, user, workspaceId, connect } = await setup();
  const bryce = await connect("bryce");
  const hello = await connect("hello");
  for (const connectionId of [bryce, hello]) {
    await t.mutation(api.platformConnections.updateAvailableAccounts, {
      _serviceSecret: secret, connectionId, availableAccounts: [{ id: "123", name: "Shared", kind: "ga4_property" }],
    });
  }
  let connections = await user.query(api.platformConnections.listForWorkspace, { workspaceId });
  expect(connections).toHaveLength(2);
  expect(connections.every((c) => c.encryptedTokens === "" && c.tokensIv === "")).toBe(true);
  expect(combinedGoogleConnection(connections)?.availableAccounts).toHaveLength(1);
  await t.mutation(api.platformConnections.markError, { _serviceSecret: secret, connectionId: bryce, error: "expired" });
  connections = await user.query(api.platformConnections.listForWorkspace, { workspaceId });
  expect(combinedGoogleConnection(connections)?.accountEmail).toBe("hello@choquer.agency");
});

test("disconnect removes only the chosen account and requires workspace membership", async () => {
  const { t, user, workspaceId, connect, resolve } = await setup();
  const bryce = await connect("bryce");
  const hello = await connect("hello");
  await expect(t.mutation(api.platformConnections.disconnect, { workspaceId, connectionId: bryce })).rejects.toThrow();
  await user.mutation(api.platformConnections.disconnect, { workspaceId, connectionId: hello });
  expect((await resolve(undefined, "bryce"))?._id).toBe(bryce);
  expect(await resolve(undefined, "hello")).toBeNull();
});

test("managed client responses hide agency identities and unrelated resources across all connections", async () => {
  const { t, user, workspaceId, connect } = await setup(true);
  await t.run(async (ctx) => {
    await ctx.db.insert("clients", { workspaceId, name: "Client", slug: "client", createdAt: "2026-12-17", ga4PropertyId: "123" });
  });
  for (const name of ["bryce", "hello"]) {
    const connectionId = await connect(name);
    await t.mutation(api.platformConnections.updateAvailableAccounts, {
      _serviceSecret: secret, connectionId, availableAccounts: [
        { id: "123", name: "Client", kind: "ga4_property" },
        { id: "999", name: "Other client", kind: "ga4_property" },
      ],
    });
  }
  const connections = await user.query(api.platformConnections.listForWorkspace, { workspaceId });
  expect(connections).toHaveLength(2);
  for (const c of connections) {
    expect(c.accountEmail).toBeUndefined();
    expect(c.encryptedTokens).toBe("");
    expect(c.availableAccounts?.map((a) => a.id)).toEqual(["123"]);
  }
});

test("other providers retain one-connection behavior; service queries reject invalid secrets", async () => {
  const { t, workspaceId, connect } = await setup();
  expect(await connect("first", "meta")).toBe(await connect("second", "meta"));
  await expect(t.query(api.platformConnections.listByProviderForService, {
    _serviceSecret: "wrong", workspaceId, provider: "google",
  })).rejects.toThrow("Invalid service secret");
});
