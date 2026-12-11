import { afterEach, describe, expect, it, vi } from "vitest";
import { UpstreamHttpError, isTransientError, withBoundedRetry } from "./boundedRetry";
import {
  fetchBlogBySlugResult,
  fetchPublishedBlogSlugs,
  fetchPublishedBlogsPageResilient,
} from "./apiService";

const noSleep = vi.fn(async () => {});
const ok = (data) => ({ ok: true, status: 200, json: async () => ({ success: true, data }) });
const status = (code) => ({ ok: false, status: code, json: async () => ({}) });

afterEach(() => {
  vi.unstubAllGlobals();
  noSleep.mockClear();
});

describe("withBoundedRetry", () => {
  it("retries a transient failure then succeeds", async () => {
    const task = vi.fn().mockRejectedValueOnce(new UpstreamHttpError("x", 503)).mockResolvedValue("ok");
    await expect(withBoundedRetry(task, { sleep: noSleep })).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(2);
    expect(noSleep).toHaveBeenCalledTimes(1);
  });

  it("caps attempts and rethrows the last error", async () => {
    const task = vi.fn().mockRejectedValue(new UpstreamHttpError("x", 502));
    await expect(withBoundedRetry(task, { sleep: noSleep, attempts: 3 })).rejects.toThrow("x");
    expect(task).toHaveBeenCalledTimes(3);
    expect(noSleep).toHaveBeenCalledTimes(2);
  });

  it("does not retry permanent errors", async () => {
    for (const code of [400, 401, 403, 404]) {
      const task = vi.fn().mockRejectedValue(new UpstreamHttpError("x", code));
      await expect(withBoundedRetry(task, { sleep: noSleep })).rejects.toThrow();
      expect(task).toHaveBeenCalledTimes(1);
    }
    const bad = vi.fn().mockRejectedValue(new Error("Blog API returned an unsuccessful payload"));
    await expect(withBoundedRetry(bad, { sleep: noSleep })).rejects.toThrow();
    expect(bad).toHaveBeenCalledTimes(1);
  });

  it("bounds the backoff delay", async () => {
    const delays = [];
    const sleep = async (ms) => delays.push(ms);
    const task = vi.fn().mockRejectedValue(new DOMException("t", "TimeoutError"));
    await expect(withBoundedRetry(task, { sleep, attempts: 5, baseDelayMs: 400, maxDelayMs: 1000 })).rejects.toThrow();
    expect(delays).toEqual([400, 800, 1000, 1000]);
  });

  it("stops when the signal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const task = vi.fn();
    await expect(withBoundedRetry(task, { signal: controller.signal })).rejects.toBeDefined();
    expect(task).not.toHaveBeenCalled();
  });

  it("classifies errors", () => {
    expect(isTransientError(new DOMException("t", "TimeoutError"))).toBe(true);
    expect(isTransientError(new TypeError("fetch failed"))).toBe(true);
    expect(isTransientError(new UpstreamHttpError("x", 429))).toBe(true);
    expect(isTransientError(new UpstreamHttpError("x", 404))).toBe(false);
    expect(isTransientError(new Error("bad payload"))).toBe(false);
  });
});

describe("listing and article fetchers (fixture fetch)", () => {
  it("returns slugs from a successful inventory response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ items: [{ slug: "a" }, { slug: "b" }] })));
    await expect(fetchPublishedBlogSlugs()).resolves.toEqual(["a", "b"]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries transient slug inventory failures and propagates persistent failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(status(503)));
    vi.useFakeTimers();
    const promise = fetchPublishedBlogSlugs();
    const assertion = expect(promise).rejects.toThrow("HTTP 503");
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetch).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it("does not retry a valid empty blog inventory", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ items: [] })));
    await expect(fetchPublishedBlogSlugs()).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("listing recovers from a timeout and a 503 without caching or returning partial data", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("t", "TimeoutError"))
      .mockResolvedValueOnce(status(503))
      .mockResolvedValueOnce(ok({ items: [{ slug: "a" }], pagination: null }));
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();
    const promise = fetchPublishedBlogsPageResilient(1, 50);
    await vi.runAllTimersAsync();
    await expect(promise).resolves.toEqual({ items: [{ slug: "a" }], pagination: null });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it("listing still throws when the upstream stays down (never an empty success)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(status(503));
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();
    const promise = fetchPublishedBlogsPageResilient(1, 50);
    const assertion = expect(promise).rejects.toThrow("HTTP 503");
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it("listing does not retry a malformed payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ success: false }) });
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchPublishedBlogsPageResilient(1, 50)).rejects.toThrow("unsuccessful payload");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("article: 404 is final, 503 retries then reports error, success passes through", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(status(404)));
    await expect(fetchBlogBySlugResult("x")).resolves.toEqual({ status: "not_found", data: null });
    expect(fetch).toHaveBeenCalledTimes(1);

    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(status(503)));
    const p = fetchBlogBySlugResult("x");
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual({ status: "error", data: null });
    expect(fetch).toHaveBeenCalledTimes(3);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(status(500)).mockResolvedValueOnce(ok({ slug: "x" })));
    const q = fetchBlogBySlugResult("x");
    await vi.runAllTimersAsync();
    await expect(q).resolves.toEqual({ status: "ok", data: { slug: "x" } });
    vi.useRealTimers();
  });

  it("article: 401/400 are not retried", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(status(401)));
    await expect(fetchBlogBySlugResult("x")).resolves.toEqual({ status: "error", data: null });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
