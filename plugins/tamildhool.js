// TV-One-Anbindung für Tamil Dhool (tamilische Serien und Shows).
// Tamil Dhool hat die direkte Nutzung schriftlich erlaubt (Katalog und Video-Links ohne API,
// Wiedergabe im eigenen Player ohne Werbung) – gültig nur für die App «TV-One».
var TD = "https://www.tamildhool.tech";
var TD_HEADERS = { "User-Agent": "Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 TV-One", "Accept-Language": "en" };
// Sender auf Tamil Dhool: Kurzname → Anzeigename
var TD_CHANNELS = [
  { id: "sun-tv", title: "Sun TV", programs: "sun-tv-programs" },
  { id: "vijay-tv", title: "Vijay TV", programs: "vijay-tv-programs" },
  { id: "zee-tamil", title: "Zee Tamil", programs: "zee-tamil-programs" },
  { id: "sony-vizha", title: "Sony Vizha", programs: "sony-vizha-programs" }
];

// Video-Host des «JW Player»: die ID aus dem Player-Link (teamstoday.com/?video=ID) ist zugleich der Ordnername.
var TD_MEDIA = "https://media.vibrantpulselab.com/";
var TD_MEDIA_REFERER = "https://player.vibrantpulselab.com/";

// Pfade kommen nur aus Listen der Seite – streng prüfen, damit nie ein fremder Host entsteht.
var TD_PATH = /^[a-z0-9][a-z0-9\/-]{0,199}$/;

function tdChannel(id) {
  return TD_CHANNELS.filter(function (c) { return c.id === id; })[0] || null;
}

// «https://www.tamildhool.tech/sun-tv/x/» → «sun-tv/x» (null bei fremden Hosts)
function tdPath(href) {
  var m = /^https?:\/\/(?:www\.)?tamildhool\.(?:tech|com)\/([^?#]*)/i.exec(String(href || ""));
  if (!m) return null;
  var path = m[1].replace(/\/+$/, "");
  return TD_PATH.test(path) ? path : null;
}

// Erstes Bild eines Kartenblocks (bevorzugt WebP aus <source>, sonst <img>)
function tdImage(block) {
  var src = /<source\b[^>]*srcset="\s*([^"\s,]+)/i.exec(block);
  if (src && /^https?:/i.test(src[1])) return src[1];
  var img = /<img\b[^>]*>/i.exec(block);
  if (img) {
    var candidates = [media.attr(img[0], "data-src"), media.attr(img[0], "src")];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && /^https?:/i.test(candidates[i])) return candidates[i];
    }
  }
  return null;
}

// «Annam | 01-12-2026 | Sun Tv Serial» → Titel + Untertitel
function tdSplitTitle(full) {
  var parts = full.split(/\s*\|\s*/);
  return { title: parts[0] || full, subtitle: parts.slice(1).join(" · ") || "Tamil Dhool" };
}

// Liest Folgenkarten einer Listen- oder Suchseite.
function tdParseEpisodes(html) {
  var items = [];
  var seen = Object.create(null);
  var cards = html.split(/<article\b[^>]*\bid="post-/i);
  for (var i = 1; i < cards.length && items.length < 40; i++) {
    var card = cards[i].split(/<\/article>/i)[0];
    var link = /<h[23][^>]*class="[^"]*entry-title[^"]*"[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(card);
    if (!link) continue;
    var path = tdPath(link[1]);
    if (!path || seen[path]) continue;
    seen[path] = true;
    var full = media.text(link[2]);
    if (!full) continue;
    var parts = tdSplitTitle(full);
    items.push({ id: "ep:" + path, title: parts.title, type: "video", subtitle: parts.subtitle, thumbnail: tdImage(card) });
  }
  return items;
}

// Liest die Programmkarten (Serien und Shows eines Senders).
function tdParsePrograms(html) {
  var items = [];
  var seen = Object.create(null);
  var re = /<a\b[^>]*class="[^"]*tdh-programme-selection-card[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(html)) !== null && items.length < 200) {
    var path = tdPath(m[1]);
    if (!path || seen[path]) continue;
    seen[path] = true;
    var name = /<span class="tdh-programme-selection-name">([\s\S]*?)<\/span>/i.exec(m[2]);
    var title = media.text(name ? name[1] : "");
    if (!title) continue;
    var show = path.indexOf("-show/") >= 0;
    items.push({ id: "list:" + path + ":1", title: title, type: "folder", subtitle: show ? "Show" : "Serie", thumbnail: tdImage(m[2]) });
  }
  return items;
}

