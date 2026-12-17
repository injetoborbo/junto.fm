"use strict";

function archiveRequest(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || !["archive.org", "www.archive.org"].includes(url.hostname)) return null;
  const parts = url.pathname.split("/");
  if (!["details", "download"].includes(parts[1])) return null;
  const item = decodeURIComponent(parts[2] || "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,199}$/.test(item)) throw new Error("Identificador do Archive.org inválido.");
  const filename = decodeURIComponent(parts.slice(3).join("/"));
  return { item, filename };
}

function numeric(value) {
  if (value == null || value === "") return 0;
  const parsed = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
function archiveFileUrl(item, name) {
  return "https://archive.org/download/" + encodeURIComponent(item) + "/" + name.split("/").map(encodeURIComponent).join("/");
}
function candidateScore(file, duration, requestedName, preference) {
  const name = String(file.name || "");
  const width = numeric(file.width), height = numeric(file.height);
  const bytes = numeric(file.size || file.length);
  const bitrate = bytes && duration ? bytes * 8 / duration : 0;
  const derivative = /\.ia\.mp4$/i.test(name) || String(file.source || "").toLowerCase() === "derivative";
  const exact = requestedName && (name === requestedName || name === requestedName.replace(/\+/g, " "));
  // Lower is better. Favor 720p and a modest progressive bitrate, not a huge
  // camera master that every viewer must independently download.
  let score = 0;
  if (height) score += Math.abs(height - 720) / 90;
  else score += 1.5;
  if (bitrate) {
    const mbps = bitrate / 1e6;
    score += Math.abs(Math.log(Math.max(.25, mbps) / 1.8)) * 1.6;
    if (mbps > 4.5) score += (mbps - 4.5) * 1.8;
    if (mbps < .65) score += (.65 - mbps) * 1.4;
  } else score += .7;
  if (width && width > 1920) score += 2;
  if (bytes > 2 * 1024 * 1024 * 1024) score += 8;
  if (derivative) score -= preference === "original" ? .1 : 1.1;
  else if (preference === "original") score -= 4;
  if (exact) score -= preference === "original" ? 20 : .35;
  if (preference === "original") score -= Math.min(height || 0, 2160) / 2000;
  return { score, bytes, width, height, bitrate, derivative };
}

async function resolveArchiveVideo(request, fetchImpl = globalThis.fetch, preference = "balanced") {
  const response = await fetchImpl("https://archive.org/metadata/" + encodeURIComponent(request.item), {
    signal: AbortSignal.timeout(8000), redirect: "error", headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Não foi possível consultar o Archive.org. Tente novamente em instantes.");
  const text = await response.text();
  if (text.length > 2 * 1024 * 1024) throw new Error("A coleção do Archive.org é grande demais para consultar automaticamente.");
  const metadata = JSON.parse(text);
  if (metadata.is_dark || !Array.isArray(metadata.files)) throw new Error("Essa coleção do Archive.org não está disponível.");
  const duration = numeric(metadata.metadata?.runtime || metadata.metadata?.length);
  const requestedNames = new Set([request.filename, request.filename.replace(/\+/g, " ")].filter(Boolean));
  const requestedBase = request.filename ? request.filename.split("/").pop().replace(/\+/g, " ").replace(/(?:\.ia)?\.[^.]+$/i, "").toLowerCase() : "";
  const candidates = metadata.files.filter(file => {
    if (!file || file.private === true || file.private === "true" || typeof file.name !== "string") return false;
    if (!/\.mp4$/i.test(file.name) || /\.ia\.mp4\.(xml|sqlite|torrent)$/i.test(file.name)) return false;
    if (requestedBase) {
      const candidateBase = file.name.split("/").pop().replace(/\.ia\.mp4$/i, "").replace(/\.mp4$/i, "").replace(/\+/g, " ").toLowerCase();
      if (candidateBase !== requestedBase) return false;
    }
    const format = String(file.format || "").toLowerCase();
    if (format && !/(mpeg4|mpeg-4|h\.264|h264|mp4)/i.test(format)) return false;
    const videoCodec = String(file.video_codec || file.video || "").toLowerCase();
    const audioCodec = String(file.audio_codec || file.audio || "").toLowerCase();
    if (videoCodec && !/(h.?264|avc|mpeg.?4)/i.test(videoCodec)) return false;
    if (audioCodec && !/(aac|mp3|mpeg.?audio|mp4a)/i.test(audioCodec)) return false;
    const bytes = numeric(file.size || file.length);
    return !bytes || bytes <= 4 * 1024 * 1024 * 1024;
  });
  if (!candidates.length) throw new Error("Não encontrei um MP4 compatível nessa coleção do Archive.org.");
  const preferenceMode = preference === "original" ? "original" : "balanced";
  candidates.sort((left, right) => candidateScore(left, duration, requestedNames.has(left.name) ? left.name : "", preferenceMode).score -
    candidateScore(right, duration, requestedNames.has(right.name) ? right.name : "", preferenceMode).score);
  const selected = candidates[0];
  return {
    url: archiveFileUrl(request.item, selected.name),
    format: "direct",
    quality: {
      name: selected.name,
      width: numeric(selected.width) || null,
      height: numeric(selected.height) || null,
      size: numeric(selected.size || selected.length) || null
    },
    options: candidates.slice(0, 8).map(file => ({
      name: file.name, width: numeric(file.width) || null, height: numeric(file.height) || null,
      size: numeric(file.size || file.length) || null, url: archiveFileUrl(request.item, file.name)
    }))
  };
}
module.exports = { archiveRequest, resolveArchiveVideo };
