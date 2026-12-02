// xVAULT-Inhalte für TV One: Suche, Seriennavigation und Stream-Wiedergabe.
// Kodi-Resolver und Kodi-Benutzeroberfläche werden durch die TV-One-Plugin-API ersetzt.
var VAULT_PROVIDERS = [
  { id: "animetoast", name: "AnimeToast", host: "www.animetoast.cc", search: "/?s={q}", kind: "series" },
  { id: "aniworld", name: "AniWorld", host: "aniworld.to", search: "/api/search/suggest?term={q}", kind: "series", json: true, special: "aniworld" },
  { id: "bsto", name: "BS.to", host: "burningseries.ac", search: "/andere-serien", kind: "series", special: "bsto" },
  { id: "cineto", name: "Cine.to", host: "cine.to", search: "/?s={q}", kind: "movie" },
  { id: "einschalten", name: "Einschalten", host: "einschalten.in", search: "/search?query={q}", kind: "both" },
  { id: "fhdfilme", name: "FHD Filme", host: "hdfilme.my", search: "/?story={q}&do=search&subaction=search", kind: "movie" },
  { id: "filmfans", name: "Filmfans", host: "filmfans.org", search: "/?s={q}", kind: "movie" },
  { id: "filmo", name: "Filmo", host: "filmo.to", search: "/search?q={q}", kind: "both" },
  { id: "filmpalast", name: "Filmpalast", host: "filmpalast.to", search: "/search/title/{q}", kind: "movie" },
  { id: "filmpro", name: "FilmPalast Pro", host: "filmpalast.mobi", search: "/?story={q}&do=search&subaction=search&titleonly=3", kind: "movie" },
  { id: "hdfilme", name: "HD Filme", host: "www.hdfilme-tv.co", detail: /\/\d+-[^\/]+\.html$/i, search: "/index.php?do=search&subaction=search&story={q}", kind: "movie" },
  { id: "huhu", name: "OHA", host: "oha.to", search: "/?s={q}", kind: "both" },
  { id: "kinoger", name: "Kinoger", host: "kinoger.bar", search: "/?s={q}", kind: "movie" },
  { id: "kinokiste", name: "Kinokiste", host: "kinokiste.club", search: "/?s={q}", kind: "movie" },
  { id: "kinox", name: "KinoX", host: "www12.kinoz.to", search: "/Search.html?q={q}", kind: "both" },
  { id: "kkiste", name: "KKiste", host: "kkiste.eu", search: "/?s={q}", kind: "movie" },
  { id: "megakino", name: "Megakino", host: "megakino30.com", search: "/index.php?do=search&subaction=search&story={q}", kind: "movie" },
  { id: "moflix", name: "MoFlix", host: "moflix-stream.xyz", search: "/api/v1/search/{q}?query={q}&limit=8", kind: "both", json: true },
  { id: "movie2k", name: "Movie2K", host: "movie2k.ch", search: "/data/browse/?lang=2&keyword={q}&year=&rating=&votes=&genre=&country=&cast=&directors=&type=movie&order_by=&page=1", kind: "movie", json: true },
  { id: "movie2k2", name: "Movie2K 2", host: "movie2k.cx", search: "/search?q={q}", kind: "both" },
  { id: "movie4k", name: "Movie4K", host: "movie4k.sx", search: "/data/search/?lang=2&keyword={q}", kind: "both", json: true },
  { id: "internetarchive", name: "Internet Archive", host: "archive.org", kind: "movie", special: "archive" },
  { id: "netzkino", name: "Netzkino", host: "netzkino.de", api: "https://api.netzkino.de.simplecache.net/capi-2.0a", kind: "movie", special: "netzkino" },
  { id: "nox", name: "Nox", host: "nox.to", search: "/api/frontend/search/{q}", kind: "both", json: true },
  { id: "serienfans", name: "Serienfans", host: "serienfans.org", search: "/?s={q}", kind: "series" },
  { id: "serienstream", name: "SerienStream", host: "serienstream.to", search: "/suche?term={q}", kind: "series" },
  { id: "streamcloud", name: "Streamcloud", host: "streamcloud.date", search: "/index.php?story={q}&do=search&subaction=search", kind: "both" },
  { id: "streamcloudforum", name: "Streamcloud Forum", host: "streamcloud.forum", search: "/index.php?do=search&subaction=search&story={q}", kind: "both" },
  { id: "topstreamfilm", name: "Topstreamfilm", host: "www.topstreamfilm.live", search: "/?story={q}&do=search&subaction=search", kind: "movie" },
  { id: "vixstream", name: "Vixstream", host: "vixsrc.to", search: "/?s={q}", kind: "both" }
];

