// xVAULT-Inhalte für TV One: Suche, Seriennavigation und Stream-Wiedergabe.
// Kodi-Resolver und Kodi-Benutzeroberfläche werden durch die TV-One-Plugin-API ersetzt.
var VAULT_UA = "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One";
var VAULT_NETZKINO_API = "https://api.netzkino.de.simplecache.net/capi-2.0a";
var VAULT_NETZKINO_CDN = "https://pmd.netzkino-seite.netzkino.de/";

var VAULT_PROVIDERS = [
  { id: "moflix", name: "MoFlix", host: "moflix-stream.xyz", kind: "both", special: "moflix" },
  { id: "filmpalast", name: "Filmpalast", host: "filmpalast.to", detail: /^\/stream\/[^/?#]+$/i, search: "/search/title/{q}", kind: "movie" },
  { id: "hdfilme", name: "HD Filme", host: "www.hdfilme-tv.co", detail: /^\/\d+-[^/?#]+\.html$/i, kind: "movie", dleSearch: true },
  { id: "kinoger", name: "Kinoger", host: "kinoger.bar", detail: /^\/\d+-[^/?#]+\.html$/i, kind: "movie", dleSearch: true },
  { id: "movie4k", name: "Movie4K", host: "movie4k.sx", kind: "both", special: "streamapi" },
  { id: "movie2k", name: "Movie2K", host: "movie2k.ch", kind: "movie", special: "streamapi" },
  { id: "kinokiste", name: "Kinokiste", host: "kinokiste.club", kind: "both", special: "streamapi" },
  { id: "kkiste", name: "KKiste", host: "kkiste.eu", kind: "both", special: "streamapi" },
  { id: "filmpro", name: "FilmPalast Pro", host: "filmpalast.mobi", detail: /^\/filme\/\d+-[^/?#]+$/i, moviePath: "/filme", search: "/discover?q={q}", kind: "movie" },
  { id: "streamcloud", name: "Streamcloud", host: "streamcloud.date", detail: /^\/filme\/\d+-[^/?#]+$/i, moviePath: "/filme", search: "/discover?q={q}", kind: "movie" },
  { id: "streamcloudforum", name: "Streamcloud Forum", host: "streamcloud.forum", detail: /^\/filme\/\d+-[^/?#]+$/i, moviePath: "/filme", search: "/discover?q={q}", kind: "movie" },
  { id: "netzkino", name: "Netzkino", host: "netzkino.de", kind: "movie", special: "netzkino" },
  { id: "internetarchive", name: "Internet Archive", host: "archive.org", kind: "movie", special: "archive" },
  { id: "serienstream", name: "SerienStream", host: "serienstream.to", prefix: "serie", catalog: "/beliebte-serien", search: "/api/search/suggest?term={q}", kind: "series", special: "sto" },
  { id: "aniworld", name: "AniWorld", host: "aniworld.to", prefix: "anime", catalog: "/beliebte-animes", search: "/api/search/suggest?term={q}", kind: "series", special: "sto" },
  { id: "bsto", name: "BS.to", host: "burningseries.ac", search: "/andere-serien", kind: "series", special: "bsto" }
];

function vaultProvider(id) {
  for (var i = 0; i < VAULT_PROVIDERS.length; i++) if (VAULT_PROVIDERS[i].id === id) return VAULT_PROVIDERS[i];
  return null;
}

function vaultText(value) { return media.text(value).replace(/\u00a0/g, " ").trim(); }

function vaultBaseHost(host) { return String(host || "").toLowerCase().replace(/^www\./, ""); }

function vaultPageUrl(provider, value) {
  var raw = String(value || "").trim();
  if (!raw || /^(?:javascript|mailto|tel|#):?/i.test(raw)) return null;
  if (!/^(?:https?:)?\/\//i.test(raw) && raw.charAt(0) !== "/") raw = "/" + raw;
  var target = media.url(raw, "https://" + provider.host + "/");
  if (!target) return null;
  var host = /^https?:\/\/([^/:?#]+)/i.exec(target);
  if (!host) return null;
  var candidate = vaultBaseHost(host[1]);
  var allowed = vaultBaseHost(provider.host);
  if (candidate !== allowed && candidate.slice(-allowed.length - 1) !== "." + allowed) return null;
  return target;
}

function vaultB64Decode(text) {
  var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var clean = String(text || "").replace(/[^A-Za-z0-9+/=]/g, "");
  var out = "";
  var bits = 0;
  var value = 0;
  for (var i = 0; i < clean.length; i++) {
    var ch = clean.charAt(i);
    if (ch === "=") break;
    var index = alphabet.indexOf(ch);
    if (index < 0) continue;
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((value >> bits) & 0xff);
    }
  }
  return out;
}

function vaultVoeDecodePayload(raw) {
  if (typeof raw !== "string" || raw.length < 24) return null;
  var rot = "";
  for (var i = 0; i < raw.length; i++) {
    var code = raw.charCodeAt(i);
    if (code >= 65 && code <= 90) rot += String.fromCharCode(((code - 65 + 13) % 26) + 65);
    else if (code >= 97 && code <= 122) rot += String.fromCharCode(((code - 97 + 13) % 26) + 97);
    else rot += raw.charAt(i);
  }
  var markers = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];
  for (var m = 0; m < markers.length; m++) rot = rot.split(markers[m]).join("");
  var step1 = vaultB64Decode(rot);
  if (!step1) return null;
  var shifted = "";
  for (var j = 0; j < step1.length; j++) shifted += String.fromCharCode((step1.charCodeAt(j) - 3) & 0xff);
  var reversed = shifted.split("").reverse().join("");
  var decoded = vaultB64Decode(reversed);
  if (!decoded) return null;
  try { return JSON.parse(decoded); } catch (error) { return null; }
}

function vaultVoeStreamsFromHtml(html, pageUrl) {
  var originMatch = /^https?:\/\/[^/:?#]+/i.exec(pageUrl || "");
  var referer = originMatch ? originMatch[0] + "/" : pageUrl;
  var output = [];
  var scripts = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  var match;
  while ((match = scripts.exec(html)) && output.length < 4) {
    try {
      var arr = JSON.parse(match[1]);
      var encoded = Array.isArray(arr) ? arr[0] : null;
      var payload = vaultVoeDecodePayload(encoded);
      if (payload) {
        var hls = media.direct(media.url(payload.source, pageUrl), { Referer: referer });
        if (hls) output.push(hls);
        var mp4 = media.direct(media.url(payload.direct_access_url, pageUrl), { Referer: referer });
        if (mp4) output.push(mp4);
      }
    } catch (error) { /* Nächstes JSON-Skript prüfen */ }
  }
  var plainHls = /["']hls["']\s*:\s*["']([^"']+)["']/i.exec(html || "");
  if (plainHls && !output.length) {
    var rawUrl = plainHls[1];
    if (!/^https?:\/\//i.test(rawUrl) && /^[A-Za-z0-9+/=]+$/.test(rawUrl)) rawUrl = vaultB64Decode(rawUrl);
    var direct = media.direct(media.url(rawUrl, pageUrl), { Referer: referer });
    if (direct) output.push(direct);
  }
  return output;
}

function vaultVoeFollowRedirect(html, pageUrl) {
  var streams = vaultVoeStreamsFromHtml(html, pageUrl);
  if (streams.length) return streams;
  var redirect = /window\.location\.href\s*=\s*(["'])(https?:\/\/[^"']+)\1/i.exec(html || "");
  if (!redirect) return [];
  var target = media.url(redirect[2], pageUrl);
  if (!target || target === pageUrl) return [];
  try {
    var nextHtml = http.get(target, { "User-Agent": VAULT_UA, Referer: pageUrl });
    return vaultVoeStreamsFromHtml(nextHtml, target);
  } catch (error) {
    log("VOE-Weiterleitung nicht erreichbar.");
    return [];
  }
}

function vaultPlaymateStreams(value) {
  var match = /^https?:\/\/([^/]+)\/(?:watch|embed|e|v)\/([a-z0-9]+)/i.exec(String(value || ""));
  if (!match || !/(^|\.)playmate\.to$/i.test(match[1])) return [];
  var host = match[1].toLowerCase();
  try {
    var response = http.sessionPost("https://" + host + "/api/s",
      { Accept: "application/json", Referer: "https://" + host + "/" }, { c: match[2], d: "web" });
    var data = JSON.parse(response);
    var direct = media.direct(data && data.sx, { Referer: "https://" + host + "/" });
    return direct ? [direct] : [];
  } catch (error) { log("Playmate-Quelle konnte nicht aufgelöst werden."); return []; }
}

function vaultFileLionsStreams(html, pageUrl) {
  var host = /^https?:\/\/([^/:?#]+)/i.exec(pageUrl || "");
  if (!host || !/(^|\.)(moflix-stream\.(?:click|link)|kinoger\.be|kinoger\.embed4me\.vip|kinoger\.seekplays\.pro|moflix\.upns\.xyz|moflix\.rpmplay\.xyz)$/i.test(host[1])) return [];
  var normalized = String(html || "").replace(/\\\//g, "/").replace(/\\u0026/gi, "&").replace(/&amp;/gi, "&");
  var keys = ["hls4", "hls3", "hls2"];
  for (var i = 0; i < keys.length; i++) {
    var pattern = new RegExp("[\\\"']?" + keys[i] + "[\\\"']?\\s*:\\s*([\\\"'])(.*?)\\1", "i");
    var match = pattern.exec(normalized);
    if (!match) continue;
    var direct = media.direct(media.url(match[2], pageUrl), { Referer: host[0] + "/" });
    if (direct) { direct.title = "FileLions · " + keys[i].toUpperCase(); return [direct]; }
  }
  return [];
}

function vaultDeVideoSrcStreams(html, pageUrl) {
  var host = /^https?:\/\/([^/:?#]+)/i.exec(pageUrl || "");
  if (!host || !/(^|\.)devideosrc\.co$/i.test(host[1])) return [];
  var match = /JSON\.stringify\(\{\s*type:\s*["']([^"']+)["']\s*,\s*id:\s*["']([^"']+)["'](?:\s*,\s*season:\s*(\d+)\s*,\s*episode:\s*(\d+))?\s*,\s*token:\s*["']([^"']+)["']\s*\}\)/i.exec(html || "");
  if (!match) return [];
  var payload = { type: match[1], id: match[2], token: match[5] };
  if (match[3] && match[4]) { payload.season = Number(match[3]); payload.episode = Number(match[4]); }
  try {
    var response = http.postJson(host[0] + "/api/embed-links", payload, { "User-Agent": VAULT_UA, Referer: pageUrl, Accept: "application/json" });
    var sources = response && Array.isArray(response.sources) ? response.sources.slice() : [];
    sources.sort(function (a, b) {
      function rank(s) { return /voe|playmate/i.test(String(s && s.name || "") + " " + String(s && s.url || "")) ? 0 : 1; }
      return rank(a) - rank(b);
    });
    var output = [];
    for (var i = 0; i < sources.length && output.length < 4; i++) {
      var entry = sources[i];
      if (!entry || !entry.url) continue;
      var label = vaultText(entry.name || "Quelle");
      vaultExternalPageStreams(entry.url, pageUrl, label, true).forEach(function (s) {
        if (output.length < 4) output.push(s);
      });
      if (output.length) break;
    }
    return output;
  } catch (error) { log("DeVideoSRC-Quellen konnten nicht geladen werden."); return []; }
}

function vaultPageStreams(html, pageUrl) {
  var streams = media.fromPage(html, pageUrl) || [];
  var seen = Object.create(null);
  streams.forEach(function (stream) { seen[stream.url] = true; });
  var candidates = /(?:https?:)?(?:\\\/|\/){2}[^"'<>\s\\]+?\.(?:m3u8|mpd|mp4|webm)(?:\?[^"'<>\s\\]*)?/gi;
  var match;
  while ((match = candidates.exec(html)) && streams.length < 12) {
    var value = match[0].replace(/\\\//g, "/").replace(/\\u0026/gi, "&").replace(/&amp;/gi, "&");
    var stream = media.direct(media.url(value, pageUrl), { Referer: pageUrl });
    if (stream && !seen[stream.url]) { seen[stream.url] = true; streams.push(stream); }
  }
  return streams;
}

function vaultResolveHtmlStreams(html, pageUrl) {
  return vaultVoeFollowRedirect(html, pageUrl)
    .concat(vaultDeVideoSrcStreams(html, pageUrl), vaultFileLionsStreams(html, pageUrl), vaultPageStreams(html, pageUrl));
}

function vaultExternalPageStreams(value, referer, label, shallow) {
  var url = media.url(value, referer);
  if (!url) return [];
  var playmate = vaultPlaymateStreams(url);
  if (playmate.length) return playmate.map(function (stream) { stream.title = label; return stream; });
  var direct = media.direct(url, referer ? { Referer: referer } : {});
  if (direct) { direct.title = label; return [direct]; }
  try {
    var page = http.get(url, { "User-Agent": VAULT_UA, Referer: referer || "https://tv-one.app/" });
    var streams = vaultResolveHtmlStreams(page, url);
    if (!shallow && !streams.length) {
      var iframe = /<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi;
      var match;
      while ((match = iframe.exec(page)) && streams.length < 8) {
        var embed = media.url(match[2], url);
        if (!embed || /recaptcha|doubleclick|adsystem|youtube\.com|youtu\.be/i.test(embed)) continue;
        try {
          var embedHtml = http.get(embed, { "User-Agent": VAULT_UA, Referer: url });
          streams = streams.concat(vaultPlaymateStreams(embed), vaultResolveHtmlStreams(embedHtml, embed));
        } catch (error) { log(label + "-Einbettung nicht erreichbar."); }
      }
    }
    var seen = Object.create(null);
    return streams.filter(function (s) {
      if (!s || !s.url || seen[s.url]) return false;
      seen[s.url] = true;
      return true;
    }).slice(0, 8).map(function (stream) { stream.title = label; return stream; });
  } catch (error) { log(label + "-Quelle nicht erreichbar."); return []; }
}

function vaultHtmlItems(provider, html, query, seriesList) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  var q = String(query || "").toLowerCase();
  while ((anchor = anchors.exec(html)) && results.length < 40) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    var target = vaultPageUrl(provider, href);
    if (!target || seen[target]) continue;
    var path = target.replace(/^https?:\/\/[^/]+/i, "");
    if (provider.detail && !provider.detail.test(path)) continue;
    if (/\.(?:css|js|png|jpe?g|gif|svg|woff2?)(?:[?#]|$)/i.test(path) || /\/tag\/|\/category\/|\/genre\//i.test(path)) continue;
    var heading = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(markup);
    var image = /<img\b[^>]*>/i.exec(markup);
    var title = vaultText((heading && heading[1]) || media.attr(markup, "title") || media.attr(markup, "aria-label") || (image && media.attr(image[0], "alt")) || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
    if (!title || title.length < 2 || title.length > 160 || /^(mehr|details|ansehen|watch|play|login|anmelden|registrieren|startseite|weiter|zurück|filme|serien|discover|kinofilme|top-charts)$/i.test(title)) continue;
    if (q && title.toLowerCase().indexOf(q) < 0 && !provider.detail && !/search|result|film|serie|episode|watch|stream/i.test(path)) continue;
    seen[target] = true;
    var poster = image ? media.attr(image[0], "data-src") || media.attr(image[0], "src") : "";
    var episodePage = /\/(?:staffel|season)-?\d+\/(?:episode|folge)-?\d+\/?$/i.test(path) || /\/s\d{1,2}e\d{1,2}\/?$/i.test(path);
    var episodic = !episodePage && (!!seriesList || provider.kind === "series" || /^\/serien\//i.test(path));
    var route = episodePage ? "episodepage:" : episodic ? "folder:" : "watch:";
    results.push({ id: route + provider.id + ":" + encodeURIComponent(target),
      title: title, type: episodic ? "folder" : "video", subtitle: provider.name,
      poster: media.url(poster, target), description: null });
  }
  return results;
}

// --- AniWorld & SerienStream (gleiche Plattform) ---
function vaultStoNormalizeSeriesUrl(provider, rawUrl) {
  var target = vaultPageUrl(provider, rawUrl);
  if (!target) return null;
  var prefix = provider.prefix || "serie";
  var match = new RegExp("^https?:\\/\\/[^/]+\\/" + prefix + "\\/(?:stream\\/)?([a-z0-9-]+)\\/?$", "i").exec(target);
  if (!match) return null;
  var slug = match[1].toLowerCase();
  if (/^(?:beliebte-|neue-|alle-|meistgesehene-)?(?:serien|animes|serienkalender|animekalender|genres|alphabet|zufall|random|search|suche)$/i.test(slug)) return null;
  return "https://" + provider.host + "/" + prefix + "/" + slug;
}

function vaultStoSuggestItems(response, provider) {
  var shows = response && (response.shows || response);
  if (!Array.isArray(shows)) return [];
  var seen = Object.create(null);
  return shows.slice(0, 40).map(function (item) {
    if (!item || !(item.url || item.link) || !item.name) return null;
    var target = vaultStoNormalizeSeriesUrl(provider, String(item.url || item.link));
    if (!target || seen[target]) return null;
    seen[target] = true;
    return { id: "folder:" + provider.id + ":" + encodeURIComponent(target), title: vaultText(item.name),
      type: "folder", subtitle: provider.name, poster: media.url(item.image || item.poster, target),
      description: vaultText(item.description || "") || null };
  }).filter(Boolean);
}

function vaultStoCatalogItems(provider, html) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  while ((anchor = anchors.exec(html)) && results.length < 40) {
    var markup = anchor[0];
    var target = vaultStoNormalizeSeriesUrl(provider, media.attr(markup, "href"));
    if (!target || seen[target]) continue;
    var image = /<img\b[^>]*>/i.exec(markup);
    var heading = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(markup);
    var title = vaultText((heading && heading[1]) || media.attr(markup, "title") || (image && media.attr(image[0], "alt")) || markup);
    if (!title || title.length < 2) continue;
    seen[target] = true;
    var poster = image ? media.attr(image[0], "data-src") || media.attr(image[0], "src") : "";
    results.push({ id: "folder:" + provider.id + ":" + encodeURIComponent(target), title: title,
      type: "folder", subtitle: provider.name, poster: media.url(poster, target), description: null });
  }
  return results;
}

function vaultStoSeasons(provider, html) {
  var results = [];
  var seen = Object.create(null);
  var prefix = provider.prefix || "serie";
  var pattern = new RegExp("<a\\b[^>]*href=[\"']([^\"']*\\/" + prefix + "\\/(?:stream\\/)?[^/?#\"']+\\/(?:staffel-(\\d+)|filme)\\/?)[\"'][^>]*>([\\s\\S]*?)<\\/a\\s*>", "gi");
  var match;
  while ((match = pattern.exec(html)) && results.length < 60) {
    var target = vaultPageUrl(provider, match[1]);
    if (!target || seen[target]) continue;
    seen[target] = true;
    var isMovies = /\/filme\/?$/i.test(target);
    var seasonNum = match[2] ? Number(match[2]) : 0;
    var title = isMovies || seasonNum === 0 ? "Specials / Filme" : "Staffel " + seasonNum;
    results.push({ id: "folder:" + provider.id + ":" + encodeURIComponent(target),
      title: title, type: "folder", subtitle: provider.name, description: null });
  }
  return results;
}

function vaultStoEpisodes(provider, html, seasonUrl) {
  var results = [];
  var seen = Object.create(null);
  var seasonMatch = /\/staffel-(\d+)/i.exec(seasonUrl || "");
  var seasonNum = seasonMatch ? Number(seasonMatch[1]) : 0;
  var rows = /<tr\b[^>]*class=["'][^"']*episode-row[^"']*["'][^>]*>([\s\S]*?)<\/tr\s*>/gi;
  var row;
  while ((row = rows.exec(html)) && results.length < 120) {
    var full = row[0];
    var inner = row[1];
    var loc = /window\.location\s*=\s*(['"])([^'"]+)\1/i.exec(full) || /href=(['"])([^'"]*(?:episode|film)-\d+[^'"]*)\1/i.exec(inner);
    if (!loc) continue;
    var target = vaultPageUrl(provider, loc[2]);
    if (!target || seen[target]) continue;
    seen[target] = true;
    var epMatch = /\/(?:episode|film)-(\d+)/i.exec(target);
    var epNum = epMatch ? Number(epMatch[1]) : results.length + 1;
    var ger = /episode-title-ger[^>]*>([\s\S]*?)<\//i.exec(inner) || /<strong\b[^>]*>([\s\S]*?)<\/strong>/i.exec(inner);
    var eng = /episode-title-eng[^>]*>([\s\S]*?)<\//i.exec(inner) || /<span\b[^>]*>([\s\S]*?)<\/span>/i.exec(inner);
    var name = vaultText((ger && ger[1]) || "") || vaultText((eng && eng[1]) || "") || ("Folge " + epNum);
    var prefix = (seasonNum > 0 ? "S" + ("0" + seasonNum).slice(-2) + " " : "") + "E" + ("0" + epNum).slice(-2) + " · ";
    results.push({ id: "episodepage:" + provider.id + ":" + encodeURIComponent(target),
      title: prefix + name, type: "video", subtitle: provider.name, description: null });
  }
  if (results.length) return results;
  var links = /<a\b[^>]*href=["']([^"']*\/(?:episode|film)-(\d+)\/?)["'][^>]*>([\s\S]*?)<\/a\s*>/gi;
  var link;
  while ((link = links.exec(html)) && results.length < 120) {
    var fallbackTarget = vaultPageUrl(provider, link[1]);
    if (!fallbackTarget || seen[fallbackTarget]) continue;
    seen[fallbackTarget] = true;
    var number = Number(link[2]);
    var label = vaultText(link[3]);
    if (!label || /^\d+$/.test(label)) label = "Folge " + number;
    results.push({ id: "episodepage:" + provider.id + ":" + encodeURIComponent(fallbackTarget),
      title: (seasonNum > 0 ? "S" + ("0" + seasonNum).slice(-2) + " " : "") + "E" + ("0" + number).slice(-2) + " · " + label,
      type: "video", subtitle: provider.name, description: null });
  }
  return results;
}

// --- BS.to (Katalog, Staffeln & Folgen; Hoster-Links sind durch reCAPTCHA geschützt) ---
function vaultBstoSeriesItems(provider, html, query) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  var normalizedQuery = vaultText(query || "").toLowerCase();
  while ((anchor = anchors.exec(html)) && results.length < 40) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    if (!/^(?:\/)?serie\/[^/?#]+\/?$/i.test(href || "")) continue;
    var target = vaultPageUrl(provider, href);
    var title = vaultText(media.attr(markup, "title") || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
    if (!target || !title || (normalizedQuery && title.toLowerCase().indexOf(normalizedQuery) < 0) || seen[target]) continue;
    seen[target] = true;
    results.push({ id: "folder:bsto:" + encodeURIComponent(target), title: title, type: "folder",
      subtitle: provider.name, poster: null, description: null });
  }
  return results;
}

function vaultBstoSeasons(provider, html) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  while ((anchor = anchors.exec(html)) && results.length < 80) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    if (!/^(?:\/)?serie\/[^/?#]+\/\d+\/[a-z]{2}\/?$/i.test(href || "")) continue;
    var target = vaultPageUrl(provider, href);
    var season = /\/serie\/[^/]+\/(\d+)\/[a-z]{2}\/?$/i.exec(target || "");
    if (!target || !season || seen[target]) continue;
    seen[target] = true;
    var label = vaultText(media.attr(markup, "title") || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
    var number = Number(season[1]);
    results.push({ id: "bsto-season:" + encodeURIComponent(target),
      title: number === 0 ? (label || "Specials") : "Staffel " + number,
      type: "folder", subtitle: provider.name, description: null });
  }
  return results;
}

function vaultBstoEpisodes(provider, html) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  while ((anchor = anchors.exec(html)) && results.length < 200) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    if (!/^(?:\/)?serie\/[^/?#]+\/\d+\/\d+-[^/?#]+\/[a-z]{2}\/?$/i.test(href || "")) continue;
    var target = vaultPageUrl(provider, href);
    if (!target || seen[target]) continue;
    var episode = /\/serie\/[^/]+\/(\d+)\/(\d+)-[^/]+\/[a-z]{2}\/?$/i.exec(target);
    if (!episode) continue;
    var title = vaultText(media.attr(markup, "title") || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
    if (!title || /^\d+$/.test(title)) continue;
    seen[target] = true;
    results.push({ id: "bsto-episode:" + encodeURIComponent(target),
      title: "S" + ("0" + Number(episode[1])).slice(-2) + " E" + ("0" + Number(episode[2])).slice(-2) + " · " + title,
      type: "video", subtitle: provider.name, description: null });
  }
  return results;
}

function vaultBstoStreams(provider, episodeUrl) {
  var html = http.get(episodeUrl, { "User-Agent": VAULT_UA, Referer: "https://" + provider.host + "/" });
  var output = [];
  var seen = Object.create(null);
  var links = /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi;
  var match;
  var current = /^https?:\/\/[^/]+\/(serie\/[^/?#]+\/\d+\/\d+-[^/?#]+\/[a-z]{2})/i.exec(episodeUrl);
  var prefix = current ? current[1].toLowerCase() + "/" : "";
  while ((match = links.exec(html)) && output.length < 8) {
    var href = match[1];
    if (!/^(?:\/)?serie\/[^/?#]+\/\d+\/\d+-[^/?#]+\/[a-z]{2}\/[a-z0-9_-]+\/?$/i.test(href)) continue;
    if (prefix && href.replace(/^\//, "").toLowerCase().indexOf(prefix) !== 0) continue;
    var target = vaultPageUrl(provider, href);
    if (!target || seen[target]) continue;
    seen[target] = true;
    var title = vaultText(media.attr(match[0], "title") || "Quelle");
    vaultExternalPageStreams(target, episodeUrl, provider.name + " · " + title).forEach(function (stream) {
      if (!seen[stream.url] && output.length < 8) { seen[stream.url] = true; output.push(stream); }
    });
  }
  if (!output.length) throw new Error("BS.to schützt die Hoster-Links mit einem reCAPTCHA. Für diese Folge ist keine direkte Wiedergabe möglich – bitte eine andere Quelle (z. B. SerienStream, AniWorld oder MoFlix) verwenden.");
  return output;
}

// --- MoFlix (Session-Cookie erforderlich) ---
function vaultMoflixJson(path) {
  var url = "https://moflix-stream.xyz" + path;
  var headers = { "User-Agent": VAULT_UA, Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/", "X-Requested-With": "XMLHttpRequest" };
  try {
    return JSON.parse(http.sessionGet(url, headers));
  } catch (error) {
    http.sessionGet("https://moflix-stream.xyz/", { "User-Agent": VAULT_UA, Accept: "text/html" });
    return JSON.parse(http.sessionGet(url, headers));
  }
}

function vaultMoflixResults(records) {
  if (!Array.isArray(records)) return [];
  return records.slice(0, 40).filter(function (item) { return item && item.id && (item.name || item.title); })
    .map(function (item) {
      var series = item.is_series === true || String(item.type || item.model_type || "").toLowerCase() === "series";
      return { id: (series ? "moflix-title:" : "moflix-movie:") + encodeURIComponent(String(item.id)),
        title: vaultText(item.name || item.title || item.original_title), type: series ? "folder" : "video",
        subtitle: "MoFlix" + (item.release_date || item.year ? " · " + String(item.release_date || item.year).slice(0, 4) : ""),
        poster: media.url(item.poster || item.poster_path || item.image, "https://moflix-stream.xyz/"),
        description: vaultText(item.overview || item.description || "") || null };
    });
}

function vaultMoflixChannel(slug) {
  var response = vaultMoflixJson("/api/v1/channel/" + slug + "?channelType=channel&restriction=&order=popularity:desc");
  var data = response && response.channel && response.channel.content && response.channel.content.data;
  return vaultMoflixResults(data || []);
}

function vaultMoflixEpisodes(titleId, seasonNumber) {
  var response = vaultMoflixJson("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes?perPage=100&query=&page=1");
  var data = response && response.pagination && response.pagination.data || response && response.episodes || [];
  if (!Array.isArray(data)) return [];
  return data.slice(0, 80).filter(function (episode) { return episode && (episode.episode_number || episode.number); })
    .map(function (episode) {
      var number = Number(episode.episode_number || episode.number);
      return { id: "moflix-episode:" + encodeURIComponent(titleId) + ":" + seasonNumber + ":" + number,
        title: ("S" + ("0" + seasonNumber).slice(-2) + " E" + ("0" + number).slice(-2) + " · " + vaultText(episode.name || episode.title || "Folge " + number)),
        type: "video", subtitle: "MoFlix", poster: media.url(episode.still_path || episode.image, "https://moflix-stream.xyz/"),
        description: vaultText(episode.overview || episode.description || "") || null };
    });
}

function vaultMoflixStreams(videos) {
  var output = [];
  var seen = Object.create(null);
  var sorted = (videos || []).slice().sort(function (a, b) {
    function rank(v) {
      var src = String(v && v.src || "");
      if (/\.(?:m3u8|mp4)(?:[?#]|$)/i.test(src)) return 0;
      if (/voe|playmate|moflix-stream\.click/i.test(src)) return 1;
      return 2;
    }
    return rank(a) - rank(b);
  });
  for (var i = 0; i < sorted.length && output.length < 6; i++) {
    var video = sorted[i];
    if (!video || typeof video.src !== "string" || /youtube\.com|youtu\.be/i.test(video.src)) continue;
    var url = media.url(video.src, "https://moflix-stream.xyz/");
    if (!url) continue;
    var title = [video.quality, video.language, video.name].filter(Boolean).join(" · ") || "MoFlix";
    var direct = media.direct(url, { Referer: "https://moflix-stream.xyz/" }, video.type);
    if (direct && !seen[direct.url]) { direct.title = title; seen[direct.url] = true; output.push(direct); continue; }
    vaultExternalPageStreams(url, "https://moflix-stream.xyz/", title).forEach(function (stream) {
      if (!seen[stream.url] && output.length < 6) { seen[stream.url] = true; output.push(stream); }
    });
    if (output.length >= 2) break;
  }
  return output;
}

function vaultMoflixMovieStreams(titleId) {
  var response = vaultMoflixJson("/api/v1/titles/" + encodeURIComponent(titleId) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits");
  var title = response && response.title || {};
  return vaultMoflixStreams(title.videos || []);
}

function vaultMoflixEpisodeStreams(titleId, seasonNumber, episodeNumber) {
  var response = vaultMoflixJson("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes/" + episodeNumber + "?load=videos,compactCredits,primaryVideo");
  var episode = response && response.episode || {};
  return vaultMoflixStreams(episode.videos || []);
}

// --- Stream-API-Anbieter (Movie4K, Movie2K, Kinokiste, KKiste) ---
function vaultStreamApiDeleted(item) {
  return item.deleted === true || String(item.deleted || "") === "1";
}

function vaultStreamApiHeaders(provider) {
  return { "User-Agent": VAULT_UA, Accept: "application/json, text/plain, */*", Referer: "https://" + provider.host + "/", Origin: "https://" + provider.host, "X-Requested-With": "XMLHttpRequest" };
}

function vaultStreamApiItems(provider, records, forceSeries) {
  var list = Array.isArray(records) ? records : (records && Array.isArray(records.movies) ? records.movies : []);
  return list.slice(0, 40).filter(function (item) {
    return item && item._id && item.title && !vaultStreamApiDeleted(item);
  }).map(function (item) {
    var series = forceSeries === true || String(item.tv || "0") === "1";
    return { id: (series ? "streamapi-series:" : "streamapi-movie:") + provider.id + ":" + encodeURIComponent(String(item._id)),
      title: vaultText(item.title), type: series ? "folder" : "video",
      subtitle: provider.name + (item.year ? " · " + item.year : ""),
      poster: media.url(item.poster || item.poster_path || item.image, "https://" + provider.host + "/"),
      description: vaultText(item.storyline || item.description || item.overview || "") || null };
  });
}

function vaultStreamApiWatch(provider, id) {
  if (!provider || !/^[a-z0-9_-]{1,120}$/i.test(id)) return [];
  var response = http.getJson("https://" + provider.host + "/data/watch/?_id=" + encodeURIComponent(id), vaultStreamApiHeaders(provider));
  return response && Array.isArray(response.streams) ? response.streams : [];
}

function vaultStreamApiResolveEntries(provider, entries) {
  var valid = (entries || []).filter(function (entry) { return entry && !vaultStreamApiDeleted(entry) && entry.stream; });
  valid.sort(function (a, b) {
    function rank(e) {
      var u = String(e.stream || "");
      var langScore = String(e.lang || "") === "2" ? 0 : 2;
      var hostScore = /voe\.sx|playmate\.to/i.test(u) ? 0 : 1;
      return hostScore + langScore;
    }
    return rank(a) - rank(b);
  });
  var output = [];
  var seen = Object.create(null);
  for (var i = 0; i < valid.length && output.length < 4; i++) {
    var entry = valid[i];
    var url = String(entry.stream).replace(/^https:\/\/\//i, "https://").replace(/^http:\/\/\//i, "http://");
    if (seen[url]) continue;
    seen[url] = true;
    var label = provider.name + (String(entry.lang || "") === "2" ? " · Deutsch" : String(entry.lang || "") === "3" ? " · Englisch" : "");
    vaultExternalPageStreams(url, "https://" + provider.host + "/", label).forEach(function (stream) {
      if (!seen[stream.url] && output.length < 4) { seen[stream.url] = true; output.push(stream); }
    });
    if (output.length) break;
  }
  return output;
}

function vaultStreamApiSeasons(provider, id) {
  var streams = vaultStreamApiWatch(provider, id);
  var seasons = Object.create(null);
  streams.forEach(function (item) {
    if (item && !vaultStreamApiDeleted(item) && item.stream && Number(item.s || 0) > 0) seasons[Number(item.s)] = true;
  });
  var numbers = Object.keys(seasons).map(Number).sort(function (a, b) { return a - b; });
  return numbers.map(function (number) {
    return { id: "streamapi-season:" + provider.id + ":" + encodeURIComponent(id) + ":" + number,
      title: "Staffel " + number, type: "folder", subtitle: provider.name };
  });
}

function vaultStreamApiEpisodes(provider, id, seasonNumber) {
  var streams = vaultStreamApiWatch(provider, id);
  var grouped = Object.create(null);
  streams.forEach(function (item) {
    if (!item || vaultStreamApiDeleted(item) || !item.stream || !item.e) return;
    if (String(item.s || "0") !== String(seasonNumber)) return;
    var ep = Number(item.e);
    if (!grouped[ep]) grouped[ep] = { number: ep, title: item.eTitle || item.title || "" };
  });
  return Object.keys(grouped).map(Number).sort(function (a, b) { return a - b; }).map(function (ep) {
    var label = vaultText(grouped[ep].title);
    var title = "S" + ("0" + seasonNumber).slice(-2) + " E" + ("0" + ep).slice(-2) + (label ? " · " + label : "");
    return { id: "streamapi-episode:" + provider.id + ":" + encodeURIComponent(id) + ":" + seasonNumber + ":" + ep,
      title: title, type: "video", subtitle: provider.name };
  });
}

// --- Netzkino & Internet Archive ---
function vaultNetzkinoKey(value) {
  return typeof value === "string" && value.length <= 250 && value.split("/").every(function (segment) {
    return segment && segment !== "." && segment !== ".." && !/[\\?#\x00-\x1f\x7f]/.test(segment);
  });
}

function vaultNetzkinoPosts(path) {
  var response = http.getJson(VAULT_NETZKINO_API + path);
  var items = [];
  var used = Object.create(null);
  (response && response.posts || []).slice(0, 50).forEach(function (post) {
    var fields = post && post.custom_fields || {};
    var key = (fields.Streaming || [])[0];
    if (!vaultNetzkinoKey(key) || !post.title || fields.drm === true || fields.drm === "true" || used[key]) return;
    var expires = Date.parse(fields.licenseEnd);
    if (!isNaN(expires) && expires < Date.now()) return;
    used[key] = true;
    items.push({ id: "netzkino:" + key, title: vaultText(post.title), type: "video",
      subtitle: "Netzkino", poster: media.url(post.thumbnail),
      description: post.content ? vaultText(post.content) : null });
  });
  return items;
}

function vaultArchiveSearchUrl(query) {
  var q = query
    ? 'mediatype:movies AND title:"' + query.replace(/["\\]/g, " ") + '"'
    : "mediatype:movies AND collection:feature_films";
  return "https://archive.org/advancedsearch.php?q=" + encodeURIComponent(q) +
    "&sort%5B%5D=downloads+desc&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=description&fl%5B%5D=year&rows=24&page=1&output=json";
}

function vaultArchiveItems(response) {
  var docs = response && response.response && response.response.docs;
  if (!Array.isArray(docs)) return [];
  return docs.slice(0, 24).filter(function (record) {
    return record && /^[a-z0-9_][a-z0-9._-]{0,159}$/i.test(record.identifier || "") && record.title;
  }).map(function (record) {
    return { id: "archive:" + record.identifier, title: vaultText(record.title), type: "video",
      subtitle: record.year ? "Internet Archive · " + record.year : "Internet Archive",
      thumbnail: "https://archive.org/services/img/" + record.identifier,
      description: vaultText(record.description || "") || null };
  });
}

// --- Detail- und Episodenseiten ---
function vaultEpisodeStreams(provider, pageUrl) {
  var html = http.get(pageUrl, { "User-Agent": VAULT_UA, Referer: "https://" + provider.host + "/" });
  var streams = vaultResolveHtmlStreams(html, pageUrl);
  var seen = Object.create(null);
  streams.forEach(function (stream) { seen[stream.url] = true; });

  function addStream(stream, title) {
    if (stream && stream.url && !seen[stream.url] && streams.length < 6) {
      stream.title = title;
      seen[stream.url] = true;
      streams.push(stream);
    }
  }

  function appendCandidates(candidates, baseUrl) {
    candidates.sort(function (a, b) {
      function rank(c) {
        var langScore = c.lang === "1" ? 0 : c.lang ? 2 : 0;
        var hostScore = /voe|playmate|devideosrc|moflix-stream|kinoger\.be/i.test(c.url + " " + c.title) ? 0 : 1;
        return hostScore + langScore;
      }
      return rank(a) - rank(b);
    });
    for (var i = 0; i < candidates.length && streams.length < 4; i++) {
      var entry = candidates[i];
      vaultExternalPageStreams(entry.url, baseUrl, entry.title).forEach(function (s) { addStream(s, entry.title); });
      if (streams.length) break;
    }
  }

  var embeds = [];
  var iframe = /(?:<iframe\b[^>]*\bsrc|\bdata-link)\s*=\s*(["'])(.*?)\1/gi;
  var found;
  while ((found = iframe.exec(html)) && embeds.length < 16) {
    var embedUrl = media.url(found[2], pageUrl);
    if (!embedUrl || /recaptcha|doubleclick|adsystem|youtube\.com|youtu\.be|\/embed\/download\//i.test(embedUrl)) continue;
    embeds.push({ url: embedUrl, title: provider.name, lang: "" });
  }
  var hosterLinks = /<a\b[^>]*href=(["'])(https?:\/\/(?:voe\.sx|playmate\.to)\/[^"']+)\1[^>]*>/gi;
  while ((found = hosterLinks.exec(html)) && embeds.length < 16) {
    var directHost = media.url(found[2], pageUrl);
    if (directHost) embeds.push({ url: directHost, title: provider.name + " · VOE", lang: "" });
  }
  appendCandidates(embeds, pageUrl);
  if (streams.length) return streams;

  var buttons = /<(?:button|a)\b(?=[^>]*\bdata-link-id=["'][^"']+["'])[^>]*>/gi;
  var buttonCandidates = [];
  var match;
  while ((match = buttons.exec(html)) && buttonCandidates.length < 24) {
    var tag = match[0];
    var play = media.attr(tag, "data-play-url") || media.attr(tag, "data-link-target");
    var target = media.url(play, pageUrl);
    if (!target) continue;
    var hostName = vaultText(media.attr(tag, "data-provider-name") || media.attr(tag, "title") || "Quelle");
    var langLabel = vaultText(media.attr(tag, "data-language-label") || "");
    var langId = media.attr(tag, "data-language-id") || "";
    buttonCandidates.push({ url: target, title: langLabel ? hostName + " · " + langLabel : hostName, lang: langId });
  }
  appendCandidates(buttonCandidates, pageUrl);
  return streams;
}

var plugin = {
  home: function () {
    return [
      { title: "xVAULT · Filme", items: VAULT_PROVIDERS.filter(function (p) { return p.kind !== "series"; }).map(function (p) {
        return { id: "source:movie:" + p.id, title: p.name, type: "folder", subtitle: "Filme durchsuchen" };
      }) },
      { title: "xVAULT · Serien", items: VAULT_PROVIDERS.filter(function (p) { return p.kind !== "movie"; }).map(function (p) {
        return { id: "source:series:" + p.id, title: p.name, type: "folder", subtitle: "Serien durchsuchen" };
      }) }
    ];
  },
  browse: function (id) {
    var moflixTitle = /^moflix-title:(.+)$/.exec(id);
    if (moflixTitle) {
      var titleId = decodeURIComponent(moflixTitle[1]);
      var titleData = vaultMoflixJson("/api/v1/titles/" + encodeURIComponent(titleId) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits");
      var title = titleData && titleData.title || {};
      return (title.seasons || []).slice(0, 60).map(function (season, index) {
        var number = Number(season.season_number || season.number || index + 1);
        return { id: "moflix-season:" + encodeURIComponent(titleId) + ":" + number,
          title: vaultText(season.name || season.title || "Staffel " + number), type: "folder", subtitle: "MoFlix" };
      });
    }
    var moflixSeason = /^moflix-season:([^:]+):(\d+)$/.exec(id);
    if (moflixSeason) return vaultMoflixEpisodes(decodeURIComponent(moflixSeason[1]), Number(moflixSeason[2]));

    var apiSeries = /^streamapi-series:([a-z0-9-]+):(.+)$/.exec(id);
    if (apiSeries) return vaultStreamApiSeasons(vaultProvider(apiSeries[1]), decodeURIComponent(apiSeries[2]));
    var apiSeason = /^streamapi-season:([a-z0-9-]+):([^:]+):(\d+)$/.exec(id);
    if (apiSeason) return vaultStreamApiEpisodes(vaultProvider(apiSeason[1]), decodeURIComponent(apiSeason[2]), Number(apiSeason[3]));

    var bstoSeason = /^bsto-season:(.+)$/.exec(id);
    if (bstoSeason) {
      var bstoProvider = vaultProvider("bsto");
      var bstoSeasonUrl = bstoProvider && vaultPageUrl(bstoProvider, decodeURIComponent(bstoSeason[1]));
      if (!bstoSeasonUrl) return [];
      return vaultBstoEpisodes(bstoProvider, http.get(bstoSeasonUrl, { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" }));
    }

    var source = /^source:(movie|series):([a-z0-9-]+)$/.exec(id);
    if (source) {
      var sourceProvider = vaultProvider(source[2]);
      if (!sourceProvider) return [];
      var wantsSeries = source[1] === "series";
      if (sourceProvider.special === "moflix") return vaultMoflixChannel(wantsSeries ? "series" : "movies");
      if (sourceProvider.special === "netzkino") return vaultNetzkinoPosts("/categories/highlights-frontpage.json?d=www&l=de-DE");
      if (sourceProvider.special === "archive") return vaultArchiveItems(http.getJson(vaultArchiveSearchUrl("")));
      if (sourceProvider.special === "streamapi") {
        var browseType = wantsSeries ? "tv" : "movie";
        var browseRes = http.getJson("https://" + sourceProvider.host + "/data/browse/?lang=2&type=" + browseType + "&order_by=trending&page=1", vaultStreamApiHeaders(sourceProvider));
        return vaultStreamApiItems(sourceProvider, browseRes, wantsSeries);
      }
      if (sourceProvider.special === "sto") {
        var stoHtml = http.get("https://" + sourceProvider.host + (sourceProvider.catalog || "/"), { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
        return vaultStoCatalogItems(sourceProvider, stoHtml);
      }
      if (sourceProvider.special === "bsto") {
        var bstoCatalog = http.get("https://" + sourceProvider.host + "/andere-serien", { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
        return vaultBstoSeriesItems(sourceProvider, bstoCatalog, "");
      }
      var listPath = wantsSeries ? (sourceProvider.seriesPath || "/") : (sourceProvider.moviePath || "/");
      var sourceHtml = http.get("https://" + sourceProvider.host + listPath, { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
      return vaultHtmlItems(sourceProvider, sourceHtml, "", wantsSeries);
    }

    var search = /^(search|folder):([a-z0-9-]+):(.+)$/.exec(id);
    if (search) {
      var provider = vaultProvider(search[2]);
      if (!provider) return [];
      var requested = decodeURIComponent(search[3]);
      if (search[1] === "search") {
        if (provider.special === "moflix") {
          var mfRes = vaultMoflixJson("/api/v1/search/" + encodeURIComponent(requested) + "?query=" + encodeURIComponent(requested) + "&limit=20");
          return vaultMoflixResults(mfRes && (mfRes.results || mfRes.data) || []);
        }
        if (provider.special === "netzkino") return vaultNetzkinoPosts("/search?q=" + encodeURIComponent(requested) + "&d=www&l=de-DE");
        if (provider.special === "archive") return vaultArchiveItems(http.getJson(vaultArchiveSearchUrl(requested)));
        if (provider.special === "streamapi") {
          var searchRes = http.getJson("https://" + provider.host + "/data/search/?lang=2&keyword=" + encodeURIComponent(requested), vaultStreamApiHeaders(provider));
          return vaultStreamApiItems(provider, searchRes);
        }
        if (provider.special === "sto") {
          var suggestUrl = "https://" + provider.host + provider.search.replace(/\{q\}/g, encodeURIComponent(requested));
          var suggest = http.getJson(suggestUrl, { "User-Agent": VAULT_UA, Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest" });
          return vaultStoSuggestItems(suggest, provider);
        }
        if (provider.special === "bsto") {
          var bstoSearch = http.get("https://" + provider.host + "/andere-serien", { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
          return vaultBstoSeriesItems(provider, bstoSearch, requested);
        }
        if (provider.dleSearch) {
          var dleHtml = http.sessionPost("https://" + provider.host + "/", { "User-Agent": VAULT_UA, Referer: "https://" + provider.host + "/" },
            { do: "search", subaction: "search", story: requested });
          return vaultHtmlItems(provider, dleHtml, requested, false);
        }
        var searchUrl = "https://" + provider.host + provider.search.replace(/\{q\}/g, encodeURIComponent(requested));
        var searchPage = http.get(searchUrl, { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
        return vaultHtmlItems(provider, searchPage, requested, provider.kind === "series");
      }

      var folderUrl = vaultPageUrl(provider, requested);
      if (!folderUrl) return [];
      var folderHtml = http.get(folderUrl, { "User-Agent": VAULT_UA, "Accept-Language": "de-DE,de;q=0.9" });
      if (provider.special === "bsto") return vaultBstoSeasons(provider, folderHtml);
      if (provider.special === "sto") {
        if (/\/(?:staffel-\d+|filme)\/?$/i.test(folderUrl)) return vaultStoEpisodes(provider, folderHtml, folderUrl);
        return vaultStoSeasons(provider, folderHtml);
      }
      return vaultHtmlItems(provider, folderHtml, "", false);
    }
    return [];
  },
  search: function (query) {
    var text = String(query || "").trim().slice(0, 100);
    if (!text) return [];
    return VAULT_PROVIDERS.map(function (provider) {
      return { id: "search:" + provider.id + ":" + encodeURIComponent(text), title: provider.name + " · «" + text + "»",
        type: "folder", subtitle: provider.kind === "series" ? "Serien" : provider.kind === "movie" ? "Filme" : "Filme und Serien" };
    });
  },
  streams: function (id) {
    var bstoEpisode = /^bsto-episode:(.+)$/.exec(id);
    if (bstoEpisode) {
      var bstoProvider = vaultProvider("bsto");
      var bstoEpisodeUrl = bstoProvider && vaultPageUrl(bstoProvider, decodeURIComponent(bstoEpisode[1]));
      return bstoEpisodeUrl ? vaultBstoStreams(bstoProvider, bstoEpisodeUrl) : [];
    }

    if (id.indexOf("moflix-movie:") === 0) return vaultMoflixMovieStreams(decodeURIComponent(id.slice("moflix-movie:".length)));
    var moflixEpisode = /^moflix-episode:([^:]+):(\d+):(\d+)$/.exec(id);
    if (moflixEpisode) return vaultMoflixEpisodeStreams(decodeURIComponent(moflixEpisode[1]), Number(moflixEpisode[2]), Number(moflixEpisode[3]));

    var apiMovie = /^streamapi-movie:([a-z0-9-]+):(.+)$/.exec(id);
    if (apiMovie) {
      var movieProvider = vaultProvider(apiMovie[1]);
      var movieStreams = vaultStreamApiResolveEntries(movieProvider, vaultStreamApiWatch(movieProvider, decodeURIComponent(apiMovie[2])));
      if (!movieStreams.length) throw new Error("Keine direkt abspielbare Quelle für diesen Titel gefunden.");
      return movieStreams;
    }
    var apiEpisode = /^streamapi-episode:([a-z0-9-]+):([^:]+):(\d+):(\d+)$/.exec(id);
    if (apiEpisode) {
      var epProvider = vaultProvider(apiEpisode[1]);
      var entries = vaultStreamApiWatch(epProvider, decodeURIComponent(apiEpisode[2])).filter(function (item) {
        return item && String(item.s || "0") === apiEpisode[3] && String(item.e || "0") === apiEpisode[4];
      });
      var epStreams = vaultStreamApiResolveEntries(epProvider, entries);
      if (!epStreams.length) throw new Error("Keine direkt abspielbare Quelle für diese Folge gefunden.");
      return epStreams;
    }

    if (id.indexOf("netzkino:") === 0) {
      var key = id.slice(9);
      if (!vaultNetzkinoKey(key)) return [];
      return [media.direct(VAULT_NETZKINO_CDN + key.split("/").map(encodeURIComponent).join("/") + ".mp4")].filter(Boolean);
    }

    if (id.indexOf("archive:") === 0) {
      var identifier = id.slice(8);
      if (!/^[a-z0-9_][a-z0-9._-]{0,159}$/i.test(identifier)) return [];
      var item = http.getJson("https://archive.org/metadata/" + encodeURIComponent(identifier));
      var flags = item && item.metadata || {};
      if (!item || item.is_dark === true || flags["access-restricted-item"] === true || flags["access-restricted-item"] === "true") return [];
      var files = (item.files || []).filter(function (file) {
        var size = Number(file.size || 0);
        return typeof file.name === "string" && /\.(mp4|webm)$/i.test(file.name) &&
          !/(sample|trailer|thumb|preview)/i.test(file.name) && size >= 20 * 1024 * 1024 &&
          file.private !== true && file.private !== "true";
      });
      files.sort(function (a, b) {
        function rank(file) { return file.format === "h.264" ? 0 : /\.mp4$/i.test(file.name) ? 1 : 2; }
        return rank(a) - rank(b);
      });
      return files.slice(0, 8).map(function (file) {
        return media.direct("https://archive.org/download/" + encodeURIComponent(identifier) + "/" + encodeURIComponent(file.name));
      }).filter(Boolean);
    }

    var pageMatch = /^(episodepage|watch):([a-z0-9-]+):(.+)$/.exec(id);
    if (!pageMatch) return [];
    var provider = vaultProvider(pageMatch[2]);
    if (!provider) return [];
    var pageUrl = vaultPageUrl(provider, decodeURIComponent(pageMatch[3]));
    if (!pageUrl) return [];
    var streams = vaultEpisodeStreams(provider, pageUrl);
    if (!streams.length) throw new Error("Keine direkt abspielbare Quelle gefunden.");
    return streams;
  }
};
