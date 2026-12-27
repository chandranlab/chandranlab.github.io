// Everything interactive on the site: menu, announcement bar, carousels,
// photo lightbox, publication search, share button and contact form.

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};

// ---- Mobile menu ------------------------------------------------------------
const menu = $("#mobile-navigation");
$("#mobile-navigation-label")?.addEventListener("click", (e) => {
  const open = menu.classList.toggle("sqs-mobile-nav-open");
  document.body.classList.toggle("sqs-mobile-nav-open", open);
  e.currentTarget.setAttribute("aria-expanded", open);
});

// ---- Page title: shrink until the longest word fits (small screens) ---------------
const title = $(".page-title");
if (title) {
  const fit = () => {
    for (let size = 64; size > 20; size--) {
      title.style.setProperty("--title-size", `${size}px`);
      if (title.scrollWidth <= title.clientWidth) break;
    }
  };
  fit();
  document.fonts?.ready.then(fit);
  addEventListener("resize", fit);
}

// ---- Announcement bar: stays closed until its text changes --------------------
const bar = $("[data-announcement]");
if (bar) {
  const key = "announcement-closed";
  try {
    if (localStorage.getItem(key) === bar.dataset.announcement) bar.hidden = true;
  } catch {}
  $(".sqs-announcement-bar-close", bar).addEventListener("click", () => {
    bar.hidden = true;
    try {
      localStorage.setItem(key, bar.dataset.announcement);
    } catch {}
  });
}

// ---- Feed carousels -----------------------------------------------------------
for (const feed of $$("[data-carousel]")) {
  const track = $(".summary-item-list", feed);
  const prev = $(".pager-prev", feed);
  const next = $(".pager-next", feed);
  const update = () => {
    prev.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 2;
  };
  const move = (dir) => track.scrollBy({ left: dir * track.clientWidth, behavior: "smooth" });
  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  track.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}

// ---- Videos: load the YouTube player only when someone presses play ------------
document.addEventListener("click", (e) => {
  const poster = e.target.closest("[data-video]");
  if (!poster) return;
  poster.after(
    make("iframe", { src: poster.dataset.video, allow: "autoplay; encrypted-media; picture-in-picture", allowFullscreen: true, title: poster.getAttribute("aria-label") }),
  );
  poster.hidden = true;
});

for (const show of $$("[data-slideshow]")) {
  const slides = $$(".show-slide", show);
  const track = $(".show-strip-track", show);
  const thumbs = $$("button", track);
  let at = 0;
  const go = (n) => {
    const old = slides[at];
    $("iframe", old)?.remove();
    $("[data-video]", old).hidden = false;
    at = (n + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle("is-active", i === at));
    thumbs.forEach((t, i) => t.classList.toggle("is-active", i === at));
    const strip = track.parentElement;
    const most = Math.max(0, track.scrollWidth - strip.clientWidth);
    const t = thumbs[at];
    const x = Math.min(most, Math.max(0, t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2));
    track.style.transform = `translateX(${-x}px)`;
  };
  $(".show-prev", show).addEventListener("click", () => go(at - 1));
  $(".show-next", show).addEventListener("click", () => go(at + 1));
  thumbs.forEach((t, i) => t.addEventListener("click", () => go(i)));
}

// ---- Photo lightbox -------------------------------------------------------------
let box;
function openLightbox(links, start) {
  let at = start;
  const back = document.activeElement;
  const img = make("img", { alt: "" });
  const title = make("div", { className: "lightbox-title" });
  const button = (cls, label, fn) => {
    const b = make("button", { type: "button", className: cls, ariaLabel: label });
    b.addEventListener("click", fn);
    return b;
  };
  const go = (n) => {
    at = (n + links.length) % links.length;
    img.src = links[at].href;
    title.textContent = links[at].dataset.title;
    new Image().src = links[(at + 1) % links.length].href;
  };
  const close = () => {
    box.remove();
    document.removeEventListener("keydown", keys);
    document.documentElement.classList.remove("lightbox-open");
    back?.focus();
  };
  const keys = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") go(at + 1);
    if (e.key === "ArrowLeft") go(at - 1);
  };
  const closer = button("lightbox-close", "Close", close);
  box = make("div", { className: "lightbox", role: "dialog", ariaModal: "true", ariaLabel: "Photo" }, img, title, closer);
  if (links.length > 1) box.append(button("lightbox-prev", "Previous photo", () => go(at - 1)), button("lightbox-next", "Next photo", () => go(at + 1)));
  box.addEventListener("click", (e) => e.target === box && close());
  let x0;
  box.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  box.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
  });
  document.addEventListener("keydown", keys);
  document.documentElement.classList.add("lightbox-open");
  document.body.append(box);
  go(at);
  closer.focus();
}
document.addEventListener("click", (e) => {
  const link = e.target.closest("[data-lightbox]");
  if (!link || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const gallery = link.closest(".sqs-gallery");
  const links = gallery ? $$("[data-lightbox]", gallery) : [link];
  openLightbox(links, links.indexOf(link));
});

// ---- Publication search -----------------------------------------------------------
const root = new URL("../../", document.currentScript?.src ?? $('script[src*="js/site.js"]').src);
let papers;
for (const wrap of $$("[data-search]")) {
  const input = $("input", wrap);
  const results = $(".search-results", wrap);
  const run = async () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (input.value.trim().length < 2) return (results.hidden = true);
    papers ??= fetch(new URL("assets/publications.json", root)).then((r) => r.json());
    const list = await papers;
    if (!input.value.trim()) return;
    const found = list
      .map((p) => {
        const title = p.title.toLowerCase();
        const all = `${title} ${p.summary} ${(p.topics ?? []).join(" ")} ${p.text}`.toLowerCase();
        return words.every((w) => all.includes(w)) ? { p, score: words.filter((w) => title.includes(w)).length } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    results.replaceChildren(
      ...(found.length
        ? found.map(({ p }) => {
            const a = make("a", { className: "search-result", href: p.url }, make("strong", { textContent: p.title }), make("span", { textContent: p.summary }));
            if (p.image) a.prepend(make("img", { src: p.image, alt: "", loading: "lazy" }));
            return a;
          })
        : [make("p", { textContent: "No results found" })]),
    );
    results.hidden = false;
  };
  input.addEventListener("input", run);
  input.addEventListener("focus", run);
  document.addEventListener("click", (e) => !wrap.contains(e.target) && (results.hidden = true));
  wrap.addEventListener("keydown", (e) => e.key === "Escape" && (results.hidden = true));
}

// ---- Share button ---------------------------------------------------------------
for (const b of $$("[data-share]")) {
  b.addEventListener("click", async () => {
    const url = new URL(b.dataset.share.replace(/^\//, ""), root).href;
    if (navigator.share) return navigator.share({ title: b.dataset.title, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    const label = b.lastChild;
    label.textContent = "Link copied";
    setTimeout(() => (label.textContent = "Share"), 2000);
  });
}

// ---- Forms without a form service: open an email with the answers filled in --------
for (const form of $$("form[data-mailto]")) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const answers = [...new FormData(form)].map(([question, answer]) => `${question}: ${answer}`).join("\n\n");
    location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(form.dataset.subject)}&body=${encodeURIComponent(answers)}`;
  });
}
