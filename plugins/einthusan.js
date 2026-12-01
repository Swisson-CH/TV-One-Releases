// TV-One-Anbindung für den Einthusan-Filmkatalog.
// Einthusan hat die direkte Nutzung schriftlich erlaubt (Katalog und Video-URLs ohne API,
// Wiedergabe im eigenen Player ohne Werbung) – gültig nur für die App «TV-One».
var ET = "https://einthusan.tv";
var ET_HEADERS = { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "en" };
var ET_LANGS = { tamil: 1, hindi: 1, telugu: 1, malayalam: 1, kannada: 1, bengali: 1, marathi: 1, punjabi: 1 };
// Listen auf Einthusan: Anzeigename → Abfrage
var ET_LISTS = [
  { id: "recent", title: "Neu hinzugefügt", query: "find=Recent" },
  { id: "staff", title: "Tipps der Redaktion", query: "find=StaffPick" },
  { id: "hits", title: "Regionale Hits", query: "find=RegionalHit" },
  { id: "d2020", title: "Filme der 2020er", query: "decade=2020&find=Decade" },
  { id: "d2010", title: "Filme der 2010er", query: "decade=2010&find=Decade" },
  { id: "d2000", title: "Filme der 2000er", query: "decade=2000&find=Decade" },
  { id: "d1990", title: "Filme der 1990er", query: "decade=1990&find=Decade" },
  { id: "d1980", title: "Filme der 1980er", query: "decade=1980&find=Decade" }
];

function etLang() {
  var value = String(settings.get("lang") || "tamil").toLowerCase();
  return ET_LANGS[value] ? value : "tamil";
}

function etCover(src) {
  return src ? media.url(src, ET) : null;
}

// Liest die Filmkarten einer Ergebnisseite (Liste oder Suche).
function etParseResults(html, lang) {
  var items = [];
  var seen = Object.create(null);
  var cards = html.split(/<li>\s*<div class="block1">/i);
  for (var i = 1; i < cards.length && items.length < 40; i++) {
    var card = cards[i];
    var link = /href="\/movie\/watch\/([A-Za-z0-9]{1,12})\/[^"]*"/i.exec(card);
    if (!link || seen[link[1]]) continue;
    seen[link[1]] = true;
    var title = /<h[23]>([\s\S]*?)<\/h[23]>/i.exec(card);
    var image = /<img\b[^>]*>/i.exec(card);
    var year = /<div class="info"><p>(\d{4})/i.exec(card);
    var plot = /<p class="synopsis">([\s\S]*?)<\/p>/i.exec(card);
    var name = media.text(title ? title[1] : "");
    if (!name) continue;
    items.push({
      id: "movie:" + lang + ":" + link[1], title: name, type: "video",
      subtitle: year ? year[1] : "Einthusan",
      description: plot ? media.text(plot[1]) : "",
      poster: image ? etCover(media.attr(image[0], "src")) : null
    });
  }
  return items;
}

function etResults(query, lang, page) {
  var url = ET + "/movie/results/?lang=" + lang + "&" + query + (page > 1 ? "&page=" + page : "");
  return etParseResults(http.get(url, ET_HEADERS), lang);
}

function etList(id, lang) {
  var match = /^list:([a-z0-9]{1,12}):([1-9]\d?)$/.exec(id);
  if (!match) return [];
  var entry = ET_LISTS.filter(function (list) { return list.id === match[1]; })[0];
  if (!entry) return [];
  var page = Number(match[2]);
  var items = etResults(entry.query, lang, page);
  if (items.length >= 6 && page < 30) {
    items.push({ id: "list:" + entry.id + ":" + (page + 1), title: "Weitere Filme", type: "folder" });
  }
  return items;
}

