import { api, tokens } from "./api";
import { mockFetch } from "../test/utils";

afterEach(() => {
  tokens.clear();
  vi.unstubAllGlobals();
});

test("parallel requests renew an expired session once", async () => {
  tokens.start("expired", "first");
  const calls = mockFetch((url, init) => {
    if (url === "/api/auth/refresh/") return { body: { access: "new", refresh: "second" } };
    if (new Headers(init?.headers).get("Authorization") === "Bearer expired") return { status: 401 };
    return { body: { ok: true } };
  });
  expect(await Promise.all([api("/me/"), api("/me/")])).toEqual([{ ok: true }, { ok: true }]);
  expect(calls.mock.calls.filter(([url]) => url === "/api/auth/refresh/")).toHaveLength(1);
  expect(tokens.refresh).toBe("second");
});

test("a late refresh does not restore an account after sign out", async () => {
  tokens.start("expired", "first");
  mockFetch((url) => {
    if (url === "/api/auth/refresh/") {
      tokens.clear();
      return { body: { access: "old", refresh: "old" } };
    }
    return { status: 401 };
  });
  await expect(api("/me/")).rejects.toMatchObject({ status: 401 });
  expect(tokens.access).toBeNull();
});
