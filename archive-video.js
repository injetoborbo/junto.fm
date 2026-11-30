"use strict";

function archiveRequest(raw) {
  const url = new URL(raw);
  if (!["archive.org", "www.archive.org"].includes(url.hostname)) return null;
  const parts = url.pathname.split("/");
  if (!["details", "download"].includes(parts[1])) return null;
  const item = decodeURIComponent(parts[2] || "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,199}$/.test(item)) throw new Error("Identificador do Archive.org inválido.");
  const filename = decodeURIComponent(parts.slice(3).join("/"));
  if (!filename) throw new Error("Abra o episódio no Archive.org e cole o link dele, incluindo o nome do arquivo.");
  return { item, filename };
}

async function resolveArchiveVideo(request, fetchImpl = globalThis.fetch, preference = "original") {
  // Only metadata is fetched. Video remains a direct browser-to-Archive request.
  const response = await fetchImpl("https://archive.org/metadata/" + encodeURIComponent(request.item), {
    signal: AbortSignal.timeout(8000), redirect: "error", headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Não foi possível consultar o Archive.org. Tente novamente em instantes.");
  const text = await response.text();
  if (text.length > 2 * 1024 * 1024) throw new Error("A coleção do Archive.org é grande demais para consultar automaticamente.");
  const metadata = JSON.parse(text);
  if (metadata.is_dark || !Array.isArray(metadata.files)) throw new Error("Essa coleção do Archive.org não está disponível.");
  const files = new Set(metadata.files.filter(f => f.private !== true && f.private !== "true").map(f => f.name));
  // Preserve literal '+' and also try Archive's '+'-as-space convention.
  // Prefer the exact uploaded file: .ia.mp4 derivatives can be much lower
  // resolution/bitrate than the original. Fall back to the compatible
  // derivative only when the requested file is not present.
  const names = [...new Set([request.filename, request.filename.replace(/\+/g, " ")])];
  const originals = [], derivatives = [];
  for (const name of names) {
    originals.push(name);
    if (/(?<!\.ia)\.mp4$/i.test(name)) derivatives.push(name.replace(/\.mp4$/i, ".ia.mp4"));
  }
  const candidates = preference === "compatible"
    ? [...derivatives, ...originals]
    : [...originals, ...derivatives];
  for (const candidate of [...new Set(candidates)]) {
    if (!files.has(candidate) || !/\.(mp4|webm|m3u8)$/i.test(candidate)) continue;
    return {
      url: "https://archive.org/download/" + encodeURIComponent(request.item) + "/" + candidate.split("/").map(encodeURIComponent).join("/"),
      format: /\.m3u8$/i.test(candidate) ? "hls" : "direct"
    };
  }
  throw new Error("O episódio não foi encontrado nessa coleção. Copie o link do arquivo na lista de downloads do Archive.org.");
}
module.exports = { archiveRequest, resolveArchiveVideo };
