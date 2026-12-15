# S-Check tanıtım sitesi

S-Check: POS ve Stok Takibi uygulamasının tanıtım sayfası.

- Canlı site: https://sinekvalesii.github.io/scheck/
- Google Play: https://play.google.com/store/apps/details?id=com.scheck.pos

## Yapı

```
index.html          Tek sayfa site
assets/site.css     Stiller
assets/site.js      Kasa demosu ve Google Play bağlantıları
assets/img/         Uygulama ekranları (WebP), ikonlar, paylaşım görseli
assets/video/       30 saniyelik tanıtım videosu
404.html, robots.txt, sitemap.xml, site.webmanifest
```

Derleme adımı yok; dosyalar GitHub Pages ile doğrudan yayınlanır (`main` dalı, kök klasör).

## Reklam takibi

Reklam bağlantısına UTM parametresi ekleyin:

```
https://sinekvalesii.github.io/scheck/?utm_source=instagram&utm_medium=reklam&utm_campaign=aralik
```

Sayfadaki bütün Google Play düğmeleri bu bilgiyi Play Store'a `referrer` olarak aktarır.
Sonuçlar Play Console > Kullanıcı edinme > Edinme raporlarında kaynak bazında görünür.
UTM yoksa kaynak `website` olarak işaretlenir.

---

Geliştiren: M. Selçuk (selcukyus) · selcukyus@outlook.com
