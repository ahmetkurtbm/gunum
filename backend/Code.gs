/**
 * Pusula arka ucu (Google Apps Script). Kendi hesabında çalışır.
 * Burada gizli bilgi yoktur: anahtar kur() ile Script Properties içine yazılır.
 */

var HABER = [
  // [konu, kaynak adı, RSS adresi]
  ['model', 'OpenAI', 'https://openai.com/news/rss.xml'],
  ['model', 'Anthropic haberleri', gNews('Anthropic Claude')],
  ['model', 'Google DeepMind', 'https://deepmind.google/blog/rss.xml'],
  ['haber', 'TechCrunch', 'https://techcrunch.com/category/artificial-intelligence/feed/'],
  ['haber', 'Hugging Face Blog', 'https://huggingface.co/blog/feed.xml'],
  ['haber', 'Google Haberler', gHaber('yapay zeka yeni model')],
  ['sirket', 'Google', 'https://blog.google/technology/ai/rss/'],
  ['sirket', 'NVIDIA', 'https://blogs.nvidia.com/feed/'],
  ['is', 'Google Haberler', gHaber('yazılım sektörü işten çıkarma')],
  ['is', 'Google Haberler', gHaber('yazılımcı işe alım yapay zeka pozisyon')],
  ['is', 'Google Haberler', gHaber('bilişim personeli alımı ilanı')],
  ['is', 'Google News', gNews('tech layoffs')],
  ['is', 'Google News', gNews('most in-demand software developer jobs hiring report')]
];

function gNews(q) {
  return 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:7d') + '&hl=en-US&gl=US&ceid=US:en';
}

function gHaber(q) {
  return 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:7d') + '&hl=tr&gl=TR&ceid=TR:tr';
}

/** İlk kurulumda bir kez çalıştır; anahtarı günlükten kopyala. */
function kur() {
  var key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('KEY', key);
  Logger.log('Gizli anahtar: ' + key);
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || body.key !== key) return yanit({ ok: false, error: 'Anahtar yanlış' });
    if (body.what === 'mail') return yanit({ ok: true, data: mailler() });
    if (body.what === 'feed') return yanit({ ok: true, data: haberler() });
    if (body.what === 'jobs') return yanit({ ok: true, data: okuIsler() });
    if (body.what === 'jobs-save') return yanit({ ok: true, data: yazIsler(body.data) });
    return yanit({ ok: false, error: 'Bilinmeyen istek' });
  } catch (err) {
    console.error(err);
    return yanit({ ok: false, error: 'Sunucu hatası' });
  }
}

function yanit(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Mail (yalnızca okur) ---------- */
function mailler() {
  var onemli = /başvuru|mülakat|sınav|interview|application|teklif|offer|fatura|son ödeme/i;
  return GmailApp.search('in:inbox newer_than:3d -category:promotions -category:social', 0, 20).map(function (t) {
    var msgs = t.getMessages();
    var m = msgs[msgs.length - 1];
    var subject = t.getFirstMessageSubject() || '(konu yok)';
    var from = m.getFrom().replace(/\s*<.*>$/, '').replace(/"/g, '');
    return {
      id: t.getId(),
      from: from,
      subject: subject,
      at: m.getDate().getTime(),
      unread: t.isUnread(),
      important: onemli.test(subject + ' ' + from)
    };
  });
}

/* ---------- Haberler ---------- */
function haberler() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('feed');
  if (hit) return JSON.parse(hit);
  var out = [];
  HABER.forEach(function (k) {
    try {
      out = out.concat(rss(k[0], k[1], k[2]));
    } catch (err) {
      console.warn(k[2] + ': ' + err);
    }
  });
  var gorulen = {};
  out = out.filter(function (i) { return gorulen[i.id] ? false : (gorulen[i.id] = true); });
  out.sort(function (a, b) { return b.at - a.at; });
  var text = JSON.stringify(out);
  if (out.length && text.length < 90000) cache.put('feed', text, 3600);
  return out;
}

function rss(topic, source, url) {
  var xml = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText();
  var channel = XmlService.parse(xml).getRootElement().getChild('channel');
  return channel.getChildren('item').slice(0, 6).map(function (item) {
    var link = item.getChildText('link') || '';
    return {
      id: Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, link)),
      topic: topic,
      title: item.getChildText('title') || '',
      summary: '',
      url: link,
      image: gorsel(item),
      source: source,
      at: new Date(item.getChildText('pubDate')).getTime() || 0
    };
  });
}

function gorsel(item) {
  var raw = XmlService.getRawFormat().format(item);
  var m = raw.match(/(?:media:content|media:thumbnail|enclosure)[^>]*?url="(https:[^"]+\.(?:jpe?g|png|webp)[^"]*)"/i) ||
    raw.match(/(?:&lt;|<)img[^>]*?src=(?:"|&quot;)(https:[^"&]+\.(?:jpe?g|png|webp))/i);
  return m ? m[1].replace(/&amp;/g, '&') : '';
}

/* ---------- İş başvuruları (9 KB sınırı yüzünden parçalı saklanır) ---------- */
function yazIsler(data) {
  if (!data || !Array.isArray(data.jobs)) throw new Error('jobs listesi yok')
  var text = JSON.stringify({ jobs: data.jobs });
  if (Utilities.newBlob(text).getBytes().length > 400000) throw new Error('Liste çok büyük');
  var parts = {};
  var n = 0;
  // 2500 karakter en kötü durumda da 9 KB'lık değer sınırının altında kalır.
  for (var i = 0; i < text.length; n++) {
    var son = Math.min(i + 2500, text.length);
    var c = text.charCodeAt(son - 1);
    if (son < text.length && c >= 0xD800 && c <= 0xDBFF) son--; // emojiyi bölme
    parts['JOBS_' + n] = text.substring(i, son);
    i = son;
  }
  parts.JOBS_N = String(n);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties();
    var eski = Number(props.getProperty('JOBS_N') || 0);
    props.setProperties(parts); // tek seferde: yarım kayıt kalmaz
    for (var k = n; k < eski; k++) props.deleteProperty('JOBS_' + k);
  } finally {
    lock.releaseLock();
  }
  return data.jobs.length;
}

function okuIsler() {
  var all = PropertiesService.getScriptProperties().getProperties(); // tek anlık görüntü
  var n = Number(all.JOBS_N || 0);
  if (!n) return null;
  var text = '';
  for (var i = 0; i < n; i++) text += all['JOBS_' + i];
  return JSON.parse(text);
}