function vaultProvider(id) {
  for (var i = 0; i < VAULT_PROVIDERS.length; i++) if (VAULT_PROVIDERS[i].id === id) return VAULT_PROVIDERS[i];
  return null;
}

function vaultText(value) { return media.text(value).replace(/\u00a0/g, " ").trim(); }

function vaultPageUrl(provider, value) {
  var raw = String(value || "").trim();
  if (!/^(?:https?:)?\/\//i.test(raw) && raw.charAt(0) !== "/") raw = "/" + raw;
  var target = media.url(raw, "https://" + provider.host + "/");
  if (!target) return null;
  var host = /^https?:\/\/([^/:?#]+)/i.exec(target);
  if (!host || (host[1].toLowerCase() !== provider.host.toLowerCase() && host[1].toLowerCase().slice(-provider.host.length - 1) !== "." + provider.host.toLowerCase())) return null;
  return target;
}

function vaultSearchUrl(provider, query) {
  if (provider.special === "netzkino") {
    var extensions = encodeURIComponent(JSON.stringify({ persistedQuery: { version: 1,
      sha256Hash: "e7f141530416887b1faa663dbdd468534c6639e47886e8156686afd9a0f81d76" } }));
    var variables = encodeURIComponent(JSON.stringify({ text: query.toLowerCase() }));
    return "https://data.netzkino.de/netzkino/graphql?extensions=" + extensions + "&variables=" + variables + "&operationName=Search";
  }
  if (provider.special === "archive") return "https://archive.org/advancedsearch.php?q=" + encodeURIComponent('mediatype:movies AND title:"' + query.replace(/["\\]/g, " ") + '"') + "&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=description&fl%5B%5D=year&fl%5B%5D=language&rows=24&page=1&output=json";
  return "https://" + provider.host + provider.search.replace(/\{q\}/g, encodeURIComponent(query));
}

function vaultJsonItems(provider, value, query, output) {
  if (!value || output.length >= 40) return;
  if (Array.isArray(value)) {
    value.slice(0, 100).forEach(function (entry) { vaultJsonItems(provider, entry, query, output); });
    return;
  }
  if (typeof value !== "object") return;
  var title = vaultText(value.title || value.name || value.label || value.series || "");
  var href = value.url || value.link || value.href || value.slug || value.path || "";
  if (title && href) {
    var target = vaultPageUrl(provider, href);
    if (target && title.length < 180 && title.toLowerCase().indexOf(query.toLowerCase()) >= 0) {
      var folder = provider.kind === "series";
      output.push({ id: (folder ? "folder:" : "watch:") + provider.id + ":" + encodeURIComponent(target), title: title,
        type: folder ? "folder" : "video", subtitle: provider.name,
        poster: media.url(value.poster || value.image || value.thumbnail, "https://" + provider.host + "/"),
        description: vaultText(value.description || value.plot || "") || null });
    }
  }
  Object.keys(value).forEach(function (key) {
    if (output.length < 40 && (Array.isArray(value[key]) || (value[key] && typeof value[key] === "object"))) vaultJsonItems(provider, value[key], query, output);
  });
}

function vaultAniworldItems(response, provider) {
  var shows = response && (response.shows || response);
  if (!Array.isArray(shows)) return [];
  return shows.slice(0, 40).filter(function (item) { return item && (item.url || item.link) && item.name; }).map(function (item) {
    var target = vaultPageUrl(provider, String(item.url || item.link));
    if (!target) return null;
    var path = target.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/anime\/(?:stream\/)?/i, "");
    if (!/^[a-z0-9_-]+\/?$/i.test(path)) return null;
    target = "https://" + provider.host + "/anime/" + path.replace(/\/$/, "");
    return { id: "folder:" + provider.id + ":" + encodeURIComponent(target), title: vaultText(item.name),
      type: "folder", subtitle: provider.name, poster: media.url(item.image || item.poster, target),
      description: vaultText(item.description || "") || null };
  }).filter(Boolean);
}

function vaultHtmlItems(provider, html, query, seriesList) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  while ((anchor = anchors.exec(html)) && results.length < 40) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    var target = vaultPageUrl(provider, href);
    var title = vaultText(media.attr(markup, "title") || media.attr(markup, "aria-label") || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
    if (!target || !title || title.length < 2 || title.length > 160 || /^(mehr|details|ansehen|watch|login|anmelden|startseite|weiter|zurück)$/i.test(title)) continue;
    if (title.toLowerCase().indexOf(query.toLowerCase()) < 0 && !/search|result|film|serie|episode|watch/i.test(target.replace(/^https?:\/\/[^/]+/i, ""))) continue;
    if (/\.(?:css|js|png|jpe?g|gif|svg|woff2?)(?:[?#]|$)/i.test(target) || /\/tag\/|\/category\//i.test(target)) continue;
    if (seen[target] || (provider.detail && !provider.detail.test(target.replace(/^https?:\/\/[^/]+/i, "")))) continue;
    seen[target] = true;
    var image = /<img\b[^>]*>/i.exec(markup);
    var poster = image ? media.attr(image[0], "data-src") || media.attr(image[0], "src") : "";
    var path = target.replace(/^https?:\/\/[^/]+/i, "");
    var episodePage = /\/(?:staffel|season)-?\d+\/(?:episode|folge)-?\d+\/?$/i.test(path) || /\/s\d{1,2}e\d{1,2}\/?$/i.test(path);
    var episodic = !episodePage && (!!seriesList || provider.kind === "series" || /staffel|season/i.test(title + " " + target));
    var route = episodePage ? "episodepage:" : episodic ? "folder:" : "watch:";
    results.push({ id: route + provider.id + ":" + encodeURIComponent(target),
      title: title, type: episodic ? "folder" : "video", subtitle: provider.name,
      poster: media.url(poster, target), description: null });
  }
  return results;
}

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

function vaultBstoSeasons(provider, html, seriesUrl) {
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

function vaultBstoEpisodes(provider, html, seasonUrl) {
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
  var html = http.get(episodeUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One",
    Referer: "https://" + provider.host + "/" });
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
  if (!output.length) throw new Error("BS.to schützt die Hoster-Links mit einem reCAPTCHA. Für diese Folge ist keine direkte Wiedergabe möglich – bitte eine andere Quelle (z. B. SerienStream oder AniWorld) verwenden.");
  return output;
}

function vaultNetzkinoItems(response) {
  var nodes = response && response.data && response.data.search && response.data.search.nodes;
  if (!Array.isArray(nodes)) return [];
  return nodes.slice(0, 30).filter(function (node) { return node && node.id && (node.title || node.name); })
    .map(function (node) { return { id: "netzkino-item:" + encodeURIComponent(String(node.id)),
      title: vaultText(node.title || node.name), type: "video", subtitle: "Netzkino",
      poster: media.url(node.poster || node.image || node.thumbnail), description: vaultText(node.description || "") || null }; });
}

function vaultNetzkinoStream(id) {
  var movieId = id.slice("netzkino-item:".length);
  if (!/^[a-z0-9_-]{1,120}$/i.test(movieId)) return [];
  var page = http.get("https://www.netzkino.de/details/" + encodeURIComponent(movieId), { Accept: "text/html" });
  var dataTag = /<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(page);
  if (!dataTag) return [];
  var pageData;
  try { pageData = JSON.parse(dataTag[1]); } catch (error) { return []; }
  var queries = pageData && pageData.props && pageData.props.__dehydratedState && pageData.props.__dehydratedState.queries;
  if (!Array.isArray(queries)) return [];
  var movie = null;
  for (var i = 0; i < queries.length; i++) {
    if (queries[i] && queries[i].queryKey && queries[i].queryKey[0] === "MovieDetails") {
      movie = queries[i].state && queries[i].state.data && queries[i].state.data.data && queries[i].state.data.data.movie;
      break;
    }
  }
  var pmdUrl = movie && movie.videoSource && movie.videoSource.pmdUrl;
  if (typeof pmdUrl !== "string" || !/^[a-z0-9/_-]{1,250}$/i.test(pmdUrl.replace(/^\/+/, ""))) return [];
  return [media.direct("https://pmd.netzkino-seite.netzkino.de/" + pmdUrl.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/"))].filter(Boolean);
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
  if (!host || !/(^|\.)(moflix-stream\.click|kinoger\.be|kinoger\.embed4me\.vip|kinoger\.seekplays\.pro|moflix\.upns\.xyz|moflix\.rpmplay\.xyz)$/i.test(host[1])) return [];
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

function vaultEpisodeStreams(provider, pageUrl) {
  var html = http.get(pageUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": "https://" + provider.host + "/" });
  var streams = vaultPageStreams(html, pageUrl);
  var seen = Object.create(null);
  streams.forEach(function (stream) { seen[stream.url] = true; });
  function appendEmbeds(document, baseUrl, title) {
    var iframe = /(?:<iframe\b[^>]*\bsrc|\bdata-link)\s*=\s*(["'])(.*?)\1/gi;
    var found;
    while ((found = iframe.exec(document)) && streams.length < 8) {
      var embed = media.url(found[2], baseUrl);
      if (!embed || /recaptcha|doubleclick|adsystem|youtube\.com|youtu\.be/i.test(embed)) continue;
      var resolved = vaultPlaymateStreams(embed);
      if (resolved.length) {
        resolved.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
        continue;
      }
      try {
        var embedHtml = http.get(embed, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": baseUrl });
        vaultPlaymateStreams(embed).concat(vaultFileLionsStreams(embedHtml, embed), vaultPageStreams(embedHtml, embed)).forEach(function (stream) {
          if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); }
        });
      } catch (error) { log(provider.name + "-Einbettung nicht erreichbar."); }
    }
  }
  appendEmbeds(html, pageUrl, "Quelle");
  var buttons = /<(?:button|a)\b(?=[^>]*\bdata-link-id=["'][^"']+["'])[^>]*>/gi;
  var match;
  while ((match = buttons.exec(html)) && streams.length < 8) {
    var tag = match[0];
    var play = media.attr(tag, "data-play-url") || media.attr(tag, "data-link-target");
    if (!play) continue;
    var target = media.url(play, pageUrl);
    if (!target) continue;
    var title = vaultText(media.attr(tag, "data-provider-name") || media.attr(tag, "title") || "Quelle");
    var resolved = vaultPlaymateStreams(target);
    resolved.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
    if (resolved.length) continue;
    var direct = media.direct(target, { Referer: pageUrl });
    if (direct && !seen[direct.url]) { direct.title = title; seen[direct.url] = true; streams.push(direct); continue; }
    try {
      var response = http.get(target, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": pageUrl });
      var found = vaultFileLionsStreams(response, target).concat(vaultPageStreams(response, target));
      found.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
      appendEmbeds(response, target, title);
    } catch (error) { log(provider.name + "-Quelle " + title + " nicht erreichbar."); }
  }
  return streams;
}

function vaultMoflixUrl(path) { return "https://moflix-stream.xyz" + path; }

function vaultMoflixResults(response) {
  var records = response && (response.results || response.data || []);
  if (!Array.isArray(records)) return [];
  return records.slice(0, 40).filter(function (item) { return item && item.id && (item.name || item.title); })
    .map(function (item) {
      var series = item.is_series === true || String(item.model_type || "").toLowerCase() === "series";
      return { id: (series ? "moflix-title:" : "moflix-movie:") + encodeURIComponent(String(item.id)),
        title: vaultText(item.name || item.title || item.original_title), type: series ? "folder" : "video",
        subtitle: "MoFlix" + (item.release_date || item.year ? " · " + String(item.release_date || item.year).slice(0, 4) : ""),
        poster: media.url(item.poster || item.poster_path || item.image, "https://moflix-stream.xyz/"),
        description: vaultText(item.overview || item.description || "") || null };
    });
}

function vaultMoflixEpisodes(titleId, seasonNumber) {
  var response = http.getJson(vaultMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes?perPage=100&query=&page=1"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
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
  (videos || []).forEach(function (video) {
    if (output.length >= 8 || !video || typeof video.src !== "string" || /youtube\.com|youtu\.be/i.test(video.src)) return;
    var url = media.url(video.src);
    if (!url) return;
    var title = [video.quality, video.language, video.name].filter(Boolean).join(" · ") || "MoFlix";
    var direct = media.direct(url, { Referer: "https://moflix-stream.xyz/" }, video.type);
    if (direct && !seen[direct.url]) { direct.title = title; seen[direct.url] = true; output.push(direct); return; }
    try {
      var page = http.get(url, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", Referer: "https://moflix-stream.xyz/" });
      vaultPageStreams(page, url).forEach(function (stream) {
        if (!seen[stream.url] && output.length < 8) { stream.title = title; seen[stream.url] = true; output.push(stream); }
      });
    } catch (error) { log("MoFlix-Quelle nicht erreichbar."); }
  });
  return output;
}

function vaultMoflixMovieStreams(titleId) {
  var response = http.getJson(vaultMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
  var title = response && response.title || {};
  return vaultMoflixStreams(title.videos || []);
}

function vaultMoflixEpisodeStreams(titleId, seasonNumber, episodeNumber) {
  var response = http.getJson(vaultMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes/" + episodeNumber + "?load=videos,compactCredits,primaryVideo"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
  var episode = response && response.episode || {};
  return vaultMoflixStreams(episode.videos || []);
}

function vaultNoxItems(response) {
  var items = response && response.result && response.result.media;
  if (!Array.isArray(items)) return [];
  return items.slice(0, 30).filter(function (item) { return item && item.slug && item.title; }).map(function (item) {
    var series = item.type === "series" || item.type === "episode";
    return { id: "nox-item:" + encodeURIComponent(item.slug), title: vaultText(item.title), type: series ? "folder" : "video",
      subtitle: "Nox" + (item.productionyear ? " · " + item.productionyear : ""),
      poster: media.url(item.poster || item.image, "https://nox.to/"), description: vaultText(item.description || "") || null };
  });
}

function vaultNoxReleaseLabel(release) {
  var quality = vaultText(release.video || release.quality || release.resolution || "");
  var language = vaultText(release.audio || release.language || "");
  var name = vaultText(release.name || release.title || "Nox");
  return [name, quality, language].filter(function (value, index, all) { return value && all.indexOf(value) === index; }).join(" · ");
}

function vaultNoxStreams(slug, releaseIndex) {
  var response = http.getJson("https://nox.to/api/frontend/media/" + encodeURIComponent(slug),
    { Accept: "application/json, text/plain, */*", Referer: "https://nox.to/download/Filme/" + encodeURIComponent(slug) });
  var detail = response && (response.result || response) || {};
  var output = [];
  var seen = Object.create(null);
  (detail.releases || []).forEach(function (release, index) {
    if (releaseIndex !== undefined && index !== releaseIndex) return;
    if (output.length >= 8 || release.linkState !== "ready") return;
    var rawLinks = release.links || release.link || release.sources || [];
    var links = Array.isArray(rawLinks) ? rawLinks : [rawLinks];
    links.forEach(function (entry) {
      var value = typeof entry === "string" ? entry : entry && (entry.url || entry.href || entry.link || entry.src);
      var url = media.url(value);
      if (!url) return;
      var title = vaultNoxReleaseLabel(release);
      vaultExternalPageStreams(url, "https://nox.to/", title).forEach(function (stream) {
        if (!seen[stream.url] && output.length < 8) { stream.title = title; seen[stream.url] = true; output.push(stream); }
      });
    });
  });
  return output;
}

function vaultMovie2kItems(response) {
  var movies = response && response.movies;
  if (!Array.isArray(movies)) return [];
  return movies.slice(0, 30).filter(function (item) { return item && item.stream && item.title; }).map(function (item) {
    return { id: "movie2k-link:" + encodeURIComponent(item.stream), title: vaultText(item.title), type: "video",
      subtitle: "Movie2K" + (item.year ? " · " + item.year : ""), poster: media.url(item.poster || item.image),
      description: vaultText(item.description || "") || null };
  });
}

function vaultMovie4kDeleted(item) {
  return item.deleted === true || String(item.deleted || "") === "1";
}

function vaultMovie4kSearchItems(response) {
  if (!Array.isArray(response)) return [];
  return response.slice(0, 40).filter(function (item) {
    return item && item._id && item.title && !vaultMovie4kDeleted(item);
  }).map(function (item) {
    var series = String(item.tv || "0") === "1";
    return { id: (series ? "movie4k-series:" : "movie4k-movie:") + encodeURIComponent(String(item._id)),
      title: vaultText(item.title), type: series ? "folder" : "video",
      subtitle: "Movie4K" + (item.year ? " · " + item.year : ""),
      poster: media.url(item.poster || item.image), description: vaultText(item.description || "") || null };
  });
}

function vaultMovie4kWatch(id) {
  if (!/^[a-z0-9_-]{1,120}$/i.test(id)) return [];
  var response = http.getJson("https://movie4k.sx/data/watch/?_id=" + encodeURIComponent(id),
    { Accept: "application/json, text/plain, */*", Referer: "https://movie4k.sx/", Origin: "https://movie4k.sx", "X-Requested-With": "XMLHttpRequest" });
  return response && Array.isArray(response.streams) ? response.streams : [];
}

function vaultMovie4kEpisodes(id, seasonNumber) {
  return vaultMovie4kWatch(id).filter(function (item) {
    if (!item || vaultMovie4kDeleted(item) || !item.stream || !item.e) return false;
    return seasonNumber === undefined || String(item.s || "0") === String(seasonNumber);
  }).map(function (item) {
    var url = String(item.stream).replace(/^https:\/\/\//i, "https://").replace(/^http:\/\/\//i, "http://");
    var number = Number(item.e);
    var season = Number(item.s || 0);
    var title = (season ? "S" + ("0" + season).slice(-2) + " " : "") + "E" + ("0" + number).slice(-2);
    if (item.title) title += " · " + vaultText(item.title);
    return { id: "movie4k-stream:" + encodeURIComponent(url), title: title,
      type: "video", subtitle: "Movie4K" + (item.lang === "2" ? " · Deutsch" : item.lang === "3" ? " · Englisch" : ""),
      description: vaultText(item.release || item.quality || "") || null, season: season };
  });
}

function vaultMovie4kSeasons(id) {
  var episodes = vaultMovie4kEpisodes(id);
  var seasons = Object.create(null);
  episodes.forEach(function (episode) { if (episode.season > 0) seasons[episode.season] = true; });
  var numbers = Object.keys(seasons).map(Number).sort(function (a, b) { return a - b; });
  if (!numbers.length) return episodes.map(function (episode) {
    return { id: episode.id, title: episode.title, type: "video", subtitle: episode.subtitle, description: episode.description };
  });
  return numbers.map(function (number) {
    return { id: "movie4k-season:" + encodeURIComponent(id) + ":" + number,
      title: "Staffel " + number, type: "folder", subtitle: "Movie4K" };
  });
}

function vaultExternalPageStreams(value, referer, label) {
  var url = media.url(value);
  if (!url) return [];
  var playmate = vaultPlaymateStreams(url);
  if (playmate.length) return playmate.map(function (stream) { stream.title = label; return stream; });
  var direct = media.direct(url, referer ? { Referer: referer } : {});
  if (direct) { direct.title = label; return [direct]; }
  try {
    var page = http.get(url, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", Referer: referer || "https://tv-one.app/" });
    var streams = vaultFileLionsStreams(page, url).concat(vaultPageStreams(page, url));
    var iframe = /<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi;
    var match;
    while ((match = iframe.exec(page)) && streams.length < 8) {
      var embed = media.url(match[2], url);
      if (!embed) continue;
      try {
        var embedHtml = http.get(embed, { Referer: url });
        streams = streams.concat(vaultPlaymateStreams(embed), vaultFileLionsStreams(embedHtml, embed), vaultPageStreams(embedHtml, embed));
      } catch (error) { log(label + " Einbettung nicht erreichbar."); }
    }
    return streams.slice(0, 8).map(function (stream) { stream.title = label; return stream; });
  } catch (error) { log(label + "-Quelle nicht erreichbar."); return []; }
}

var plugin = {
  home: function () {
    return [
      { title: "xVAULT · Filme", items: VAULT_PROVIDERS.filter(function (p) { return p.kind !== "series"; }).map(function (p) {
        return { id: "source:movie:" + p.id, title: p.name, type: "folder", subtitle: "Filme suchen" };
      }) },
      { title: "xVAULT · Serien", items: VAULT_PROVIDERS.filter(function (p) { return p.kind !== "movie"; }).map(function (p) {
        return { id: "source:series:" + p.id, title: p.name, type: "folder", subtitle: "Serien suchen" };
      }) }
    ];
  },
  browse: function (id) {
    var moflixTitle = /^moflix-title:(.+)$/.exec(id);
    if (moflixTitle) {
      var titleData = http.getJson(vaultMoflixUrl("/api/v1/titles/" + encodeURIComponent(decodeURIComponent(moflixTitle[1])) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits"), { Accept: "application/json, text/plain, */*" });
      var title = titleData && titleData.title || {};
      return (title.seasons || []).slice(0, 60).map(function (season, index) {
        var number = Number(season.season_number || season.number || index + 1);
        return { id: "moflix-season:" + encodeURIComponent(decodeURIComponent(moflixTitle[1])) + ":" + number,
          title: vaultText(season.name || season.title || "Staffel " + number), type: "folder", subtitle: "MoFlix" };
      });
    }
    var moflixSeason = /^moflix-season:([^:]+):(\d+)$/.exec(id);
    if (moflixSeason) return vaultMoflixEpisodes(decodeURIComponent(moflixSeason[1]), Number(moflixSeason[2]));
    var movie4kSeries = /^movie4k-series:(.+)$/.exec(id);
    if (movie4kSeries) return vaultMovie4kSeasons(decodeURIComponent(movie4kSeries[1]));
    var movie4kSeason = /^movie4k-season:([^:]+):(\d+)$/.exec(id);
    if (movie4kSeason) return vaultMovie4kEpisodes(decodeURIComponent(movie4kSeason[1]), Number(movie4kSeason[2])).map(function (episode) {
      return { id: episode.id, title: episode.title, type: episode.type, subtitle: episode.subtitle, description: episode.description };
    });
    var noxItem = /^nox-item:(.+)$/.exec(id);
    if (noxItem) {
      var noxResponse = http.getJson("https://nox.to/api/frontend/media/" + encodeURIComponent(decodeURIComponent(noxItem[1])), { Accept: "application/json, text/plain, */*", Referer: "https://nox.to/" });
      var releases = noxResponse && noxResponse.result && noxResponse.result.releases || [];
      return releases.filter(function (release) { return release && release.linkState === "ready" && (release.link || release.links || release.sources); }).slice(0, 40)
        .map(function (release, index) { return { id: "nox-release:" + encodeURIComponent(decodeURIComponent(noxItem[1])) + ":" + index,
          title: vaultText(release.name || release.title || "Folge " + (index + 1)), type: "video", subtitle: vaultNoxReleaseLabel(release) }; });
    }
    var noxRelease = /^nox-release:([^:]+):(\d+)$/.exec(id);
    if (noxRelease) return [];
    var bstoSeason = /^bsto-season:(.+)$/.exec(id);
    if (bstoSeason) {
      var bstoSeasonUrl = decodeURIComponent(bstoSeason[1]);
      var bstoProvider = vaultProvider("bsto");
      if (!bstoProvider) return [];
      return vaultBstoEpisodes(bstoProvider, http.get(bstoSeasonUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One" }), bstoSeasonUrl);
    }
    var source = /^source:(movie|series):([a-z0-9-]+)$/.exec(id);
    if (source) {
      var sourceProvider = vaultProvider(source[2]);
      if (!sourceProvider) return [];
      if (sourceProvider.special === "bsto") {
        var bstoCatalog = http.get("https://" + sourceProvider.host + "/andere-serien", { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One" });
        return vaultBstoSeriesItems(sourceProvider, bstoCatalog, "");
      }
      var sourceUrl = "https://" + sourceProvider.host + "/";
      var sourceHtml = http.get(sourceUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One" });
      return vaultHtmlItems(sourceProvider, sourceHtml, "", source[1] === "series");
    }
    var search = /^(search|watch|folder):([a-z0-9-]+):(.+)$/.exec(id);
    if (search && search[1] !== "watch") {
      var provider = vaultProvider(search[2]);
      if (!provider) return [];
      var requested = decodeURIComponent(search[3]);
      var pageUrl = search[1] === "search" ? vaultSearchUrl(provider, requested) : vaultPageUrl(provider, requested);
      if (!pageUrl) return [];
      if (provider.special === "bsto") {
        var bstoHtml = http.get(pageUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "de-DE,de;q=0.9" });
        if (search[1] === "search") return vaultBstoSeriesItems(provider, bstoHtml, requested);
        if (search[1] === "folder") return vaultBstoSeasons(provider, bstoHtml, pageUrl);
      }
      if (provider.special === "netzkino") return vaultNetzkinoItems(http.getJson(pageUrl));
      if (provider.special === "archive") return vaultArchiveItems(http.getJson(pageUrl));
      if (provider.special === "aniworld") {
        var aniworld = http.getJson(pageUrl, { Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest" });
        return vaultAniworldItems(aniworld, provider);
      }
      if (provider.id === "nox") return vaultNoxItems(http.getJson(pageUrl));
      if (provider.id === "moflix") return vaultMoflixResults(http.getJson(pageUrl));
      if (provider.id === "movie2k") return vaultMovie2kItems(http.getJson(pageUrl));
      if (provider.id === "movie4k") return vaultMovie4kSearchItems(http.getJson(pageUrl));
      var page = http.get(pageUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "de-DE,de;q=0.9" });
      if (provider.json) {
        try { var parsed = []; vaultJsonItems(provider, JSON.parse(page), requested, parsed); if (parsed.length) return parsed; } catch (error) { log(provider.name + " lieferte kein gültiges JSON."); }
      }
      return vaultHtmlItems(provider, page, search[1] === "search" ? requested : "", search[1] === "search" && provider.kind === "series");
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
    if (id.indexOf("movie2k-link:") === 0) return vaultExternalPageStreams(decodeURIComponent(id.slice("movie2k-link:".length)), "https://movie2k.ch/", "Movie2K");
    if (id.indexOf("movie4k-stream:") === 0) return vaultExternalPageStreams(decodeURIComponent(id.slice("movie4k-stream:".length)), "https://movie4k.sx/", "Movie4K");
    if (id.indexOf("movie4k-movie:") === 0) {
      var movie4kId = decodeURIComponent(id.slice("movie4k-movie:".length));
      var movie4kOutput = [];
      vaultMovie4kWatch(movie4kId).forEach(function (entry) {
        if (!entry || vaultMovie4kDeleted(entry) || !entry.stream || movie4kOutput.length >= 8) return;
        var url = String(entry.stream).replace(/^https:\/\/\//i, "https://").replace(/^http:\/\/\//i, "http://");
        var label = entry.lang === "2" ? "Deutsch" : entry.lang === "3" ? "Englisch" : "Quelle";
        vaultExternalPageStreams(url, "https://movie4k.sx/", "Movie4K · " + label)
          .forEach(function (stream) { if (movie4kOutput.length < 8) movie4kOutput.push(stream); });
      });
      return movie4kOutput;
    }
    var noxRelease = /^nox-release:([^:]+):(\d+)$/.exec(id);
    if (noxRelease) return vaultNoxStreams(decodeURIComponent(noxRelease[1]), Number(noxRelease[2]));
    if (id.indexOf("nox-item:") === 0) return vaultNoxStreams(decodeURIComponent(id.slice("nox-item:".length)));
    if (id.indexOf("moflix-movie:") === 0) return vaultMoflixMovieStreams(decodeURIComponent(id.slice("moflix-movie:".length)));
    var moflixEpisode = /^moflix-episode:([^:]+):(\d+):(\d+)$/.exec(id);
    if (moflixEpisode) return vaultMoflixEpisodeStreams(decodeURIComponent(moflixEpisode[1]), Number(moflixEpisode[2]), Number(moflixEpisode[3]));
    var episode = /^episodepage:([a-z0-9-]+):(.+)$/.exec(id);
    if (episode) {
      var episodeProvider = vaultProvider(episode[1]);
      var episodeUrl = episodeProvider && vaultPageUrl(episodeProvider, decodeURIComponent(episode[2]));
      return episodeUrl ? vaultEpisodeStreams(episodeProvider, episodeUrl) : [];
    }
    if (id.indexOf("archive:") === 0) {
      var identifier = id.slice(8);
      if (!/^[a-z0-9_][a-z0-9._-]{0,159}$/i.test(identifier)) return [];
      var item = http.getJson("https://archive.org/metadata/" + encodeURIComponent(identifier));
      var flags = item.metadata || {};
      if (item.is_dark === true || flags["access-restricted-item"] === true || flags["access-restricted-item"] === "true") return [];
      var files = (item.files || []).filter(function (file) {
        var size = Number(file.size || 0);
        return typeof file.name === "string" && /\.(mp4|webm)$/i.test(file.name) &&
          !/(sample|trailer|thumb|preview)/i.test(file.name) && size >= 50 * 1024 * 1024 &&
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
    if (id.indexOf("netzkino-item:") === 0) return vaultNetzkinoStream(id);
    if (id.indexOf("netzkino:") === 0) {
      var key = id.slice(9);
      if (!/^[a-z0-9/_-]{1,250}$/i.test(key)) return [];
      return [media.direct("https://pmd.netzkino-seite.netzkino.de/" + key.split("/").map(encodeURIComponent).join("/") + ".mp4")].filter(Boolean);
    }
    var match = /^watch:([a-z0-9-]+):(.+)$/.exec(id);
    if (!match) return [];
    var provider = vaultProvider(match[1]);
    if (!provider) return [];
    var pageUrl = vaultPageUrl(provider, decodeURIComponent(match[2]));
    if (!pageUrl) return [];
    var streams = vaultEpisodeStreams(provider, pageUrl);
    if (!streams.length) throw new Error("Keine direkt abspielbare Quelle gefunden. Externe Kodi-Resolver werden in TV One nicht ausgeführt.");
    return streams;
  }
};