function tdListUrl(path, page) {
  return TD + (path ? "/" + path : "") + "/" + (page > 1 ? "page/" + page + "/" : "");
}

function tdList(id) {
  var match = /^list:([a-z0-9\/-]{0,199}):([1-9]\d{0,2})$/.exec(id);
  if (!match || (match[1] && !TD_PATH.test(match[1]))) return [];
  var page = Number(match[2]);
  var html = http.get(tdListUrl(match[1], page), TD_HEADERS);
  var items = tdParseEpisodes(html);
  if (/class="[^"]*\bnext\b[^"]*page-numbers/i.test(html) || /page-numbers[^"]*\bnext\b/i.test(html)) {
    items.push({ id: "list:" + match[1] + ":" + (page + 1), title: "Weitere Folgen", type: "folder" });
  }
  return items;
}

function tdChannelFolders(channel) {
  return [
    { id: "list:" + channel.id + ":1", title: "Neueste Folgen", type: "folder", subtitle: channel.title },
    { id: "prog:" + channel.id, title: "Alle Programme", type: "folder", subtitle: "Serien und Shows" },
    { id: "list:" + channel.id + "/" + channel.id + "-serial:1", title: "Neueste Serien-Folgen", type: "folder", subtitle: channel.title },
    { id: "list:" + channel.id + "/" + channel.id + "-show:1", title: "Neueste Shows", type: "folder", subtitle: channel.title }
  ];
}

function tdEpisode(id) {
  var m = /^ep:([a-z0-9][a-z0-9\/-]{0,199})$/.exec(id);
  if (!m) throw new Error("Ungültige Tamil-Dhool-Folgen-ID.");
  return { path: m[1], url: TD + "/" + m[1] + "/" };
}

// Alle Player-Links einer Folgenseite: [{ label, url }]
function tdPlayers(html) {
  var players = [];
  var seen = Object.create(null);
  var blocks = html.split(/<figure\b[^>]*td-featured-thumb/i);
  for (var i = 1; i < blocks.length; i++) {
    var block = blocks[i].split(/<\/figure>/i)[0];
    var link = /<a\b[^>]*href="([^"]+)"/i.exec(block);
    if (!link) continue;
    var url = media.text(link[1]);
    if (!/^https:\/\//i.test(url) || seen[url]) continue;
    seen[url] = true;
    var label = /<div class="td-source-label">([\s\S]*?)<\/div>/i.exec(block);
    players.push({ label: media.text(label ? label[1] : "") || "Player", url: url });
  }
  return players;
}

