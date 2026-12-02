// xShip-Inhalte für TV One: Suche, Seriennavigation und Stream-Wiedergabe.
// Kodi-Resolver und Kodi-Benutzeroberfläche werden durch die TV-One-Plugin-API ersetzt.
var SHIP_PROVIDERS = [
  { id: "einschalten", name: "Einschalten", host: "einschalten.in", search: "/search?query={q}", kind: "both" },
  { id: "filmpalast", name: "Filmpalast", host: "filmpalast.to", search: "/search/title/{q}", kind: "movie" },
  { id: "filmpro", name: "FilmPalast Pro", host: "www.filmpalast.pro", search: "/?story={q}&do=search&subaction=search&titleonly=3", kind: "movie" },
  { id: "hdfilme", name: "HD Filme", host: "www.hdfilme-tv.co", detail: /\/\d+-[^\/]+\.html$/i, search: "/index.php?do=search&subaction=search&story={q}", kind: "movie" },
  { id: "kinoger", name: "Kinoger", host: "kinoger.com", search: "/?s={q}", kind: "movie" },
  { id: "kinokiste", name: "Kinokiste", host: "kinokiste.club", search: "/?do=search&subaction=search&titleonly=3&story={q}", kind: "movie" },
  { id: "kinox", name: "KinoX", host: "kinoz.to", search: "/Search.html?q={q}", kind: "both" },
  { id: "kkiste", name: "KKiste", host: "kkiste-to.com", search: "/?s={q}", kind: "movie" },
  { id: "megakino", name: "Megakino", host: "megakino.live", search: "/?s={q}", kind: "movie" },
  { id: "moflix", name: "MoFlix", host: "moflix-stream.xyz", search: "/api/v1/search/{q}?query={q}&limit=8", kind: "both", json: true },
  { id: "movie2k", name: "Movie2K", host: "movie2k.ch", search: "/data/browse/?lang=2&keyword={q}&year=&rating=&votes=&genre=&country=&cast=&directors=&type=movie&order_by=&page=1", kind: "movie", json: true },
  { id: "movie4k", name: "Movie4K", host: "movie4k-to.cfd", search: "/index.php?story={q}&do=search&subaction=search&titleonly=3", kind: "movie" },
  { id: "netzkino", name: "Netzkino", host: "www.netzkino.de", api: "https://api.netzkino.de.simplecache.net/capi-2.0a", kind: "movie", special: "netzkino" },
  { id: "serienstream", name: "SerienStream", host: "serienstream.to", search: "/suche?term={q}", kind: "series" },
  { id: "streamcloud", name: "Streamcloud", host: "streamcloud.date", search: "/index.php?story={q}&do=search&subaction=search", kind: "both" },
  { id: "aniworld", name: "AniWorld", host: "aniworld.to", search: "/api/search/suggest?term={q}", kind: "series", json: true, special: "aniworld" },
  { id: "vavoo", name: "Vavoo", host: "vavoo.to", kind: "both", special: "vavoo" }
];

function shipProvider(id) {
  for (var i = 0; i < SHIP_PROVIDERS.length; i++) if (SHIP_PROVIDERS[i].id === id) return SHIP_PROVIDERS[i];
  return null;
}

function shipText(value) { return media.text(value).replace(/\u00a0/g, " ").trim(); }

