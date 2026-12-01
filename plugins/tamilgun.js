// TV-One-Anbindung für den TamilGun-Katalog.
// TamilGun hat die direkte Nutzung schriftlich erlaubt (Katalog und Video-Links ohne API,
// Wiedergabe im eigenen Player ohne Werbung) – gültig nur für die App «TV-One».
var TG = "https://tamilgun.now";
var TG_HEADERS = { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "en" };
// Listen auf TamilGun: Anzeigename → Pfad
var TG_LISTS = [
  { id: "latest", title: "Neueste Videos", path: "/movies/", paged: false },
  { id: "hd", title: "HD-Filme", path: "/video-category/hd-movies/", paged: true },
  { id: "dubbed", title: "Synchronisierte Filme", path: "/video-category/dubbed-movies/", paged: true },
  { id: "series", title: "Webserien", path: "/video-category/web-series/", paged: true },
  { id: "malayalam", title: "Malayalam", path: "/video-category/malayalam/", paged: true }
];

function tgImage(src) {
  return src ? media.url(src, TG) : null;
}

// Liest die Kacheln einer Ergebnisseite (Liste oder Suche).
function tgParseResults(html) {
  var items = [];
  var seen = Object.create(null);
  var cards = html.split(/<div class="image-item"/i);
  for (var i = 1; i < cards.length && items.length < 40; i++) {
    var card = cards[i];
    var link = /href="https:\/\/tamilgun\.now\/video\/([a-z0-9][a-z0-9-]{0,120})\/"/i.exec(card);
    if (!link || seen[link[1]]) continue;
    seen[link[1]] = true;
    var title = /<h3 class="item-title">([\s\S]*?)<\/h3>/i.exec(card);
    var image = /<img\b[^>]*>/i.exec(card);
    var year = /<span class="year">(\d{4})<\/span>/i.exec(card);
    var kind = /<span class="category">([\s\S]*?)<\/span>/i.exec(card);
    var name = media.text(title ? title[1] : "");
    if (!name) continue;
    items.push({
      id: "v:" + link[1], title: name, type: "video",
      subtitle: [year ? year[1] : "", kind ? media.text(kind[1]) : ""].filter(String).join(" · ") || "TamilGun",
      poster: image ? tgImage(media.attr(image[0], "src")) : null
    });
  }
  return items;
}

function tgList(id) {
  var match = /^list:([a-z]{1,12}):([1-9]\d?)$/.exec(id);
  if (!match) return [];
  var entry = TG_LISTS.filter(function (list) { return list.id === match[1]; })[0];
  if (!entry) return [];
  var page = Number(match[2]);
  var url = TG + entry.path + (page > 1 ? "page/" + page + "/" : "");
  var items = tgParseResults(http.get(url, TG_HEADERS));
  if (entry.paged && items.length >= 12 && page < 30) {
    items.push({ id: "list:" + entry.id + ":" + (page + 1), title: "Weitere Filme", type: "folder" });
  }
  return items;
}

function tgSlug(id) {
  var match = /^v:([a-z0-9][a-z0-9-]{0,120})$/i.exec(id);
  if (!match) throw new Error("Ungültige TamilGun-ID.");
  return match[1];
}

function tgWatchPage(id) {
  var url = TG + "/video/" + tgSlug(id) + "/";
  return { url: url, html: http.get(url, TG_HEADERS) };
}

function tgMeta(html, property) {
  var tag = new RegExp("<meta\\b[^>]*property=\"" + property + "\"[^>]*>", "i").exec(html);
  return tag ? media.attr(tag[0], "content") : "";
}

var plugin = {
  home: function () {
    return [{ title: "TamilGun", items: TG_LISTS.map(function (list) {
      return { id: "list:" + list.id + ":1", title: list.title, type: "folder", subtitle: "TamilGun" };
    }) }];
  },
  browse: function (id) {
    return tgList(id);
  },
  search: function (query) {
    var text = String(query || "").trim().slice(0, 80);
    return text ? tgParseResults(http.get(TG + "/?s=" + encodeURIComponent(text), TG_HEADERS)) : [];
  },
  details: function (id) {
    var page = tgWatchPage(id);
    var title = media.text(tgMeta(page.html, "og:title")).replace(/\s*-\s*TamilGun\s*$/i, "");
    var plot = /<div class="tmdb-desc">([\s\S]*?)<\/div>/i.exec(page.html);
    var cover = /<div class="tmdb-poster"><img\b[^>]*>/i.exec(page.html);
    var poster = cover ? media.attr(cover[0].replace(/^[\s\S]*<img/i, "<img"), "src") : tgMeta(page.html, "og:image");
    return { item: { id: id, title: title || "TamilGun", type: "video", subtitle: "TamilGun",
      description: plot ? media.text(plot[1]) : media.text(tgMeta(page.html, "og:description")),
      poster: tgImage(poster) } };
  },
  streams: function (id) {
    var page = tgWatchPage(id);
    // Die Seite bettet je Film Player von fremden Hosts ein. Player 1 (/videos/<uuid>) hat eine
    // offene JSON-Schnittstelle mit dem HLS-Link; andere Player werden nur über media.fromPage versucht.
    var embeds = [];
    var re = /<iframe\b[^>]*\bsrc="(https:\/\/[^"]+)"/gi;
    var found;
    while ((found = re.exec(page.html)) && embeds.length < 4) embeds.push(found[1]);
    if (!embeds.length) throw new Error("TamilGun hat für diesen Film keinen Player eingebettet.");
    var streams = [];
    for (var i = 0; i < embeds.length; i++) {
      try {
        var one = /^(https:\/\/[a-z0-9.-]+)\/videos\/([0-9a-f-]{8,40})\/?(?:[?#].*)?$/i.exec(embeds[i]);
        if (one) {
          var info = JSON.parse(http.get(one[1] + "/api/playback/resolve?contentType=video&videoId=" + one[2],
            { Referer: embeds[i], "User-Agent": TG_HEADERS["User-Agent"], Accept: "application/json" }));
          var options = (info && info.playbackOptions) || [];
          for (var k = 0; k < options.length && k < 3; k++) {
            if (options[k].isEmbed || !options[k].sourceUrl) continue;
            var hls = media.direct(options[k].sourceUrl, { Referer: one[1] + "/", "User-Agent": TG_HEADERS["User-Agent"] },
              /\.m3u8/i.test(options[k].sourceUrl) ? "application/x-mpegURL" : undefined);
            if (hls) { hls.preferHighestQuality = true; hls.title = "Player " + (i + 1) + (options.length > 1 ? " · " + options[k].label : ""); streams.push(hls); }
          }
          continue;
        }
        var html = http.get(embeds[i], { Referer: TG + "/", "User-Agent": TG_HEADERS["User-Agent"] });
        var list = media.fromPage(html, embeds[i]);
        if (!list || !list.length) {
          // Ältere Embeds nennen den HLS-Link direkt im Seitentext
          var plain = /https:\/\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*/i.exec(html);
          var direct = plain ? media.direct(plain[0].replace(/&amp;/g, "&"), { Referer: embeds[i], "User-Agent": TG_HEADERS["User-Agent"] }, "application/x-mpegURL") : null;
          list = direct ? [direct] : [];
        }
        for (var j = 0; list && j < list.length; j++) {
          list[j].preferHighestQuality = true;
          list[j].title = "Player " + (i + 1);
          streams.push(list[j]);
        }
      } catch (e) {
        log("TamilGun Player " + (i + 1) + ": " + e);
      }
    }
    if (!streams.length) throw new Error("TamilGun hat für diesen Film keinen abspielbaren Stream geliefert.");
    return streams;
  }
};