// Sucht in der Player-Seite des Hosters nach echten Stream-Links.
function tdFindStreams(html, pageUrl) {
  var found = [];
  var seen = Object.create(null);
  var clean = String(html).replace(/\\\//g, "/").replace(/&amp;/g, "&");
  var re = /https?:\/\/[^"'\s<>\\]+?\.(m3u8|mp4)(?:\?[^"'\s<>\\]*)?/gi;
  var m;
  while ((m = re.exec(clean)) !== null && found.length < 6) {
    if (seen[m[0]]) continue;
    seen[m[0]] = true;
    found.push({ url: m[0], type: m[1].toLowerCase() === "m3u8" ? "application/x-mpegURL" : "video/mp4" });
  }
  var headers = { Referer: pageUrl, "User-Agent": TD_HEADERS["User-Agent"] };
  var streams = [];
  found.forEach(function (entry) {
    var stream = media.direct(entry.url, headers, entry.type);
    if (stream) streams.push(stream);
  });
  if (!streams.length) streams = media.fromPage(clean, pageUrl);
  return streams;
}

// Direkter Weg: Master-Playlist (720p/480p/360p) liegt unter der Video-ID – braucht nur den Referer des Players.
// Kein Netzwerkaufruf nötig: Fehler aus Host-Funktionen lassen sich im Skript nicht abfangen.
function tdDirectStream(playerUrl) {
  var m = /[?&]video=([0-9a-f]{16})$/i.exec(playerUrl);
  if (!m) return null;
  return media.direct(TD_MEDIA + m[1].toLowerCase() + "/playlist.m3u8",
    { Referer: TD_MEDIA_REFERER, "User-Agent": TD_HEADERS["User-Agent"] }, "application/x-mpegURL");
}

var plugin = {
  home: function () {
    var items = [{ id: "list::1", title: "Neueste Folgen", type: "folder", subtitle: "Alle Sender" }];
    TD_CHANNELS.forEach(function (c) {
      items.push({ id: "chan:" + c.id, title: c.title, type: "folder", subtitle: "Serien und Shows" });
    });
    items.push({ id: "list:news-gossips:1", title: "News & Promos", type: "folder" });
    return [{ title: "Tamil Dhool", items: items }];
  },
  browse: function (id) {
    var channel = /^chan:([a-z-]{1,20})$/.exec(id);
    if (channel) return tdChannel(channel[1]) ? tdChannelFolders(tdChannel(channel[1])) : [];
    var programs = /^prog:([a-z-]{1,20})$/.exec(id);
    if (programs) {
      var c = tdChannel(programs[1]);
      return c ? tdParsePrograms(http.get(TD + "/" + c.programs + "/", TD_HEADERS)) : [];
    }
    return tdList(id);
  },
  search: function (query) {
    var text = String(query || "").trim().slice(0, 80);
    return text ? tdParseEpisodes(http.get(TD + "/?s=" + encodeURIComponent(text), TD_HEADERS)) : [];
  },
  details: function (id) {
    var ep = tdEpisode(id);
    var html = http.get(ep.url, TD_HEADERS);
    var title = /<h1[^>]*class="[^"]*entry-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    var og = /<meta\b[^>]*property="og:image"[^>]*content="([^"]+)"/i.exec(html);
    var parts = tdSplitTitle(media.text(title ? title[1] : ""));
    return { item: { id: id, title: parts.title || "Tamil Dhool", type: "video", subtitle: parts.subtitle,
      thumbnail: og ? og[1] : null } };
  },
  streams: function (id) {
    var ep = tdEpisode(id);
    var players = tdPlayers(http.get(ep.url, TD_HEADERS));
    if (!players.length) throw new Error("Tamil Dhool hat für diese Folge keinen Player geliefert.");
    var streams = [];
    for (var d = 0; d < players.length; d++) {
      var quick = tdDirectStream(players[d].url);
      if (quick) {
        quick.title = players[d].label;
        streams.push(quick);
      }
    }
    if (streams.length) return streams;
    // Ausweg ohne bekannte Video-ID: über die Player-Seiten (Fehler brechen hier ab)
    for (var i = 0; i < players.length; i++) {
      try {
        // Der Hoster prüft den Referer – wie im Browser die Folgenseite angeben.
        var page = http.get(players[i].url, { Referer: ep.url, "User-Agent": TD_HEADERS["User-Agent"] });
        var found = tdFindStreams(page, players[i].url);
        if (!found.length) {
          // Zwischenseite (teamstoday.com → Blog-Seite): das Video steckt in einem Iframe des Players.
          // Es können Werbe-Iframes dabei sein – der Player-Host (embed.php) kommt zuerst, dann alle anderen.
          var frames = [];
          var frameRe = /<iframe\b[^>]*\bsrc=["']([^"']+)["']/gi;
          var fm;
          while ((fm = frameRe.exec(page)) !== null && frames.length < 6) {
            var frameUrl = media.url(media.text(fm[1]), players[i].url);
            if (!frameUrl || !/^https:\/\//i.test(frameUrl)) continue;
            if (/embed\.php|vibrantpulselab/i.test(frameUrl)) frames.unshift(frameUrl); else frames.push(frameUrl);
          }
          for (var k = 0; k < frames.length && !found.length; k++) {
            try {
              found = tdFindStreams(http.get(frames[k], { Referer: players[i].url, "User-Agent": TD_HEADERS["User-Agent"] }), frames[k]);
            } catch (frameError) {
              log("Tamil Dhool: Iframe nicht lesbar: " + frameError);
            }
          }
        }
        found.forEach(function (s) {
          s.title = players[i].label;
          streams.push(s);
        });
      } catch (error) {
        log("Tamil Dhool: Player «" + players[i].label + "» nicht lesbar: " + error);
      }
    }
    if (!streams.length) throw new Error("Tamil Dhool: kein abspielbarer Stream gefunden.");
    return streams;
  }
};
