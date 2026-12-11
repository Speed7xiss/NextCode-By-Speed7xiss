// NextCode release API on Cloudflare Workers + R2.
// R2 object "latest.json" contains the current release manifest.
// Release binaries are stored under the keys declared by manifest.engine.key.
// Public read-only API: GET /api/version and GET /downloads/<key>.

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function validManifest(value) {
  return Boolean(
    value &&
    typeof value.version === "string" &&
    /^\\d+\\.\\d+\\.\\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(value.version) &&
    value.engine &&
    typeof value.engine.key === "string" &&
    /^[a-zA-Z0-9._/-]+$/.test(value.engine.key) &&
    !value.engine.key.startsWith("/") &&
    !value.engine.key.split("/").includes("..") &&
    /^[a-f0-9]{64}$/i.test(value.engine.sha256 || "") &&
    Number.isSafeInteger(value.engine.size) &&
    value.engine.size > 0
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: JSON_HEADERS });
    if (!["GET", "HEAD"].includes(request.method)) return json({ error: "method not allowed" }, 405);

    if (url.pathname === "/health") return json({ status: "ok", service: "nextcode-update" });

    if (url.pathname === "/api/version" || url.pathname === "/") {
      if (!env.RELEASES) return json({ error: "release storage is not configured" }, 503);
      const object = await env.RELEASES.get("latest.json");
      if (!object) return json({ error: "no stable release has been published" }, 404);
      let manifest;
      try { manifest = await object.json(); }
      catch { return json({ error: "release manifest is invalid JSON" }, 500); }
      if (!validManifest(manifest)) return json({ error: "release manifest failed validation" }, 500);

      const response = {
        ...manifest,
        engine: {
          ...manifest.engine,
          url: new URL("/downloads/" + manifest.engine.key.split("/").map(encodeURIComponent).join("/"), url.origin).toString(),
        },
      };
      return json(response);
    }

    if (url.pathname.startsWith("/downloads/")) {
      if (!env.RELEASES) return json({ error: "release storage is not configured" }, 503);
      const key = url.pathname.slice("/downloads/".length).split("/").map(decodeURIComponent).join("/");
      if (!key || key.startsWith("/") || key.split("/").includes("..") || !/^[a-zA-Z0-9._/-]+$/.test(key)) {
        return json({ error: "invalid artifact key" }, 400);
      }
      const object = await env.RELEASES.get(key);
      if (!object) return json({ error: "artifact not found" }, 404);
      const headers = new Headers({
        "content-type": object.httpMetadata?.contentType || "application/octet-stream",
        "content-length": String(object.size),
        "cache-control": "public, max-age=31536000, immutable",
        "etag": object.httpEtag,
        "x-content-type-options": "nosniff",
        "content-disposition": 'attachment; filename="' + key.split("/").pop().replace(/["\\\\]/g, "") + '"',
      });
      if (request.method === "HEAD") return new Response(null, { status: 200, headers });
      return new Response(object.body, { status: 200, headers });
    }
    return json({ error: "not found" }, 404);
  },
};
