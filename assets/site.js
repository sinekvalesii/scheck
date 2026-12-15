/* S-Check tanıtım sitesi — selcukyus */
(() => {
  "use strict";

  /* ---------- Üst şerit gölgesi ---------- */
  const top = document.querySelector(".top");
  const onScroll = () => top.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Google Play bağlantıları: reklam kaynağını Play Console'a taşı ----------
     Sayfa ?utm_source=instagram&utm_campaign=aralik gibi açılırsa, bu bilgi
     Play Store'a "referrer" olarak gider ve Play Console > Edinme raporunda görünür. */
  const PLAY = "https://play.google.com/store/apps/details?id=com.scheck.pos";
  const qs = new URLSearchParams(location.search);
  document.querySelectorAll(".js-play").forEach((a) => {
    const ref = new URLSearchParams();
    ref.set("utm_source", qs.get("utm_source") || "website");
    ref.set("utm_medium", qs.get("utm_medium") || "landing");
    if (qs.get("utm_campaign")) ref.set("utm_campaign", qs.get("utm_campaign"));
    ref.set("utm_content", a.dataset.pos || "link");
    a.href = PLAY + "&hl=tr&referrer=" + encodeURIComponent(ref.toString());
    a.rel = "noopener";
  });

  /* ---------- Kasa demosu ---------- */
  const shelf = document.getElementById("shelf");
  if (!shelf) return;

  // Fiyatlar kuruş cinsinden, KDV dahil (uygulamadaki mantıkla aynı)
  const PRODUCTS = [
    { id: "peynir", name: "Beyaz Peynir 500 g", code: "869000010004", price: 16500, vat: 1 },
    { id: "kahve", name: "Filtre Kahve 250 g", code: "869000010001", price: 18900, vat: 1 },
    { id: "cay", name: "Siyah Çay 1 kg", code: "869000010002", price: 21500, vat: 1 },
    { id: "su", name: "Su 1,5 L", code: "869000010005", price: 1250, vat: 1 },
    { id: "deterjan", name: "Bulaşık Deterjanı 750 ml", code: "869000010006", price: 7490, vat: 20 },
    { id: "pil", name: "Pil AA 4'lü", code: "869000010008", price: 8990, vat: 20 },
  ];

  const nf = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = (k) => "₺" + nf.format(k / 100);

  // EAN-13: kontrol hanesi ve çizgiler
  const L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
  const G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
  const R = L.map((s) => s.replace(/./g, (c) => (c === "0" ? "1" : "0")));
  const PAR = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
  const checkDigit = (d12) => {
    let s = 0;
    for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1);
    return (10 - (s % 10)) % 10;
  };
  const ean13 = (d12) => {
    const code = d12 + checkDigit(d12);
    const p = PAR[+code[0]];
    let bits = "101";
    for (let i = 1; i <= 6; i++) bits += (p[i - 1] === "L" ? L : G)[+code[i]];
    bits += "01010";
    for (let i = 7; i <= 12; i++) bits += R[+code[i]];
    bits += "101";
    const guard = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
    let rects = "";
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === "1") rects += `<rect x="${i}" y="0" width="1" height="${guard.has(i) ? 40 : 34}"/>`;
    }
    return { code, svg: `<svg viewBox="0 0 95 40" preserveAspectRatio="none" aria-hidden="true" fill="#17251f">${rects}</svg>` };
  };

  const cart = new Map(); // id -> qty
  let discount = "0";
  let cash = null; // kuruş ya da "exact"
  let receiptNo = 1;
  let done = false;

  PRODUCTS.forEach((p) => {
    const { code, svg } = ean13(p.code);
    p.full = code;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "item";
    b.dataset.id = p.id;
    b.setAttribute("aria-label", `${p.name}, ${tl(p.price)}, sepete ekle`);
    b.innerHTML = `
      <span class="item-name">${p.name}</span>
      ${svg}
      <span class="item-code">${code}</span>
      <span class="item-tag">${tl(p.price)}</span>
      <span class="qty" hidden></span>
      <span class="laser"></span>`;
    b.addEventListener("click", () => add(p, b));
    shelf.appendChild(b);
  });

  let audio;
  const beep = () => {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "square"; o.frequency.value = 2400;
      g.gain.setValueAtTime(0.04, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.09);
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.1);
    } catch (e) { /* ses yoksa sessiz devam */ }
  };

  const linesEl = document.getElementById("r-lines");
  const sumEl = document.getElementById("r-sum");
  const emptyEl = document.getElementById("r-empty");
  const metaEl = document.getElementById("r-meta");
  const stamp = document.getElementById("stamp");
  const completeBtn = document.getElementById("complete");

  function add(p, btn) {
    if (done) newSale();
    cart.set(p.id, (cart.get(p.id) || 0) + 1);
    btn.classList.remove("scan"); void btn.offsetWidth; btn.classList.add("scan");
    beep();
    render(p.id);
  }

  function totals() {
    let sub = 0, vat = 0;
    cart.forEach((q, id) => {
      const p = PRODUCTS.find((x) => x.id === id);
      const line = p.price * q;
      sub += line;
      vat += Math.round((line * p.vat) / (100 + p.vat));
    });
    let disc = 0;
    if (discount === "a20") disc = Math.min(2000, sub);
    if (discount === "p10") disc = Math.round(sub * 0.10);
    const total = sub - disc;
    const vatAfter = sub ? Math.round((vat * total) / sub) : 0;
    const paid = cash === "exact" ? total : cash;
    return { sub, disc, total, vat: vatAfter, paid };
  }

  function pad(n) { return String(n).padStart(2, "0"); }
  function meta() {
    const d = new Date();
    const no = `S${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${String(receiptNo).padStart(4, "0")}`;
    metaEl.textContent = `Fiş no: ${no}\n${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function render(newId) {
    meta();
    linesEl.innerHTML = "";
    cart.forEach((q, id) => {
      const p = PRODUCTS.find((x) => x.id === id);
      const li = document.createElement("li");
      if (id === newId) li.className = "new";
      li.innerHTML = `<span>${p.name}</span><span>${tl(p.price * q)}</span><span class="sub">${q} × ${tl(p.price)}  KDV %${p.vat}</span>`;
      linesEl.appendChild(li);
    });
    // raftaki adet rozetleri
    shelf.querySelectorAll(".item").forEach((b) => {
      const q = cart.get(b.dataset.id) || 0;
      const badge = b.querySelector(".qty");
      badge.hidden = !q; badge.textContent = q;
    });

    emptyEl.hidden = cart.size > 0;
    const mini = document.getElementById("mini");
    if (!cart.size) { sumEl.innerHTML = ""; completeBtn.disabled = true; mini.hidden = true; return; }

    const t = totals();
    let count = 0; cart.forEach((q) => (count += q));
    mini.hidden = false;
    document.getElementById("mini-text").textContent = `Sepette ${count} ürün, toplam ${tl(t.total)}`;
    let html = `<div><span>Ara toplam</span><span>${tl(t.sub)}</span></div>`;
    if (t.disc) html += `<div><span>İndirim</span><span>-${tl(t.disc)}</span></div>`;
    html += `<div class="total"><span>TOPLAM</span><span>${tl(t.total)}</span></div>`;
    html += `<div class="muted"><span>Dahil KDV</span><span>${tl(t.vat)}</span></div>`;
    if (t.paid != null) {
      html += `<div><span>Nakit</span><span>${tl(t.paid)}</span></div>`;
      html += t.paid >= t.total
        ? `<div><span>Para üstü</span><span>${tl(t.paid - t.total)}</span></div>`
        : `<div class="warn"><span>Eksik</span><span>${tl(t.total - t.paid)}</span></div>`;
    }
    sumEl.innerHTML = html;
    completeBtn.disabled = t.paid != null && t.paid < t.total;
  }

  function newSale() {
    if (done) receiptNo++;
    done = false;
    cart.clear();
    stamp.hidden = true;
    completeBtn.textContent = "Satışı tamamla";
    setCash(null);
    render();
  }

  function setCash(v) {
    cash = v;
    document.querySelectorAll("#cash button").forEach((b) => {
      const val = b.dataset.c === "exact" ? "exact" : +b.dataset.c;
      b.setAttribute("aria-pressed", String(val === v));
    });
  }

  document.querySelectorAll("#discount button").forEach((b) =>
    b.addEventListener("click", () => {
      discount = b.dataset.d;
      document.querySelectorAll("#discount button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    })
  );
  document.querySelectorAll("#cash button").forEach((b) =>
    b.addEventListener("click", () => {
      const val = b.dataset.c === "exact" ? "exact" : +b.dataset.c;
      setCash(cash === val ? null : val);
      render();
    })
  );
  completeBtn.addEventListener("click", () => {
    if (done) { newSale(); return; }
    if (!cart.size) return;
    done = true;
    stamp.hidden = false;
    completeBtn.textContent = "Yeni satış";
  });
  document.getElementById("clear").addEventListener("click", () => { done = false; newSale(); });

  render();
})();
