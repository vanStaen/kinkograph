import {
  apiFetch,
  apiRequest,
  fetchJson,
  apiErrorFromResponse,
} from "../../helpers/api";
import { ApiError } from "../../helpers/errors";

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const response = (status: number, body: unknown = {}) =>
  ({
    status,
    ok: status >= 200 && status < 300,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(JSON.stringify(body)),
  }) as unknown as Response;

describe("api helpers", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    process.env.API_URL = "http://api.example.com";
  });

  it("apiFetch calls API_URL + path with the session cookie and a JSON body", async () => {
    mockFetch.mockResolvedValue(response(200));
    await apiFetch("/tags/", { method: "PATCH", body: { oldtag: "a" } });
    expect(mockFetch).toHaveBeenCalledWith("http://api.example.com/tags/", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldtag: "a" }),
    });
  });

  it("apiFetch uses GET and sends no body by default", async () => {
    mockFetch.mockResolvedValue(response(200));
    await apiFetch("/auth/access/");
    expect(mockFetch.mock.calls[0][1]).toEqual({
      method: "GET",
      credentials: "include",
    });
  });

  it("apiFetch sends a FormData as is", async () => {
    mockFetch.mockResolvedValue(response(200));
    const formData = new FormData();
    await apiFetch("/pictures", { method: "POST", body: formData });
    const init = mockFetch.mock.calls[0][1];
    expect(init.body).toBe(formData);
    expect(init.headers).toBeUndefined();
  });

  it("apiFetch throws a network ApiError when the server is unreachable", async () => {
    mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await apiFetch("/x").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe("network");
  });

  it("apiRequest returns the JSON, or null for an empty body", async () => {
    mockFetch.mockResolvedValueOnce(response(201, { id: 3 }));
    await expect(apiRequest("/pictures/k1")).resolves.toEqual({ id: 3 });
    mockFetch.mockResolvedValueOnce({
      ...response(200),
      text: jest.fn().mockResolvedValue(""),
    });
    await expect(apiRequest("/x")).resolves.toBeNull();
  });

  it("apiRequest throws an ApiError with the message of the server", async () => {
    mockFetch.mockResolvedValue(
      response(401, { error: "You do not have administrator rights." }),
    );
    await expect(apiRequest("/user/all")).rejects.toMatchObject({
      kind: "unauthorized",
      status: 401,
      message: "You do not have administrator rights.",
    });
  });

  it("apiRequest drops the 'Error:' prefix the backend adds", async () => {
    mockFetch.mockResolvedValue(
      response(400, { error: "Error: This username is taken" }),
    );
    await expect(apiRequest("/user")).rejects.toMatchObject({
      kind: "unknown",
      status: 400,
      message: "This username is taken",
    });
  });

  it("apiRequest falls back to the message of the status", async () => {
    mockFetch.mockResolvedValue({
      status: 503,
      ok: false,
      json: jest.fn().mockRejectedValue(new SyntaxError("not JSON")),
    } as unknown as Response);
    await expect(apiRequest("/x")).rejects.toMatchObject({
      kind: "server",
      message: "Server error (503)",
    });
  });

  it("apiErrorFromResponse reads { result: { error } } too", async () => {
    const error = await apiErrorFromResponse(
      response(403, { result: { access: false, error: "Error: Wrong" } }),
    );
    expect(error).toMatchObject({ kind: "forbidden", message: "Wrong" });
  });

  it("fetchJson returns the JSON, or null when the request fails", async () => {
    mockFetch.mockResolvedValueOnce(response(200, { url: "u" }));
    await expect(fetchJson("/pictures/url")).resolves.toEqual({ url: "u" });
    mockFetch.mockResolvedValueOnce(response(500));
    await expect(fetchJson("/pictures/url")).resolves.toBeNull();
    mockFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(fetchJson("/pictures/url")).resolves.toBeNull();
  });
});