// Einthusan verschlüsselt die Stream-Links leicht (Base64 mit vertauschten Zeichen).
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function etB64Decode(text) {
  var out = "";
  var bits = 0, value = 0;
  for (var i = 0; i < text.length; i++) {
    var index = B64.indexOf(text.charAt(i));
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

function etB64Encode(text) {
  var out = "";
  for (var i = 0; i < text.length; i += 3) {
    var a = text.charCodeAt(i), b = text.charCodeAt(i + 1), c = text.charCodeAt(i + 2);
    out += B64.charAt(a >> 2) + B64.charAt(((a & 3) << 4) | ((b || 0) >> 4));
    out += i + 1 < text.length ? B64.charAt(((b & 15) << 2) | ((c || 0) >> 6)) : "=";
    out += i + 2 < text.length ? B64.charAt(c & 63) : "=";
  }
  return out;
}

function etDecrypt(value) {
  var text = String(value);
  return JSON.parse(etB64Decode(text.slice(0, 10) + text.slice(text.length - 1) + text.slice(12, text.length - 1)));
}

function etEncrypt(object) {
  var text = etB64Encode(JSON.stringify(object));
  return text.slice(0, 10) + "xy" + text.slice(11) + text.slice(10, 11);
}


function etMovie(id) {
  var movie = /^movie:([a-z]{3,12}):([A-Za-z0-9]{1,12})$/.exec(id);
  if (!movie || !ET_LANGS[movie[1]]) throw new Error("Ungültige Einthusan-Film-ID.");
  return { lang: movie[1], code: movie[2], path: "/movie/watch/" + movie[2] + "/?lang=" + movie[1] };
}

function etWatchPage(id) {
  var movie = etMovie(id);
  var url = ET + movie.path;
  return { url: url, movie: movie, html: http.sessionGet(url, ET_HEADERS) };
}

var plugin = {
  home: function () {
    var lang = etLang();
    return [{ title: "Einthusan", items: ET_LISTS.map(function (list) {
      return { id: "list:" + list.id + ":1", title: list.title, type: "folder", subtitle: lang.charAt(0).toUpperCase() + lang.slice(1) };
    }) }];
  },
  browse: function (id) {
    return etList(id, etLang());
  },
  search: function (query) {
    var text = String(query || "").trim().slice(0, 80);
    return text ? etResults("query=" + encodeURIComponent(text), etLang(), 1) : [];
  },
  details: function (id) {
    var page = etWatchPage(id);
    var player = /<section\b[^>]*id="UIVideoPlayer"[^>]*>/i.exec(page.html);
    var title = player ? media.attr(player[0], "data-content-title") : "";
    var cover = /<img\b[^>]*src="([^"]*moviecovers[^"]*)"/i.exec(page.html);
    return { item: { id: id, title: title || "Einthusan", type: "video", subtitle: "Einthusan",
      poster: cover ? etCover(cover[1]) : null } };
  },
  streams: function (id) {
    var page = etWatchPage(id);
    var player = /<section\b[^>]*id="UIVideoPlayer"[^>]*>/i.exec(page.html);
    var pageId = /<html\b[^>]*data-pageid="([^"]*)"/i.exec(page.html);
    var pings = player ? media.attr(player[0], "data-ejpingables") : "";
    if (!player || !pageId || !pings) {
      throw new Error("Einthusan stellt für diesen Film keinen Player bereit (evtl. gesperrt oder Anmeldung nötig).");
    }
    var token = String(pageId[1]).replace(/&#43;/g, "+");
    // Wie die Website: Ping-Ergebnis melden, Einthusan antwortet mit den echten Stream-Links
    var reply = JSON.parse(http.sessionPost(ET + "/ajax" + page.movie.path, {
      "User-Agent": ET_HEADERS["User-Agent"], Referer: page.url,
      "X-Requested-With": "XMLHttpRequest", Accept: "application/json, text/javascript, */*; q=0.01"
    }, {
      xEvent: "UIVideoPlayer.PingOutcome",
      xJson: JSON.stringify({ EJOutcomes: etEncrypt(etDecrypt(pings)), NativeHLS: true }),
      arcVersion: "12", appVersion: "365", tabID: token + "123", "gorilla.csrf.Token": token
    }));
    var links = reply && reply.Data && reply.Data.EJLinks ? etDecrypt(reply.Data.EJLinks) : null;
    if (!links) throw new Error("Einthusan hat keine Stream-Links geliefert.");
    var headers = { Referer: ET + "/", "User-Agent": ET_HEADERS["User-Agent"] };
    var streams = [];
    var hls = media.direct(links.HLSLink, headers, "application/x-mpegURL");
    var mp4 = media.direct(links.MP4Link, headers, "video/mp4");
    if (hls) { hls.title = "HLS"; streams.push(hls); }
    if (mp4) { mp4.title = "MP4"; streams.push(mp4); }
    if (!streams.length) throw new Error("Einthusan hat für diesen Film keinen abspielbaren Stream geliefert.");
    return streams;
  }
};