function shipPageUrl(provider, value) {
  var target = media.url(value, "https://" + provider.host + "/");
  if (!target) return null;
  var host = /^https?:\/\/([^/:?#]+)/i.exec(target);
  if (!host || (host[1].toLowerCase() !== provider.host.toLowerCase() && host[1].toLowerCase().slice(-provider.host.length - 1) !== "." + provider.host.toLowerCase())) return null;
  return target;
}

function shipSearchUrl(provider, query) {
  if (provider.special === "netzkino") {
    var extensions = encodeURIComponent(JSON.stringify({ persistedQuery: { version: 1,
      sha256Hash: "e7f141530416887b1faa663dbdd468534c6639e47886e8156686afd9a0f81d76" } }));
    var variables = encodeURIComponent(JSON.stringify({ text: query.toLowerCase() }));
    return "https://data.netzkino.de/netzkino/graphql?extensions=" + extensions + "&variables=" + variables + "&operationName=Search";
  }
  return "https://" + provider.host + provider.search.replace(/\{q\}/g, encodeURIComponent(query));
}

function shipJsonItems(provider, value, query, output) {
  if (!value || output.length >= 40) return;
  if (Array.isArray(value)) {
    value.slice(0, 100).forEach(function (entry) { shipJsonItems(provider, entry, query, output); });
    return;
  }
  if (typeof value !== "object") return;
  var title = shipText(value.title || value.name || value.label || value.series || "");
  var href = value.url || value.link || value.href || value.slug || value.path || "";
  if (title && href) {
    var target = shipPageUrl(provider, href);
    if (target && title.length < 180 && title.toLowerCase().indexOf(query.toLowerCase()) >= 0) {
      var folder = provider.kind === "series";
      output.push({ id: (folder ? "folder:" : "watch:") + provider.id + ":" + encodeURIComponent(target), title: title,
        type: folder ? "folder" : "video", subtitle: provider.name,
        poster: media.url(value.poster || value.image || value.thumbnail, "https://" + provider.host + "/"),
        description: shipText(value.description || value.plot || "") || null });
    }
  }
  Object.keys(value).forEach(function (key) {
    if (output.length < 40 && (Array.isArray(value[key]) || (value[key] && typeof value[key] === "object"))) shipJsonItems(provider, value[key], query, output);
  });
}

function shipAniworldItems(response, provider) {
  var shows = response && (response.shows || response);
  if (!Array.isArray(shows)) return [];
  return shows.slice(0, 40).filter(function (item) { return item && (item.url || item.link) && item.name; }).map(function (item) {
    var target = shipPageUrl(provider, String(item.url || item.link));
    if (!target) return null;
    var path = target.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/anime\/(?:stream\/)?/i, "");
    if (!/^[a-z0-9_-]+\/?$/i.test(path)) return null;
    target = "https://" + provider.host + "/anime/" + path.replace(/\/$/, "");
    return { id: "folder:" + provider.id + ":" + encodeURIComponent(target), title: shipText(item.name),
      type: "folder", subtitle: provider.name, poster: media.url(item.image || item.poster, target),
      description: shipText(item.description || "") || null };
  }).filter(Boolean);
}

function shipHtmlItems(provider, html, query, seriesList) {
  var results = [];
  var seen = Object.create(null);
  var anchors = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  var anchor;
  while ((anchor = anchors.exec(html)) && results.length < 40) {
    var markup = anchor[0];
    var href = media.attr(markup, "href");
    var target = shipPageUrl(provider, href);
    var title = shipText(media.attr(markup, "title") || media.attr(markup, "aria-label") || markup.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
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

function shipMoflixUrl(path) { return "https://moflix-stream.xyz" + path; }

function shipMoflixResults(response) {
  var records = response && (response.results || response.data || []);
  if (!Array.isArray(records)) return [];
  return records.slice(0, 40).filter(function (item) { return item && item.id && (item.name || item.title); })
    .map(function (item) {
      var series = item.is_series === true || String(item.model_type || "").toLowerCase() === "series";
      return { id: (series ? "moflix-title:" : "moflix-movie:") + encodeURIComponent(String(item.id)),
        title: shipText(item.name || item.title || item.original_title), type: series ? "folder" : "video",
        subtitle: "MoFlix" + (item.release_date || item.year ? " · " + String(item.release_date || item.year).slice(0, 4) : ""),
        poster: media.url(item.poster || item.poster_path || item.image, "https://moflix-stream.xyz/"),
        description: shipText(item.overview || item.description || "") || null };
    });
}

function shipMoflixEpisodes(titleId, seasonNumber) {
  var response = http.getJson(shipMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes?perPage=100&query=&page=1"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
  var data = response && response.pagination && response.pagination.data || response && response.episodes || [];
  if (!Array.isArray(data)) return [];
  return data.slice(0, 80).filter(function (episode) { return episode && (episode.episode_number || episode.number); })
    .map(function (episode) {
      var number = Number(episode.episode_number || episode.number);
      return { id: "moflix-episode:" + encodeURIComponent(titleId) + ":" + seasonNumber + ":" + number,
        title: ("S" + ("0" + seasonNumber).slice(-2) + " E" + ("0" + number).slice(-2) + " · " + shipText(episode.name || episode.title || "Folge " + number)),
        type: "video", subtitle: "MoFlix", poster: media.url(episode.still_path || episode.image, "https://moflix-stream.xyz/"),
        description: shipText(episode.overview || episode.description || "") || null };
    });
}

function shipMoflixStreams(videos) {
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
      shipPageStreams(page, url).forEach(function (stream) {
        if (!seen[stream.url] && output.length < 8) { stream.title = title; seen[stream.url] = true; output.push(stream); }
      });
    } catch (error) { log("MoFlix-Quelle nicht erreichbar."); }
  });
  return output;
}

function shipMoflixMovieStreams(titleId) {
  var response = http.getJson(shipMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
  var title = response && response.title || {};
  return shipMoflixStreams(title.videos || []);
}

function shipMoflixEpisodeStreams(titleId, seasonNumber, episodeNumber) {
  var response = http.getJson(shipMoflixUrl("/api/v1/titles/" + encodeURIComponent(titleId) + "/seasons/" + seasonNumber + "/episodes/" + episodeNumber + "?load=videos,compactCredits,primaryVideo"),
    { Accept: "application/json, text/plain, */*", Referer: "https://moflix-stream.xyz/" });
  var episode = response && response.episode || {};
  return shipMoflixStreams(episode.videos || []);
}

function shipMovie2kItems(response) {
  var movies = response && response.movies;
  if (!Array.isArray(movies)) return [];
  return movies.slice(0, 30).filter(function (item) { return item && item.stream && item.title; }).map(function (item) {
    return { id: "movie2k-link:" + encodeURIComponent(item.stream), title: shipText(item.title), type: "video",
      subtitle: "Movie2K" + (item.year ? " · " + item.year : ""), poster: media.url(item.poster || item.image),
      description: shipText(item.description || "") || null };
  });
}

function shipPlaymateStreams(value) {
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

function shipFileLionsStreams(html, pageUrl) {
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

function shipExternalPageStreams(value, referer, label) {
  var url = media.url(value);
  if (!url) return [];
  var playmate = shipPlaymateStreams(url);
  if (playmate.length) return playmate.map(function (stream) { stream.title = label; return stream; });
  var direct = media.direct(url, referer ? { Referer: referer } : {});
  if (direct) { direct.title = label; return [direct]; }
  try {
    var page = http.get(url, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", Referer: referer || "https://tv-one.app/" });
    var streams = shipFileLionsStreams(page, url).concat(shipPageStreams(page, url));
    var iframe = /<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi;
    var match;
    while ((match = iframe.exec(page)) && streams.length < 8) {
      var embed = media.url(match[2], url);
      if (!embed) continue;
      try {
        var embedHtml = http.get(embed, { Referer: url });
        streams = streams.concat(shipPlaymateStreams(embed), shipFileLionsStreams(embedHtml, embed), shipPageStreams(embedHtml, embed));
      } catch (error) { log(label + " Einbettung nicht erreichbar."); }
    }
    return streams.slice(0, 8).map(function (stream) { stream.title = label; return stream; });
  } catch (error) { log(label + "-Quelle nicht erreichbar."); return []; }
}

function shipNetzkinoItems(response) {
  var nodes = response && response.data && response.data.search && response.data.search.nodes;
  if (!Array.isArray(nodes)) return [];
  return nodes.slice(0, 30).filter(function (node) { return node && node.id && (node.title || node.name); })
    .map(function (node) { return { id: "netzkino-item:" + encodeURIComponent(String(node.id)),
      title: shipText(node.title || node.name), type: "video", subtitle: "Netzkino",
      poster: media.url(node.poster || node.image || node.thumbnail), description: shipText(node.description || "") || null }; });
}

function shipNetzkinoStream(id) {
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

function shipVavooTmdbKey() {
  var key = String(settings.get("tmdbApiKey") || "").trim();
  if (!key) throw new Error("Bitte zuerst in den xShip-Einstellungen den TMDb-API-Schlüssel eintragen.");
  return key;
}

function shipVavooTmdbSearch(query) {
  var url = "https://api.themoviedb.org/3/search/multi?api_key=" + encodeURIComponent(shipVavooTmdbKey()) +
    "&language=de-CH&query=" + encodeURIComponent(query) + "&include_adult=false&page=1";
  var response = http.getJson(url, { Accept: "application/json" });
  return (response.results || []).filter(function (item) {
    return item && item.id && (item.media_type === "movie" || item.media_type === "tv") && (item.title || item.name);
  }).slice(0, 30).map(function (item) {
    var series = item.media_type === "tv";
    var title = shipText(item.title || item.name);
    var year = String(item.release_date || item.first_air_date || "").slice(0, 4);
    var image = item.poster_path ? "https://image.tmdb.org/t/p/w500" + item.poster_path : null;
    return { id: (series ? "vavoo-series:" : "vavoo-movie:") + item.id + ":" + encodeURIComponent(title),
      title: title, type: series ? "folder" : "video", subtitle: "Vavoo · TMDb" + (year ? " · " + year : ""),
      poster: image, description: shipText(item.overview || "") || null };
  });
}

function shipVavooSeasons(tmdbId, title) {
  var response = http.getJson("https://api.themoviedb.org/3/tv/" + tmdbId + "?api_key=" + encodeURIComponent(shipVavooTmdbKey()) + "&language=de-CH",
    { Accept: "application/json" });
  return (response.seasons || []).filter(function (season) { return season && Number(season.season_number) > 0; }).slice(0, 60)
    .map(function (season) {
      var number = Number(season.season_number);
      return { id: "vavoo-season:" + tmdbId + ":" + number + ":" + encodeURIComponent(title),
        title: shipText(season.name || "Staffel " + number), type: "folder", subtitle: "Vavoo" };
    });
}

function shipVavooEpisodes(tmdbId, seasonNumber, title) {
  var response = http.getJson("https://api.themoviedb.org/3/tv/" + tmdbId + "/season/" + seasonNumber + "?api_key=" + encodeURIComponent(shipVavooTmdbKey()) + "&language=de-CH",
    { Accept: "application/json" });
  return (response.episodes || []).slice(0, 100).filter(function (episode) { return episode && episode.episode_number; }).map(function (episode) {
    var number = Number(episode.episode_number);
    var label = shipText(episode.name || "Folge " + number);
    return { id: "vavoo-episode:" + tmdbId + ":" + seasonNumber + ":" + number + ":" + encodeURIComponent(title),
      title: "S" + ("0" + seasonNumber).slice(-2) + " E" + ("0" + number).slice(-2) + " · " + label,
      type: "video", subtitle: "Vavoo", poster: episode.still_path ? "https://image.tmdb.org/t/p/w500" + episode.still_path : null,
      description: shipText(episode.overview || "") || null };
  });
}

function shipVavooSignature() {
  var payload = {
    token: "tosFwQCJMS8qrW_AjLoHPQ41646J5dRNha6ZWHnijoYQQQoADQoXYSo7ki7O5-CsgN4CH0uRk6EEoJ0728ar9scCRQW3ZkbfrPfeCXW2VgopSW2FWDqPOoVYIuVPAOnXCZ5g",
    reason: "app-blur", locale: "de", theme: "dark",
    metadata: {
      device: { type: "Handset", brand: "google", model: "Nexus", name: "21081111RG", uniqueId: "d10e5d99ab665233" },
      os: { name: "android", version: "7.1.2", abis: ["arm64-v8a", "armeabi-v7a", "armeabi"], host: "android" },
      app: { platform: "android", version: "3.1.20", buildId: "289515000", engine: "hbc85",
        signatures: ["6e8a975e3cbf07d5de823a760d4c2547f86c1403105020adee5de67ac510999e"], installer: "app.revanced.manager.flutter" },
      version: { package: "tv.vavoo.app", binary: "3.1.20", js: "3.1.20" }
    },
    appFocusTime: 0, playerActive: false, playDuration: 0, devMode: false, hasAddon: true,
    castConnected: false, package: "tv.vavoo.app", version: "3.1.20", process: "app",
    firstAppStart: 1743962904623, lastAppStart: 1743962904623, ipLocation: "", adblockEnabled: true,
    proxy: { supported: ["ss", "openvpn"], engine: "ss", ssVersion: 1, enabled: true, autoServer: true, id: "pl-waw" },
    iap: { supported: false }
  };
  var response = http.postJson("https://www.vavoo.tv/api/app/ping", payload,
    { "User-Agent": "okhttp/4.11.0", Accept: "application/json" });
  if (!response || typeof response.addonSig !== "string" || !response.addonSig) throw new Error("Vavoo hat keine Quellenfreigabe geliefert.");
  return response.addonSig;
}

function shipVavooStreams(tmdbId, title, mediaType, seasonNumber, episodeNumber) {
  var signature = shipVavooSignature();
  var request = { language: "de", region: "AT", type: mediaType, ids: { tmdb_id: Number(tmdbId) }, name: title,
    episode: seasonNumber ? { season: seasonNumber, episode: episodeNumber } : {}, clientVersion: "3.0.2" };
  var headers = { "User-Agent": "MediaHubMX/2", "mediahubmx-signature": signature, Accept: "application/json" };
  var mirrors = http.postJson("https://vavoo.to/mediahubmx-source.json", request, headers);
  if (!Array.isArray(mirrors)) mirrors = mirrors && (mirrors.sources || mirrors.data) || [];
  var output = [];
  var seen = Object.create(null);
  mirrors.slice(0, 20).forEach(function (mirror) {
    if (!mirror || !mirror.url || (mirror.languages && (Array.isArray(mirror.languages)
      ? mirror.languages.indexOf("de") < 0 : String(mirror.languages).toLowerCase().indexOf("de") < 0))) return;
    try {
      var resolved = http.postJson("https://vavoo.to/mediahubmx-resolve.json",
        { language: "de", region: "AT", url: mirror.url, clientVersion: "3.0.2" }, headers);
      var streamUrl = resolved && resolved.data && resolved.data.url;
      var label = "Vavoo" + (mirror.tag ? " · " + shipText(mirror.tag) : "");
      shipExternalPageStreams(streamUrl, "https://vavoo.to/", label).forEach(function (stream) {
        if (!seen[stream.url] && output.length < 8) { seen[stream.url] = true; output.push(stream); }
      });
    } catch (error) { log("Vavoo-Quelle konnte nicht aufgelöst werden."); }
  });
  return output;
}

function shipPageStreams(html, pageUrl) {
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

function shipEpisodeStreams(provider, pageUrl) {
  var html = http.get(pageUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": "https://" + provider.host + "/" });
  var streams = shipPageStreams(html, pageUrl);
  var seen = Object.create(null);
  streams.forEach(function (stream) { seen[stream.url] = true; });
  function appendEmbeds(document, baseUrl, title) {
    var iframe = /(?:<iframe\b[^>]*\bsrc|\bdata-link)\s*=\s*(["'])(.*?)\1/gi;
    var found;
    while ((found = iframe.exec(document)) && streams.length < 8) {
      var embed = media.url(found[2], baseUrl);
      if (!embed || /recaptcha|doubleclick|adsystem|youtube\.com|youtu\.be/i.test(embed)) continue;
      var resolved = shipPlaymateStreams(embed);
      if (resolved.length) {
        resolved.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
        continue;
      }
      try {
        var embedHtml = http.get(embed, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": baseUrl });
        shipPlaymateStreams(embed).concat(shipFileLionsStreams(embedHtml, embed), shipPageStreams(embedHtml, embed)).forEach(function (stream) {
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
    var title = shipText(media.attr(tag, "data-provider-name") || media.attr(tag, "title") || "Quelle");
    var resolved = shipPlaymateStreams(target);
    resolved.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
    if (resolved.length) continue;
    var direct = media.direct(target, { Referer: pageUrl });
    if (direct && !seen[direct.url]) { direct.title = title; seen[direct.url] = true; streams.push(direct); continue; }
    try {
      var response = http.get(target, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Referer": pageUrl });
      var found = shipFileLionsStreams(response, target).concat(shipPageStreams(response, target));
      found.forEach(function (stream) { if (!seen[stream.url] && streams.length < 8) { stream.title = title; seen[stream.url] = true; streams.push(stream); } });
      appendEmbeds(response, target, title);
    } catch (error) { log(provider.name + "-Quelle " + title + " nicht erreichbar."); }
  }
  return streams;
}

var plugin = {
  home: function () {
    return [
      { title: "xShip · Filme", items: SHIP_PROVIDERS.filter(function (p) { return p.kind !== "series" && p.special !== "vavoo"; }).map(function (p) {
        return { id: "source:movie:" + p.id, title: p.name, type: "folder", subtitle: "Filme suchen" };
      }) },
      { title: "xShip · Serien", items: SHIP_PROVIDERS.filter(function (p) { return p.kind !== "movie" && p.special !== "vavoo"; }).map(function (p) {
        return { id: "source:series:" + p.id, title: p.name, type: "folder", subtitle: "Serien suchen" };
      }) }
    ];
  },
  browse: function (id) {
    var vavooSeries = /^vavoo-series:(\d+):(.+)$/.exec(id);
    if (vavooSeries) return shipVavooSeasons(vavooSeries[1], decodeURIComponent(vavooSeries[2]));
    var vavooSeason = /^vavoo-season:(\d+):(\d+):(.+)$/.exec(id);
    if (vavooSeason) return shipVavooEpisodes(vavooSeason[1], Number(vavooSeason[2]), decodeURIComponent(vavooSeason[3]));
    var moflixTitle = /^moflix-title:(.+)$/.exec(id);
    if (moflixTitle) {
      var titleData = http.getJson(shipMoflixUrl("/api/v1/titles/" + encodeURIComponent(decodeURIComponent(moflixTitle[1])) + "?load=images,genres,productionCountries,keywords,videos,primaryVideo,seasons,compactCredits"), { Accept: "application/json, text/plain, */*" });
      var title = titleData && titleData.title || {};
      return (title.seasons || []).slice(0, 60).map(function (season, index) {
        var number = Number(season.season_number || season.number || index + 1);
        return { id: "moflix-season:" + encodeURIComponent(decodeURIComponent(moflixTitle[1])) + ":" + number,
          title: shipText(season.name || season.title || "Staffel " + number), type: "folder", subtitle: "MoFlix" };
      });
    }
    var moflixSeason = /^moflix-season:([^:]+):(\d+)$/.exec(id);
    if (moflixSeason) return shipMoflixEpisodes(decodeURIComponent(moflixSeason[1]), Number(moflixSeason[2]));
    var source = /^source:(movie|series):([a-z0-9-]+)$/.exec(id);
    if (source) {
      var sourceProvider = shipProvider(source[2]);
      if (!sourceProvider) return [];
      var sourceUrl = "https://" + sourceProvider.host + "/";
      var sourceHtml = http.get(sourceUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One" });
      return shipHtmlItems(sourceProvider, sourceHtml, "", source[1] === "series");
    }
    var search = /^(search|watch|folder):([a-z0-9-]+):(.+)$/.exec(id);
    if (search && search[1] !== "watch") {
      var provider = shipProvider(search[2]);
      if (!provider) return [];
      var requested = decodeURIComponent(search[3]);
      if (provider.special === "vavoo") return shipVavooTmdbSearch(requested);
      var pageUrl = search[1] === "search" ? shipSearchUrl(provider, requested) : shipPageUrl(provider, requested);
      if (!pageUrl) return [];
      if (provider.special === "netzkino") return shipNetzkinoItems(http.getJson(pageUrl));
      if (provider.special === "aniworld") {
        var aniworld = http.getJson(pageUrl, { Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest" });
        return shipAniworldItems(aniworld, provider);
      }
      if (provider.id === "moflix") return shipMoflixResults(http.getJson(pageUrl));
      if (provider.id === "movie2k") return shipMovie2kItems(http.getJson(pageUrl));
      var page = http.get(pageUrl, { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "de-DE,de;q=0.9" });
      if (provider.json) {
        try { var parsed = []; shipJsonItems(provider, JSON.parse(page), requested, parsed); if (parsed.length) return parsed; } catch (error) { log(provider.name + " lieferte kein gültiges JSON."); }
      }
      return shipHtmlItems(provider, page, search[1] === "search" ? requested : "", search[1] === "search" && provider.kind === "series");
    }
    return [];
  },
  search: function (query) {
    var text = String(query || "").trim().slice(0, 100);
    if (!text) return [];
    return SHIP_PROVIDERS.map(function (provider) {
      return { id: "search:" + provider.id + ":" + encodeURIComponent(text), title: provider.name + " · «" + text + "»",
        type: "folder", subtitle: provider.kind === "series" ? "Serien" : provider.kind === "movie" ? "Filme" : "Filme und Serien" };
    });
  },
  streams: function (id) {
    var vavooMovie = /^vavoo-movie:(\d+):(.+)$/.exec(id);
    if (vavooMovie) return shipVavooStreams(vavooMovie[1], decodeURIComponent(vavooMovie[2]), "movie");
    var vavooEpisode = /^vavoo-episode:(\d+):(\d+):(\d+):(.+)$/.exec(id);
    if (vavooEpisode) return shipVavooStreams(vavooEpisode[1], decodeURIComponent(vavooEpisode[4]), "series", Number(vavooEpisode[2]), Number(vavooEpisode[3]));
    if (id.indexOf("movie2k-link:") === 0) return shipExternalPageStreams(decodeURIComponent(id.slice("movie2k-link:".length)), "https://movie2k.ch/", "Movie2K");
    if (id.indexOf("moflix-movie:") === 0) return shipMoflixMovieStreams(decodeURIComponent(id.slice("moflix-movie:".length)));
    var moflixEpisode = /^moflix-episode:([^:]+):(\d+):(\d+)$/.exec(id);
    if (moflixEpisode) return shipMoflixEpisodeStreams(decodeURIComponent(moflixEpisode[1]), Number(moflixEpisode[2]), Number(moflixEpisode[3]));
    var episode = /^episodepage:([a-z0-9-]+):(.+)$/.exec(id);
    if (episode) {
      var episodeProvider = shipProvider(episode[1]);
      var episodeUrl = episodeProvider && shipPageUrl(episodeProvider, decodeURIComponent(episode[2]));
      return episodeUrl ? shipEpisodeStreams(episodeProvider, episodeUrl) : [];
    }
    if (id.indexOf("netzkino-item:") === 0) return shipNetzkinoStream(id);
    if (id.indexOf("netzkino:") === 0) {
      var key = id.slice(9);
      if (!/^[a-z0-9/_-]{1,250}$/i.test(key)) return [];
      return [media.direct("https://pmd.netzkino-seite.netzkino.de/" + key.split("/").map(encodeURIComponent).join("/") + ".mp4")].filter(Boolean);
    }
    var match = /^watch:([a-z0-9-]+):(.+)$/.exec(id);
    if (!match) return [];
    var provider = shipProvider(match[1]);
    if (!provider) return [];
    var pageUrl = shipPageUrl(provider, decodeURIComponent(match[2]));
    if (!pageUrl) return [];
    var streams = shipEpisodeStreams(provider, pageUrl);
    if (!streams.length) throw new Error("Keine direkt abspielbare Quelle gefunden. Externe Kodi-Resolver werden in TV One nicht ausgeführt.");
    return streams;
  }
};
