/**
 * main.js — single-file SPA engine for the Warinthorn Savetamornkul portfolio.
 * =========================================================================
 * No framework, no build step. Native ES module, served over http://.
 *
 * Boot sequence:
 *   1. fetch('data.json')          → all portfolio content (strict JSON)
 *   2. renderApp(#app, data)       → build the ENTIRE DOM from that data:
 *                                    nav · hero · about · projects · artworks ·
 *                                    experience · skills · activities ·
 *                                    certifications · contact · lightbox ·
 *                                    scroll-to-top · footer
 *   3. hydrate + init behaviours   → project filter, project/artwork lightbox,
 *                                    scroll reveal, parallax décor, cursor
 *                                    trail, card tilt, scroll-to-top, nav.
 *
 * index.html is only a shell: <div id="app"></div>. Everything visual lives
 * here or in style.css.
 */

/* =========================================================================
   1. Painted-SVG placeholder generator (graceful image fallback)
   ========================================================================= */
const PALETTE = [
  "#f3dfa0", "#e2a695", "#d7cbe6", "#bdd4bd", "#bcd7e6", "#f0c6a3",
  "#f4b93f", "#ef8a5a", "#d9668f", "#9b8ad1", "#7fb069", "#57a8c9",
];
const WASH = ["#fbfaf7", "#fdf6ec", "#fbf2f5", "#f3f6f0", "#f1f6f8", "#fbf3ea"];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function paintedPlaceholder(seed, label) {
  const h = hashString(seed);
  const c1 = PALETTE[h % PALETTE.length];
  const c2 = PALETTE[(h >> 3) % PALETTE.length];
  const c3 = PALETTE[(h >> 6) % PALETTE.length];
  const wash = WASH[(h >> 2) % WASH.length];
  const cx = 20 + (h % 60);
  const cy = 20 + ((h >> 4) % 60);
  const r = 42 + (h % 34);
  const rot = h % 40;
  return `
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <rect width="200" height="150" fill="${wash}" />
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${c1}" opacity="0.6" />
      <circle cx="${200 - cx}" cy="${150 - cy}" r="${r * 0.7}" fill="${c2}" opacity="0.55" />
      <ellipse cx="${(cx + 90) % 200}" cy="${(cy + 60) % 150}" rx="${r * 0.4}" ry="${r * 0.22}"
        fill="${c3}" opacity="0.6" transform="rotate(${rot} ${(cx + 90) % 200} ${(cy + 60) % 150})" />
      <path d="M0,${100 + (h % 20)} Q 50,${60 + (h % 40)} 100,${100 + (h % 30)} T 200,${90 + (h % 25)} V150 H0 Z" fill="${c2}" opacity="0.32" />
      <circle cx="${(h >> 5) % 200}" cy="${(h >> 7) % 40}" r="5" fill="${c3}" opacity="0.7" />
    </svg>
    <span>${label}</span>
  `;
}

/* =========================================================================
   2. Small helpers
   ========================================================================= */
function escapeAttr(str) {
  return String(str).replace(/"/g, "&quot;");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* Resolve the preview image for a project or artwork:
   1. an explicit `image` path set in data.json, otherwise
   2. the convention path  assets/images/<kind>/<id>.png
   A missing/broken file triggers the <img> "error" handler below, which
   swaps in the seeded painted-SVG placeholder. */
function getImages(item, kind) {
  if (item.images && item.images.length > 0) return item.images;
  if (item.image) return [item.image];
  return [`assets/images/${kind}/${item.id}.png`];
}

// ฟังก์ชันช่วยจัดย่อหน้าข้อความ (เปลี่ยน \n เป็น <br>)
function formatText(str) {
  if (!str) return "";
  return escapeHtml(str).replace(/\n/g, '<br>');
}

// ฟังก์ชันเปิด/ปิดเสียงวิดีโอ
window.toggleMute = function (btn, event) {
  event.stopPropagation();
  const slide = btn.closest('.carousel-slide');
  // เปลี่ยนมาเจาะจงเฉพาะวิดีโอตัวหน้า (ตัวที่ชัด)
  const video = slide.querySelector('.media-fg');
  if (video && video.tagName === 'VIDEO') {
    video.muted = !video.muted;
    btn.querySelector('.icon-muted').style.display = video.muted ? 'block' : 'none';
    btn.querySelector('.icon-unmuted').style.display = video.muted ? 'none' : 'block';
  }
};

function buildCarouselHTML(images, id, label, isZoomable) {
  const createSlide = (src) => {
    const isVideo = src.toLowerCase().endsWith('.mp4');
    const zoomClass = (isZoomable && !isVideo) ? "zoomable" : "";

    if (isVideo) {
      return `
        <div class="carousel-slide ${zoomClass}">
          <!-- วิดีโอพื้นหลัง (เบลอ) -->
          <video class="media-bg" src="${escapeAttr(src)}" autoplay loop muted playsinline aria-hidden="true"></video>
          <!-- วิดีโอหลัก (ชัด) -->
          <video class="media-fg" src="${escapeAttr(src)}" autoplay loop muted playsinline></video>
          <button type="button" class="mute-toggle" aria-label="Toggle sound" onclick="toggleMute(this, event)">
            <svg class="icon-muted" viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>
            <svg class="icon-unmuted" viewBox="0 0 24 24" style="display:none;"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          </button>
        </div>`;
    } else {
      return `
        <div class="carousel-slide ${zoomClass}">
          <!-- รูปพื้นหลัง (เบลอ) -->
          <img class="media-bg" src="${escapeAttr(src)}" aria-hidden="true" />
          <!-- รูปหลัก (ชัด) -->
          <img class="media-fg" src="${escapeAttr(src)}" data-fallback-seed="${escapeAttr(id)}" data-fallback-label="${escapeAttr(label)}" loading="lazy" />
        </div>`;
    }
  };

  if (images.length === 1) return createSlide(images[0]);
  const slides = images.map(createSlide).join("");

  // สร้างโครงสร้างจุด (Dots)
  let dotsHTML = '<div class="carousel-dots">';
  for (let i = 0; i < images.length; i++) {
    dotsHTML += `<button type="button" class="dot ${i === 0 ? 'active' : ''}" aria-label="Go to slide ${i + 1}"></button>`;
  }
  dotsHTML += '</div>';

  return `
    <div class="carousel-container" data-slides="${images.length}">
      <div class="carousel-track">${slides}</div>
      <button type="button" class="carousel-prev" aria-label="Previous image">
        <svg viewBox="0 0 24 24"><path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z"/></svg>
      </button>
      <button type="button" class="carousel-next" aria-label="Next image">
        <svg viewBox="0 0 24 24"><path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/></svg>
      </button>
      ${dotsHTML}
    </div>`;
}

/* Wire every <img data-fallback-seed> inside `root` so a missing image
   is replaced by the painted placeholder instead of a broken-image icon. */
function attachImageFallback(root) {
  root.querySelectorAll("img[data-fallback-seed]").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        const wrapper = img.parentElement;
        if (wrapper) {
          wrapper.innerHTML = paintedPlaceholder(
            img.dataset.fallbackSeed,
            img.dataset.fallbackLabel || ""
          );
        }
      },
      { once: true }
    );
  });
}

/* =========================================================================
   3. Decorative painted marks (purely visual, aria-hidden, no pointer events)
   ========================================================================= */
const DECO = {
  hero: `
    <svg class="deco" data-parallax="14" style="top:16%; left:6%; width:90px;" viewBox="0 0 100 40" aria-hidden="true">
      <path d="M2 20 C 20 2, 40 38, 60 15 S 90 5, 98 22" stroke="#e2a695" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.6"/>
    </svg>
    <svg class="deco" data-parallax="8" style="bottom:20%; left:5%; width:60px;" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="26" fill="none" stroke="#d7cbe6" stroke-width="4" opacity="0.6"/>
    </svg>
    <svg class="deco" data-parallax="10" style="top:10%; right:8%; width:120px;" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="50" fill="none" stroke="#f4b93f" stroke-width="3" stroke-dasharray="3 7" opacity="0.5"/>
    </svg>
    <svg class="deco" data-parallax="12" style="bottom:14%; right:12%; width:70px;" viewBox="0 0 70 70" aria-hidden="true">
      <path d="M35 4 C55 4 66 22 66 35 C66 54 50 66 35 66 C16 66 4 50 4 35 C4 18 18 4 35 4 Z" fill="#9b8ad1" opacity="0.25"/>
    </svg>`,
  work: `
    <svg class="deco" data-parallax="10" style="top:6%; left:-2%; width:70px;" viewBox="0 0 70 70" aria-hidden="true">
      <path d="M35 4 C55 4 66 22 66 35 C66 54 50 66 35 66 C16 66 4 50 4 35 C4 18 18 4 35 4 Z" fill="none" stroke="#d9668f" stroke-width="3" opacity="0.5"/>
    </svg>`,
  creative: `
    <svg class="deco" data-parallax="12" style="top:8%; right:2%; width:80px;" viewBox="0 0 80 40" aria-hidden="true">
      <path d="M2 20 C 15 2, 30 38, 42 15 S 65 5, 78 22" stroke="#f4b93f" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.55"/>
    </svg>`,
  experience: `
    <svg class="deco" data-parallax="9" style="bottom:8%; left:1%; width:56px;" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#7fb069" opacity="0.4"/>
    </svg>`,
  skills: `
    <svg class="deco" data-parallax="11" style="top:5%; right:3%; width:64px;" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="10" width="44" height="44" rx="12" fill="none" stroke="#57a8c9" stroke-width="3" opacity="0.5" transform="rotate(12 32 32)"/>
    </svg>`,
  activities: `
    <svg class="deco" data-parallax="10" style="bottom:6%; right:1%; width:60px;" viewBox="0 0 60 60" aria-hidden="true">
      <path d="M30 4 L34 24 L54 24 L38 36 L44 56 L30 44 L16 56 L22 36 L6 24 L26 24 Z" fill="#ef8a5a" opacity="0.4"/>
    </svg>`,
  certifications: `
    <svg class="deco" data-parallax="9" style="top:4%; left:2%; width:50px;" viewBox="0 0 50 50" aria-hidden="true">
      <circle cx="25" cy="25" r="20" fill="none" stroke="#9b8ad1" stroke-width="3" stroke-dasharray="4 5" opacity="0.55"/>
    </svg>`,
};

/* =========================================================================
   4. Section templates  (pure functions: data → HTML string)
   ========================================================================= */
function navMarkup(data) {
  return `
  <header class="site-nav">
    <a class="brand" href="#hero">Warinthorn S<em>.</em></a>
    <nav aria-label="Primary">
      <ul class="nav-links" id="nav-links">
        ${data.nav
      .map((i) => {
        if (i.subLinks) {
          return `
                <li class="nav-dropdown">
                  <a href="${escapeAttr(i.href)}" style="cursor: default;" onclick="event.preventDefault();">${i.label}</a>
                  <ul class="nav-dropdown-menu">
                    ${i.subLinks.map(sub => `<li><a href="${escapeAttr(sub.href)}">${sub.label}</a></li>`).join("")}
                  </ul>
                </li>
              `;
        }
        return `<li><a href="${escapeAttr(i.href)}">${i.label}</a></li>`;
      })
      .join("")}
      </ul>
    </nav>
    <button class="nav-toggle" type="button" aria-label="Toggle menu" aria-expanded="false">
      <span></span>
    </button>
  </header>`;
}

function heroMarkup(data) {
  const p = data.profile;
  return `
  <section id="hero" class="hero">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <h1 class="hero-name">${p.name}</h1>
        <ul class="hero-roles">${p.roles.map((r) => `<li>${r}</li>`).join("")}</ul>
        <p class="hero-tagline">${p.tagline}</p>
        <div class="hero-ctas">
          <a class="btn btn-primary" href="${escapeAttr(p.resumeUrl || "#")}" target="_blank" rel="noopener noreferrer">Resume <span class="hero-btn-arrow" aria-hidden="true">↗</span></a>
          <a class="btn btn-ghost" href="#contact">Contact <span class="hero-btn-arrow" aria-hidden="true">↗</span></a>
        </div>
      </div>
      <div class="hero-portrait">
        <div class="portrait-stack">
          <div class="polaroid-3d" id="polaroid-3d">
            <div class="portrait-frame window-profile-frame">
              <div class="window-profile-bar" aria-hidden="true">
                <span class="window-dot window-dot-red"></span>
                <span class="window-dot window-dot-yellow"></span>
                <span class="window-dot window-dot-green"></span>
              </div>
              <div class="window-profile-photo">
                <img src="${escapeAttr(p.photo || "assets/images/profile.jpg")}" alt="Portrait of ${escapeAttr(p.name)}" id="profile-photo" loading="eager" />
              </div>
            </div>
            <svg class="window-profile-cursor" viewBox="0 0 72 88" aria-hidden="true"><path d="M8 5 L60 50 L39 54 L51 79 L38 85 L26 59 L10 73 Z" fill="#fff" stroke="#252521" stroke-width="5" stroke-linejoin="round"/></svg>
            <div class="polaroid-tape" aria-hidden="true"></div>
            <span class="deco-star" aria-hidden="true">★</span>
            <div class="deco-flower" aria-hidden="true">
              <i class="petal"></i><i class="petal"></i><i class="petal"></i>
              <i class="petal"></i><i class="petal"></i><i class="petal"></i>
              <span class="flower-face"></span>
            </div>
            <svg class="deco-spring" viewBox="0 0 150 110" aria-hidden="true"><path d="M12 90 C-1 52 34 30 45 67 S79 102 72 57 S112 15 111 58 S146 88 137 22" fill="none" stroke="#ff7547" stroke-width="17" stroke-linecap="round" /></svg>
            <svg class="deco-arrow" viewBox="0 0 130 80" aria-hidden="true"><path d="M5 47 Q30 75 55 44 Q74 14 51 19 Q29 24 64 44 Q87 54 116 9 M95 12 L116 9 L112 31" fill="none" stroke="#252521" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function aboutMarkup(data) {
  const educations = data.profile.education;

  return `
  <section id="about" class="about section-pad">
    <div class="wrap about-grid">
      
      <!-- คอลัมน์ซ้าย: About -->
      <div class="about-copy" data-reveal>
        <div class="section-head" style="margin-bottom: var(--space-4);">
          <h2>About Me</h2>
        </div>
        
        <div style="font-family: var(--font-display); font-size: var(--step-2); color: var(--ink); font-weight: 400; max-width: 58ch; line-height: 1.5;">
          Hi, I’m <strong style="color: #785dc8; font-weight: 600;">Warinthorn Savetamornkul (Fern), <br> a fourth-year ICT student at Mahidol University</strong>, Specializing in Interactive Multimedia.<br><br>
          I’m passionate about <strong style="color: #c9517c; font-weight: 600;">UX/UI design, Frontend development, Product design,</strong> and <strong style="color: #c9517c; font-weight: 600;">2D Animation</strong>. I love collaborating with others to turn complex ideas into intuitive, user-centered digital experiences.
        </div>
      </div>

      <!-- คอลัมน์ขวา: Education -->
      <div data-reveal>
        <div class="section-head" style="margin-bottom: var(--space-3);">
          <h2>Education</h2>
        </div>
        
        <ul class="timeline" style="padding-left: 1.5rem; max-width: none;">
          ${educations.map(e => `
          <li class="timeline-item">
            <h3 style="margin-bottom: 0.2em;">${escapeHtml(e.school)}</h3>
            <p style="margin-bottom: 0.2em; font-weight: 600; color: var(--ink);">${escapeHtml(e.degree)}</p>
            
            ${e.minor ? `<p style="font-size: 1rem; margin-bottom: ${e.gpa ? '0.1em' : '0.4em'};">Minor: ${escapeHtml(e.minor)}</p>` : ''}
            ${e.gpa ? `<p style="font-size: 1rem; margin-bottom: 0.4em;">GPA: ${escapeHtml(e.gpa)}</p>` : ''}
            ${e.activities ? `<p style="font-size: 1rem; margin-bottom: 0.4em; line-height: 1.4;">Activities: ${escapeHtml(e.activities)}</p>` : ''}
            
            <span class="note" style="background: color-mix(in srgb, ${e.note_color} 55%, white);">${escapeHtml(e.period)}</span>
          </li>
          `).join('')}
        </ul>
      </div>
      
    </div>
  </section>`;
}

function projectMeta(p) {
  return `<span class="card-type">${escapeHtml(p.type)}</span>`;
}

function projectCard(p) {
  const catAttr = (p.categories || []).join("|");
  return `
        <article
          class="project-card"
          data-layout="${escapeAttr(p.layout)}"
          data-categories="${escapeAttr(catAttr)}"
          data-id="${escapeAttr(p.id)}"
          data-reveal
          role="button"
          tabindex="0"
          aria-haspopup="dialog"
          aria-label="View details for ${escapeAttr(p.title)}"
        >
          <div class="project-visual">
            <span class="visual-media">
              ${buildCarouselHTML(getImages(p, "projects"), p.id, p.placeholder, false)}
            </span>
            <span class="visual-hint" aria-hidden="true">View details &rarr;</span>
          </div>
          <div class="project-body">
            
            <div class="project-meta project-category-row project-meta-topline">
              <div class="meta-categories">${(p.categories || []).map(c => `<span class="tag-category" data-category="${escapeAttr(c)}">${escapeHtml(c)}</span>`).join("")}</div>
              ${p.achievement ? `<span class="achievement">${escapeHtml(p.achievement)}</span>` : ""}
            </div>
            <h3 style="margin-top: 0.2rem;">${p.title}</h3>
            <div class="project-meta project-type-row" style="margin-bottom: 0.2rem;">
              <span class="card-type">${escapeHtml(p.type)}</span>
            </div>
            
            <p class="project-role">${p.role}</p>
            <p class="project-desc">${formatText(p.description)}</p>
          </div>
        </article>`;
}

function workMarkup(data) {
  return `
  <section id="work" class="work section-pad">
    ${DECO.work}
    <div class="wrap">
      <div class="section-head">
        <h2>Project</h2>
        <!-- ลบข้อความ kicker ออกเรียบร้อย -->
      </div>
      <div class="work-filter" id="work-filter" role="tablist" aria-label="Filter projects by category"></div>
      <div class="work-grid" id="work-grid">
        ${data.projects.map(projectCard).join("")}
      </div>
    </div>
  </section>`;
}

function artPiece(a) {
  const type = a.type || "Artwork";
  // ดึงคำอธิบายมาแสดง ถ้าไม่มีให้ขึ้นข้อความแนะนำไว้ก่อน
  const desc = a.description || "เพิ่มคำอธิบายผลงานของคุณได้ที่นี่ (สามารถแก้ไขได้ในไฟล์ data.json)";
  const achieveHTML = a.achievement ? `<span class="achievement">${a.achievement}</span>` : "";

  return `
        <article
          class="project-card"
          data-id="${escapeAttr(a.id)}"
          data-reveal
          role="button"
          tabindex="0"
          aria-haspopup="dialog"
          aria-label="View artwork: ${escapeAttr(a.title)}"
        >
          <div class="project-visual">
            <span class="visual-media">
              ${buildCarouselHTML(getImages(a, "artworks"), a.id, "ARTWORK", false)}
            </span>
            <span class="visual-hint" aria-hidden="true">View details &rarr;</span>
          </div>
          <div class="project-body">
            
            <!-- ลบส่วน Tag Category ออกไปแล้ว -->
            
            <h3 style="margin-top: 0.2rem;">${a.title}</h3>
            
            ${achieveHTML ? `<div class="project-meta project-meta-topline creative-meta-topline">${achieveHTML}</div>` : ""}
            <div class="project-meta project-type-row" style="margin-bottom: 0.2rem;">
              <span class="card-type">${escapeHtml(type)}</span>
            </div>
            
            <!-- ลบ Role (Designer) ออก และใส่เป็นข้อความบรรยาย (Description) แทน -->
            <p class="project-desc">${formatText(desc)}</p>
          </div>
        </article>`;
}

function creativeMarkup(data) {
  return `
  <section id="creative" class="art-wall section-pad">
    ${DECO.creative}
    <div class="wrap">
      <div class="section-head">
        <h2>Creative &amp; Art Work</h2>
        <!-- ลบข้อความ kicker ออกเรียบร้อย -->
      </div>
      <div class="art-grid" id="art-grid">
        ${data.artworks.map(artPiece).join("")}
      </div>
    </div>
  </section>`;
}

function experienceMarkup(data) {
  return `
  <section id="experience" class="experience section-pad">
    ${DECO.experience}
    <div class="wrap">
      <div class="section-head"><h2>Work Experience</h2></div>
      <ul class="timeline">
        ${data.experience
      .map(
        (e) => `
        <li class="timeline-item" data-reveal>
          <h3>${e.title}</h3>
          <p>${e.org}</p>
          ${e.note ? `<span class="note">${e.note}</span>` : ""}

${e.certificate ? `
  <button
    type="button"
    class="experience-cert-link"
    data-certificate="${escapeAttr(e.certificate)}"
    data-cert-title="${escapeAttr(e.title)}"
  >
    <span>View Certificate</span>
    <span class="cert-arrow">↗</span>
  </button>
` : ""}
        </li>`
      )
      .join("")}
      </ul>
    </div>
  </section>`;
}

function skillCornerIcon(category) {
  const paths = {
    "UX/UI & Product Design": `<path d="M9 30 5 37l8-3L34 12l-5-5Z"/><path d="m26 10 5 5M10 29l5 5M31 6l3-3 5 5-3 3"/><path d="m5 15 3-2m-1 8-4 1m13-16 1-4"/>`,
    "Design Tools": `<path d="M20 4C9 4 3 12 3 22c0 10 8 17 17 17 4 0 7-3 7-6 0-3-2-4-2-6 0-2 2-3 5-3h3c5 0 7-3 7-7C40 10 31 4 20 4Z"/><circle cx="12" cy="17" r="2"/><circle cx="19" cy="11" r="2"/><circle cx="29" cy="14" r="2"/><circle cx="12" cy="26" r="2"/>`,
    "Frontend Development": `<path d="m14 10-11 11 11 11M28 10l11 11-11 11M25 5 17 37"/>`,
    "Creative Tools": `<path d="m15 3 3.4 12.6L31 19l-12.6 3.4L15 35l-3.4-12.6L-1 19l12.6-3.4Z"/><path d="m33 24 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>`,
    "Workflow & Collaboration Tools": `<rect x="4" y="11" width="34" height="25" rx="5"/><path d="M13 11V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4M4 21c9 7 25 7 34 0M19 24h5"/>`,
    "Soft Skills": `<path d="M5 8h32v22H20l-9 8v-8H5Z"/><path d="M12 17h18M12 23h13"/><path d="m30 4 2-3 2 3"/>`
  };
  return `<svg viewBox="-3 -3 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${paths[category] || paths["Creative Tools"]}</svg>`;
}

// Application logos only; non-application skills remain text-only.
// Iconify SVGs are used for official-looking brand marks with a local letter fallback.
const skillApplicationIcons = {
  'Figma': 'assets/skills/figma.webp',
  'Photoshop': 'assets/skills/adobe-photoshop.webp',
  'Illustrator': 'assets/skills/adobe-illustrator.webp',
  'IbisPaint X': 'assets/skills/ibispaint-x.webp',
  'HTML': 'assets/skills/html.webp',
  'CSS': 'assets/skills/css.webp',
  'JavaScript': 'assets/skills/javascript.webp',
  'React': 'assets/skills/react.webp',
  'Next.js': 'assets/skills/next-js.webp',
  'After Effects': 'assets/skills/adobe-after-effects.webp',
  'Blender': 'assets/skills/blender.webp',
  'Autodesk Maya': 'assets/skills/autodesk-maya.webp',
  'Live2D': 'assets/skills/live2d-cubism.webp',
  'Mental Canvas': 'assets/skills/mental-canvas.webp',
  'GitHub': 'assets/skills/github.webp',
  'VS Code': 'assets/skills/vs-code.webp',
  'MySQL': 'assets/skills/mysql.webp'
};
function skillItemMarkup(item) {
  const imagePath = skillApplicationIcons[item];
  if (!imagePath) return `<li>${escapeHtml(item)}</li>`;
  return `<li class="skill-app-item" data-app="${escapeAttr(item)}"><span class="skill-app-icon" aria-hidden="true"><img class="skill-app-logo" src="${imagePath}" alt="" loading="lazy" decoding="async"></span><span class="skill-app-label" data-long="${item.length > 14}">${escapeHtml(item)}</span></li>`;
}

function skillsMarkup(data) {
  return `
  <section id="skills" class="skills section-pad">
    ${DECO.skills}
    <div class="wrap">
      <div class="section-head"><h2>Skills</h2></div>
      <div class="skills-grid" id="skills-grid">
        ${data.skills
      .map(
        (s) => `
        <article class="skill-card" data-cat="${escapeAttr(s.category)}" data-reveal tabindex="0">
          <span class="skill-corner-icon" aria-hidden="true">${skillCornerIcon(s.category)}</span>
          <h3>${s.category}</h3>
          <ul>${s.items.map(skillItemMarkup).join("")}</ul>
        </article>`
      )
      .join("")}
      </div>
    </div>
  </section>`;
}

function activityPiece(a) {
  const role = a.role || "";
  const type = a.type || "Activity"; // ดึง type มาแสดง ถ้าไม่มีให้ใช้ Activity
  const desc = a.description || "เพิ่มคำอธิบายกิจกรรมของคุณได้ที่นี่ (สามารถแก้ไขได้ในไฟล์ data.json)";
  const achieveHTML = a.achievement ? `<span class="achievement">${a.achievement}</span>` : ""; // กล่องรางวัล

  return `
    <article
      class="project-card"
      data-id="${escapeAttr(a.id)}"
      data-reveal
      role="button"
      tabindex="0"
      aria-haspopup="dialog"
      aria-label="View activity: ${escapeAttr(a.title)}"
    >
      <div class="project-visual">
        <span class="visual-media">
          ${buildCarouselHTML(getImages(a, "activities"), a.id, "ACTIVITY", false)}
        </span>
        <span class="visual-hint" aria-hidden="true">View details &rarr;</span>
      </div>
      <div class="project-body">
        
        ${a.achievement ? `<div class="project-meta project-meta-top"><span class="achievement">${escapeHtml(a.achievement)}</span></div>` : ""}
        <h3 style="margin-top: 0.2rem;">${a.title}</h3>
        <div class="project-meta project-type-row" style="margin-bottom: 0.2rem;">
          <span class="card-type">${escapeHtml(type)}</span>
        </div>
        
        <p class="project-role">${escapeHtml(role)}</p>
        <p class="project-desc">${formatText(desc)}</p>
      </div>
    </article>`;
}

function activitiesMarkup(data) {
  return `
  <section id="activities" class="activities section-pad">
    ${DECO.activities}
    <div class="wrap">
      <div class="section-head"><h2>Activity</h2></div>
      <!-- เปลี่ยนจาก art-grid มาใช้ work-grid เพื่อดึงดีไซน์ของหน้า Projects มาใช้ -->
      <div class="work-grid" id="activity-grid">
        ${data.activities.map(activityPiece).join("")}
      </div>
    </div>
  </section>`;
}

function certificationsMarkup(data) {
  return `
  <section id="certifications" class="certifications section-pad">
    ${DECO.certifications}
    <div class="wrap">
      <div class="section-head"><h2>Certificates</h2></div>
      <div class="cert-list" id="cert-list">
        ${data.certifications
      .map(
        (c) => {
          // เช็คว่ามีรูปหรือลิงก์ไหม ถ้ามีให้สร้างโครงสร้างขึ้นมา
          const imgHTML = c.image ? `<div class="cert-image-frame"><img src="${escapeAttr(c.image)}" alt="${escapeAttr(c.title)}" class="cert-img" loading="lazy"></div>` : "";
          const linkHTML = c.url ? `<a href="${escapeAttr(c.url)}" target="_blank" rel="noopener noreferrer" class="cert-link">VIEW CREDENTIAL</a>` : "";

          return `
          <article class="cert-card" data-reveal>
            <h3>${c.title}</h3>
            <p class="cert-issuer">${c.issuer}</p>
            ${imgHTML}
            ${linkHTML}
          </article>`;
        }
      )
      .join("")}
      </div>
    </div>
  </section>`;
}

function contactMarkup(data) {
  const c = data.contact;
  return `
  <section id="contact" class="footer-contact section-pad">
    <div class="wrap contact-grid" data-reveal>
      <div class="contact-col">
        <h2 class="contact-brand">${c.brand}</h2>
        <div class="social-pills">
          ${(c.socials || [])
      .map(
        (s) =>
          `<a href="${escapeAttr(s.href)}" class="btn btn-ghost">${s.label}<span class="contact-btn-arrow" aria-hidden="true">↗</span></a>`
      )
      .join("")}
        </div>
      </div>

      <div class="contact-col">
        <h3 class="col-heading">Get in Touch</h3>
        <div class="contact-details">
          <a href="mailto:${escapeAttr(c.email)}" class="email-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
              <polyline points="22,6 12,13 2,6"></polyline>
            </svg>
            ${c.email}
          </a>
          <a href="tel:0984145563" class="phone-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z"></path>
            </svg>
            098-414-5563
          </a>
        </div>
      </div>
    </div>
  </section>`;
}


function lightboxMarkup() {
  return `
  <div class="lightbox" id="lightbox" aria-hidden="true">
    <div class="lightbox-backdrop" data-modal-close></div>
    <div class="lightbox-panel" role="dialog" aria-modal="true" aria-labelledby="lightbox-title">
      <button type="button" class="lightbox-close" data-modal-close aria-label="Close">&times;</button>
      <div class="lightbox-visual" id="lightbox-visual"></div>
      <div class="lightbox-body">

        <div class="project-meta" id="lightbox-categories"></div>

        <h3 id="lightbox-title" style="margin-top: 0.2rem;"></h3>

        <div class="project-meta" id="lightbox-meta" style="margin-bottom: 0.2rem;"></div>

        <p class="lightbox-role" id="lightbox-role"></p>
        <p class="lightbox-desc" id="lightbox-desc"></p>
      </div>
    </div>
  </div>`;
}

function certificateModalMarkup() {
  return `
    <div class="certificate-modal" id="certificate-modal"
         aria-hidden="true">

      <div class="certificate-modal-backdrop"
           data-cert-close></div>

      <div class="certificate-viewer">

        <div class="certificate-viewer-header">

          <button
            type="button"
            class="certificate-modal-close"
            data-cert-close
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <div class="certificate-viewer-content">
          <img
            id="certificate-image"
            src=""
            alt="Certificate"
          >
        </div>

      </div>
    </div>
  `;
}

function scrollTopMarkup() {
  return `
  <button type="button" class="scroll-top" id="scroll-top" aria-label="Scroll back to top">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </svg>
  </button>`;
}

function footerMarkup() {
  return "";
}

/* =========================================================================
   5. Shared lightbox  (projects + artworks)
   ========================================================================= */
let lastFocusedEl = null;

function openLightbox({ title, role, desc, metaHTML, categoriesHTML, item, kind, fallbackSeed, fallbackLabel }) {
  const overlay = document.getElementById("lightbox");
  if (!overlay) return;

  lastFocusedEl = document.activeElement;
  const visual = document.getElementById("lightbox-visual");
  const imgs = getImages(item, kind);

  visual.innerHTML = `
    <span class="visual-media">
      ${buildCarouselHTML(imgs, fallbackSeed, fallbackLabel, true)}
    </span>
  `;
  attachImageFallback(visual);

  document.getElementById("lightbox-title").textContent = title;

  const roleEl = document.getElementById("lightbox-role");
  roleEl.textContent = role || "";
  roleEl.hidden = !role;

  const descEl = document.getElementById("lightbox-desc");
  descEl.innerHTML = formatText(desc);
  descEl.hidden = !desc;

  // อัปเดตข้อมูล Categories
  const catEl = document.getElementById("lightbox-categories");
  if (catEl) {
    catEl.innerHTML = categoriesHTML || "";
    catEl.hidden = !categoriesHTML;
  }

  // อัปเดตข้อมูล Meta (Type/Award)
  const metaEl = document.getElementById("lightbox-meta");
  if (metaEl) {
    metaEl.innerHTML = metaHTML || "";
    metaEl.hidden = !metaHTML;
  }

  overlay.classList.add("is-open");
  overlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  overlay.querySelector(".lightbox-close")?.focus();

  // เรียกใช้ระบบสไลด์ภาพและซูม
  if (typeof initCarousels === 'function') initCarousels();
  if (typeof initZoom === 'function') initZoom();
}

function closeLightbox() {
  const overlay = document.getElementById("lightbox");
  if (!overlay || !overlay.classList.contains("is-open")) return;
  overlay.classList.remove("is-open");
  overlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  lastFocusedEl?.focus?.();
}

function initLightbox() {
  const overlay = document.getElementById("lightbox");
  if (!overlay) return;
  overlay.addEventListener("click", (e) => {
    if (e.target.closest("[data-modal-close]")) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });
}


/* CERTIFICATE MODAL */

function initCertificateModal() {
  const modal = document.getElementById("certificate-modal");
  if (!modal) return;

  const image = document.getElementById("certificate-image");
  if (!image) return;

  // Open certificate
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-certificate]");
    if (!btn) return;

    const src = btn.dataset.certificate;
    if (!src) return;

    image.src = src;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("certificate-modal-open");

    modal.querySelector(".certificate-modal-close")?.focus();
  });

  // Close certificate
  function closeCertificate() {
    if (!modal.classList.contains("is-open")) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("certificate-modal-open");

    image.src = "";
  }

  // Close button and backdrop
  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-cert-close]")) {
      closeCertificate();
    }
  });

  // Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCertificate();
    }
  });
}

function projectLightbox(p) {
  const cats = (p.categories || []).map(c => `<span class="tag-category" data-category="${escapeAttr(c)}">${escapeHtml(c)}</span>`).join("");
  const catsHTML = `<div class="meta-categories">${cats}</div>${p.achievement ? `<span class="achievement">${escapeHtml(p.achievement)}</span>` : ""}`;
  openLightbox({
    title: p.title,
    role: p.role,
    desc: p.description,
    categoriesHTML: catsHTML,
    metaHTML: projectMeta(p),
    item: p,
    kind: "projects",
    fallbackSeed: p.id,
    fallbackLabel: p.placeholder,
  });
}

function artworkLightbox(a) {
  const type = a.type || "Artwork";
  const desc = a.description || "เพิ่มคำอธิบายผลงานของคุณได้ที่นี่ (สามารถแก้ไขได้ในไฟล์ data.json)";
  const achieveHTML = a.achievement ? `<span class="achievement">${a.achievement}</span>` : "";

  const metaHTML = `<span class="card-type">${escapeHtml(type)}</span>`;

  openLightbox({
    title: a.title,
    role: "", // ลบ role ออกเพื่อให้ว่าง
    desc: desc, // ดึงข้อความบรรยายมาแสดง
    categoriesHTML: achieveHTML, // award stays on the top metadata row
    metaHTML: metaHTML,
    item: a,
    kind: "artworks",
    fallbackSeed: a.id,
    fallbackLabel: "ARTWORK",
  });
}

function activityLightbox(a) {
  const role = a.role || "";
  const type = a.type || "Activity";
  const desc = a.description || "เพิ่มคำอธิบายกิจกรรมของคุณได้ที่นี่ (สามารถแก้ไขได้ในไฟล์ data.json)";
  const achieveHTML = a.achievement ? `<span class="achievement">${a.achievement}</span>` : "";

  openLightbox({
    title: a.title,
    role: role,
    desc: desc,
    categoriesHTML: achieveHTML,
    metaHTML: `<span class="card-type">${escapeHtml(type)}</span>`,
    item: a,
    kind: "activities",
    fallbackSeed: a.id,
    fallbackLabel: "ACTIVITY",
  });
}

/* =========================================================================
   6. Hydration  (attach listeners / fallbacks to the freshly rendered DOM)
   ========================================================================= */
function bindCardOpen(card, open) {
  card.addEventListener("click", open);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  });
}

function hydrateWork(data) {
  const grid = document.getElementById("work-grid");
  if (!grid) return;
  attachImageFallback(grid);
  grid.querySelectorAll(".project-card").forEach((card) => {
    const p = data.projects.find((x) => x.id === card.dataset.id);
    if (p) bindCardOpen(card, () => projectLightbox(p));
  });
  initWorkFilter(data);
}

function hydrateCreative(data) {
  const grid = document.getElementById("art-grid");
  if (!grid) return;
  attachImageFallback(grid);

  grid.querySelectorAll(".project-card").forEach((piece) => {
    const a = data.artworks.find((x) => x.id === piece.dataset.id);
    if (a) bindCardOpen(piece, () => artworkLightbox(a));
  });
}

function hydrateActivities(data) {
  const grid = document.getElementById("activity-grid");
  if (!grid) return;
  attachImageFallback(grid);

  grid.querySelectorAll(".project-card").forEach((card) => {
    const a = data.activities.find((x) => x.id === card.dataset.id);
    if (a) bindCardOpen(card, () => activityLightbox(a));
  });
}

function initWorkFilter(data) {
  const bar = document.getElementById("work-filter");
  if (!bar) return;

  const cats = ["All", "UX/UI Design", "Game Design", "2D Animation"];

  bar.innerHTML = cats
    .map(
      (c, i) => `
        <button type="button" class="filter-pill${i === 0 ? " is-active" : ""}" data-filter="${escapeAttr(c)}" role="tab" aria-selected="${i === 0}">
          ${c}
        </button>
      `
    )
    .join("");

  bar.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-pill");
    if (!btn) return;
    bar.querySelectorAll(".filter-pill").forEach((b) => {
      b.classList.remove("is-active");
      b.setAttribute("aria-selected", "false");
    });
    btn.classList.add("is-active");
    btn.setAttribute("aria-selected", "true");
    applyWorkFilter(btn.dataset.filter);
  });
}

function applyWorkFilter(filter) {
  document.querySelectorAll("#work-grid .project-card").forEach((card) => {
    const cats = (card.dataset.categories || "").split("|").filter(Boolean);
    const match = filter === "All" || cats.includes(filter);
    card.classList.toggle("is-hidden", !match);
    card.hidden = !match;
  });
  // A new category starts from the first visible project, including on mobile.
  const grid = document.getElementById("work-grid");
  if (grid) {
    grid.scrollLeft = 0;
    grid.dispatchEvent(new Event("scroll"));
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
}

function initProfilePhoto() {
  const img = document.getElementById("profile-photo");
  if (!img) return;
  img.addEventListener(
    "error",
    () => {
      const frame = img.closest(".portrait-frame");
      if (frame) {
        frame.innerHTML = `<div class="portrait-fallback">${paintedPlaceholder(
          "profile-photo",
          "ADD YOUR PHOTO"
        )}</div>`;
      }
    },
    { once: true }
  );
}

function initProfileButterflies() {
  const stack = document.querySelector(".portrait-stack");
  if (!stack) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const layer = document.createElement("div");
  layer.className = "profile-magic-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<div class="profile-magic-aura"></div><div class="profile-butterfly-field"></div>';
  stack.prepend(layer);
  const field = layer.querySelector(".profile-butterfly-field");
  const colors = ["#F7B9D3", "#C9B8F5", "#A9DFF2", "#FFE2A8", "#F8C7AE", "#C8E8BC", "#D9C4F4", "#B7E5DC", "#F6C5E6"];
  let active = false;
  let mobileAuraTimer;
  function release() {
    if (reduced.matches) return;
    // Spawn immediately around all four edges of the portrait frame.
    const count = 20;
    for (let i = 0; i < count; i++) {
      const butterfly = document.createElement("span");
      butterfly.className = "profile-butterfly";
      const color = colors[i % colors.length];
      const side = i % 4;
      const t = .08 + Math.random() * .84;
      const x = side === 0 ? t * 100 : side === 1 ? 100 : side === 2 ? t * 100 : 0;
      const y = side === 0 ? 0 : side === 1 ? t * 100 : side === 2 ? 100 : t * 100;
      const angle = [ -Math.PI / 2, 0, Math.PI / 2, Math.PI ][side] + (Math.random() - .5) * 1.05;
      const distance = 115 + Math.random() * 125;
      butterfly.style.setProperty("--start-x", `${x}%`);
      butterfly.style.setProperty("--start-y", `${y}%`);
      butterfly.style.setProperty("--fly-x", `${Math.cos(angle) * distance}px`);
      butterfly.style.setProperty("--fly-y", `${Math.sin(angle) * distance}px`);
      butterfly.style.setProperty("--twist", `${-55 + Math.random() * 110}deg`);
      butterfly.style.setProperty("--scale", `${.85 + Math.random() * .5}`);
      butterfly.innerHTML = `<svg viewBox="0 0 64 58" aria-hidden="true"><g class="butterfly-wings" fill="${color}" stroke="rgba(91,76,110,.36)" stroke-width="1.3"><path d="M31 28 C18 -1 -5 0 4 21 C9 32 23 34 31 30Z"/><path d="M33 28 C46 -1 69 0 60 21 C55 32 41 34 33 30Z"/><path d="M31 31 C13 26 7 41 19 51 C27 57 32 43 32 33Z"/><path d="M33 31 C51 26 57 41 45 51 C37 57 32 43 32 33Z"/></g><path d="M32 25 L32 43" stroke="#51405a" stroke-width="3" stroke-linecap="round"/><path d="M31 27 Q23 17 22 18 M33 27 Q41 17 42 18" fill="none" stroke="#51405a" stroke-width="1.5"/></svg>`;
      field.appendChild(butterfly);
      butterfly.addEventListener("animationend", () => butterfly.remove(), { once: true });
    }
  }
  function start() {
    if (active) return;
    active = true;
    clearTimeout(mobileAuraTimer);
    stack.classList.add("profile-magic-active");
    release();
  }
  function stop() {
    active = false;
    stack.classList.remove("profile-magic-active");
  }
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    stack.addEventListener("pointerenter", start);
    stack.addEventListener("pointerleave", stop);
  } else {
    // Each tap is a fresh burst. Do not rely on a global pointerup event:
    // on touch devices it may not fire (or may be cancelled by scrolling).
    const burstOnTap = () => {
      clearTimeout(mobileAuraTimer);
      active = true;
      // Restart the aura even when a previous tap is still fading.
      stack.classList.remove("profile-magic-active");
      void stack.offsetWidth;
      stack.classList.add("profile-magic-active");
      release();
      // Butterfly flight lasts 2.7s; start aura fade near its end.
      mobileAuraTimer = setTimeout(stop, 2350);
    };
    stack.addEventListener("pointerdown", burstOnTap, { passive: true });
  }
}

function initPolaroidTilt() {
  const card = document.getElementById("polaroid-3d");
  const area = card?.closest(".hero-portrait");
  if (!card || !area) return;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reduced.matches) return;

  let frame = 0;
  let active = false;
  const reset = () => {
    active = false;
    cancelAnimationFrame(frame);
    card.style.transition = "transform 550ms cubic-bezier(.2,.7,.2,1)";
    card.style.transform = "rotate(-3deg)";
    // Resume the floating animation only after the card has settled.
    window.setTimeout(() => {
      if (!active && card.isConnected) {
        card.style.transform = "";
        card.style.animation = "";
      }
    }, 560);
  };
  area.addEventListener("pointerenter", () => {
    active = true;
    card.style.animation = "none";
    card.style.transition = "transform 140ms ease-out";
  });
  area.addEventListener("pointermove", (event) => {
    if (!active) return;
    const bounds = area.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - (bounds.left + bounds.width / 2)) / (bounds.width / 2)));
    const y = Math.max(-1, Math.min(1, (event.clientY - (bounds.top + bounds.height / 2)) / (bounds.height / 2)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      card.style.transform = `rotateX(${-y * 10}deg) rotateY(${x * 10}deg) rotateZ(-3deg) scale(1.025)`;
    });
  });
  area.addEventListener("pointerleave", reset);
}

function setFooterYear() {
  const el = document.getElementById("year");
  if (el) el.textContent = new Date().getFullYear();
}

/* =========================================================================
   7. Behaviours  (navigation, motion, cursor, scroll-to-top)
   ========================================================================= */
function initNav() {
  const nav = document.querySelector(".site-nav");
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  const sections = document.querySelectorAll("#main-content section[id]");

  if (!nav) return;

  window.addEventListener(
    "scroll",
    () => {
      nav.classList.toggle("is-scrolled", window.scrollY > 12);
    },
    { passive: true }
  );

  if (toggle && links) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      links.classList.toggle("is-open", !open);
    });

    links.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => {
        toggle.setAttribute("aria-expanded", "false");
        links.classList.remove("is-open");
      })
    );
  }

  if (!sections.length) return;
  const navLinks = document.querySelectorAll(".nav-links a");
  const byHref = new Map([...navLinks].map((a) => [a.getAttribute("href"), a]));

  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          navLinks.forEach((a) => a.classList.remove("is-active"));
          byHref.get(`#${entry.target.id}`)?.classList.add("is-active");
        }
      });
    },
    { rootMargin: "-40% 0px -50% 0px", threshold: 0 }
  );

  sections.forEach((s) => spy.observe(s));
}

function initScrollReveal() {
  const targets = document.querySelectorAll("[data-reveal]");
  if (!targets.length) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
  );

  targets.forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 60}ms`;
    io.observe(el);
  });
}

function initParallaxDecor() {
  const layer = document.querySelectorAll("[data-parallax]");
  if (!layer.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(hover: none)").matches) return;

  let mouseX = 0.5;
  let mouseY = 0.5;
  let ticking = false;

  window.addEventListener(
    "pointermove",
    (e) => {
      mouseX = e.clientX / window.innerWidth;
      mouseY = e.clientY / window.innerHeight;
      if (!ticking) {
        requestAnimationFrame(applyParallax);
        ticking = true;
      }
    },
    { passive: true }
  );

  function applyParallax() {
    layer.forEach((el) => {
      const depth = parseFloat(el.dataset.parallax) || 10;
      const x = (mouseX - 0.5) * depth;
      const y = (mouseY - 0.5) * depth;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
    ticking = false;
  }
}

function initBrushTrail() {
  if (window.matchMedia("(hover: none)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const dot = document.createElement("div");
  dot.className = "brush-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);

  let visible = false;

  window.addEventListener(
    "pointermove",
    (e) => {
      dot.style.opacity = "0.5";
      dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      visible = true;
      clearTimeout(dot._hideTimer);
      dot._hideTimer = setTimeout(() => {
        if (visible) dot.style.opacity = "0";
      }, 500);
    },
    { passive: true }
  );

  document.addEventListener("pointerleave", () => (dot.style.opacity = "0"));
}

function initProjectTilt() {
  if (window.matchMedia("(hover: none)").matches) return;

  document.querySelectorAll(".project-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.setProperty("--tilt-x", `${py * -2}deg`);
      card.style.setProperty("--tilt-y", `${px * 2}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
    });
  });
}

/**
 * Floating "scroll to top" button — hidden until the user has scrolled
 * roughly one viewport, then fades in. rAF-throttled passive scroll
 * handler; CSS owns the animation via the `is-visible` class.
 */
function initScrollTop() {
  const btn = document.getElementById("scroll-top");
  if (!btn) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const threshold = () => Math.min(window.innerHeight * 0.9, 640);
  let ticking = false;

  const update = () => {
    btn.classList.toggle("is-visible", window.scrollY > threshold());
    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );

  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
  });

  update();
}

/* =========================================================================
   CUSTOM BEHAVIOURS: Carousel & Zoom
   ========================================================================= */
function initCarousels() {
  document.querySelectorAll('.carousel-container').forEach(carousel => {
    if (carousel.dataset.carouselInitialized === 'true') return;
    const track = carousel.querySelector('.carousel-track');
    const slides = [...carousel.querySelectorAll('.carousel-slide')];
    const dots = [...carousel.querySelectorAll('.carousel-dots .dot')];
    const count = slides.length;
    if (!track || count <= 1) return;
    carousel.dataset.carouselInitialized = 'true';

    // The duplicate makes the final-to-first slide travel in the same direction.
    const firstClone = slides[0].cloneNode(true);
    firstClone.setAttribute('aria-hidden', 'true');
    firstClone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    track.appendChild(firstClone);
    const lastClone = slides[count - 1].cloneNode(true);
    lastClone.setAttribute('aria-hidden', 'true');
    lastClone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    track.insertBefore(lastClone, track.firstChild);

    let position = 1;
    let index = 0;
    let timer = null;
    let pendingReset = null;
    const inCard = !!carousel.closest('.project-card');
    const setPosition = (pos, animate = true) => {
      track.style.transition = animate ? 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1)' : 'none';
      const offset = `${-pos * 100}%`;
      if (inCard) track.style.setProperty('--card-carousel-offset', offset);
      else track.style.transform = `translateX(${offset})`;
    };
    const paused = () => {
      if (!carousel.isConnected || document.hidden) return true;
      if (carousel.querySelector('.is-zoomed')) return true;
      const lightbox = document.getElementById('lightbox');
      if (lightbox?.classList.contains('is-open')) {
        // Cards remain still while the visitor is viewing the enlarged overlay.
        if (!carousel.closest('#lightbox')) return true;
      } else if (carousel.closest('#lightbox')) return true;
      return false;
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (paused()) { schedule(); return; }
        advance(1);
      }, 3000);
    };
    const advance = (delta) => {
      if (pendingReset !== null) {
        position = pendingReset;
        pendingReset = null;
        setPosition(position, false);
        // Flush layout so the next animation starts from the real slide.
        void track.offsetWidth;
      }
      position += delta;
      index = (index + delta + count) % count;
      dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
      if (position === count + 1) pendingReset = 1;
      if (position === 0) pendingReset = count;
      setPosition(position, true);
      schedule();
    };
    track.addEventListener('transitionend', e => {
      if (e.target !== track || e.propertyName !== 'transform' || pendingReset === null) return;
      position = pendingReset;
      pendingReset = null;
      setPosition(position, false);
    });
    const goTo = target => {
      if (paused()) return;
      const normalized = (target + count) % count;
      if (normalized === index) { schedule(); return; }
      // Dots can jump directly; arrows and autoplay use the seamless clones.
      if (pendingReset !== null) {
        position = pendingReset;
        pendingReset = null;
        setPosition(position, false);
        void track.offsetWidth;
      }
      index = normalized;
      position = normalized + 1;
      dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
      setPosition(position);
      schedule();
    };
    carousel.querySelector('.carousel-prev')?.addEventListener('click', e => {
      e.stopPropagation(); advance(-1);
    });
    carousel.querySelector('.carousel-next')?.addEventListener('click', e => {
      e.stopPropagation(); advance(1);
    });
    dots.forEach((dot, i) => dot.addEventListener('click', e => {
      e.stopPropagation(); goTo(i);
    }));
    let touchStartX = null;
    carousel.addEventListener('touchstart', e => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });
    carousel.addEventListener('touchend', e => {
      if (touchStartX === null) return;
      const dx = e.changedTouches[0].screenX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) < 40 || paused()) return;
      advance(dx < 0 ? 1 : -1);
    }, { passive: true });
    // Reset the three-second dwell when the user enters/exits zoom.
    carousel.addEventListener('carousel-zoom-change', () => schedule());
    setPosition(position, false);
    schedule();
  });
}

function initZoom() {
  document.querySelectorAll('.zoomable').forEach(container => {
    if (container.dataset.zoomInitialized === 'true') return;
    container.dataset.zoomInitialized = 'true';
    container.addEventListener('dblclick', (e) => {
      const isZoomed = container.classList.toggle('is-zoomed');
      container.closest('.carousel-container')?.dispatchEvent(new Event('carousel-zoom-change'));

      // ชี้เป้าไปที่รูปภาพหลัก (.media-fg)
      const img = container.querySelector('.media-fg');
      if (!isZoomed && img) {
        img.style.transformOrigin = `center center`;
      } else if (isZoomed && img) {
        const rect = container.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        img.style.transformOrigin = `${x}% ${y}%`;
      }
    });

    container.addEventListener('mousemove', (e) => {
      if (!container.classList.contains('is-zoomed')) return;
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      const img = container.querySelector('.media-fg');
      if (img) img.style.transformOrigin = `${x}% ${y}%`;
    });

    container.addEventListener('mouseleave', () => {
      const wasZoomed = container.classList.contains('is-zoomed');
      container.classList.remove('is-zoomed');
      if (wasZoomed) container.closest('.carousel-container')?.dispatchEvent(new Event('carousel-zoom-change'));
      const img = container.querySelector('.media-fg');
      if (img) img.style.transformOrigin = `center center`;
    });
  });
}


/* Visible mobile-only scroll tracks for each horizontal card category. */
function initMobileCardScrollbars() {
  const ids = ["work-grid", "art-grid", "skills-grid", "activity-grid", "cert-list"];
  ids.forEach((id) => {
    const scroller = document.getElementById(id);
    if (!scroller || scroller.nextElementSibling?.classList.contains("mobile-card-scrollbar")) return;

    const track = document.createElement("div");
    track.className = "mobile-card-scrollbar";
    track.setAttribute("role", "scrollbar");
    track.setAttribute("aria-label", "Scroll cards horizontally");
    track.setAttribute("aria-controls", id);
    track.setAttribute("aria-orientation", "horizontal");
    track.tabIndex = 0;
    const thumb = document.createElement("div");
    thumb.className = "mobile-card-scrollbar-thumb";
    track.appendChild(thumb);
    scroller.insertAdjacentElement("afterend", track);

    const update = () => {
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const available = track.clientWidth;
      const thumbWidth = max > 1 ? Math.max(36, available * scroller.clientWidth / scroller.scrollWidth) : available;
      const travel = Math.max(0, available - thumbWidth);
      thumb.style.width = `${thumbWidth}px`;
      thumb.style.transform = `translateX(${max ? scroller.scrollLeft / max * travel : 0}px)`;
      track.hidden = window.innerWidth >= 700 || max <= 1;
      track.setAttribute("aria-valuenow", String(Math.round(max ? scroller.scrollLeft / max * 100 : 0)));
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
    };

    let pointerId = null;
    let startX = 0;
    let startScroll = 0;
    track.addEventListener("pointerdown", (event) => {
      if (track.hidden) return;
      event.preventDefault();
      pointerId = event.pointerId;
      track.setPointerCapture(pointerId);
      const rect = track.getBoundingClientRect();
      const thumbRect = thumb.getBoundingClientRect();
      const max = scroller.scrollWidth - scroller.clientWidth;
      const travel = Math.max(1, rect.width - thumbRect.width);
      if (event.target !== thumb) {
        const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left - thumbRect.width / 2) / travel));
        scroller.scrollLeft = ratio * max;
      }
      startX = event.clientX;
      startScroll = scroller.scrollLeft;
    });
    track.addEventListener("pointermove", (event) => {
      if (pointerId !== event.pointerId) return;
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const travel = Math.max(1, track.clientWidth - thumb.getBoundingClientRect().width);
      scroller.scrollLeft = Math.max(0, Math.min(max, startScroll + (event.clientX - startX) * max / travel));
    });
    const release = (event) => {
      if (pointerId !== event.pointerId) return;
      pointerId = null;
      if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    };
    track.addEventListener("pointerup", release);
    track.addEventListener("pointercancel", release);
    track.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      scroller.scrollBy({left: (event.key === "ArrowRight" ? 1 : -1) * scroller.clientWidth * .65, behavior: "smooth"});
    });
    scroller.addEventListener("scroll", update, {passive: true});
    window.addEventListener("resize", update, {passive: true});
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(update);
      observer.observe(scroller);
    }
    if ("MutationObserver" in window) {
      new MutationObserver(update).observe(scroller, {childList: true, subtree: false, attributes: true, attributeFilter: ["style", "class"]});
    }
    requestAnimationFrame(update);
  });
}

/* =========================================================================
   8. App bootstrap
   ========================================================================= */
function renderApp(app, data) {
  app.innerHTML = [
    `<a class="skip-link" href="#main-content">Skip to content</a>`,
    navMarkup(data),
    `<main id="main-content">`,
    heroMarkup(data),
    aboutMarkup(data),
    workMarkup(data),
    creativeMarkup(data),
    activitiesMarkup(data),
    experienceMarkup(data),
    skillsMarkup(data),
    certificationsMarkup(data),
    contactMarkup(data),
    `</main>`,
    lightboxMarkup(),
    certificateModalMarkup(),
    scrollTopMarkup(),
    footerMarkup(data),
  ].join("");

  /* hydrate data-driven interactivity */
  hydrateWork(data);
  hydrateCreative(data);
  hydrateActivities(data);
  setFooterYear();

  /* wire behaviours (order mirrors the pre-SPA boot sequence) */
  initNav();
  initCertificateModal();
  initScrollReveal();
  initParallaxDecor();
  initBrushTrail();
  initProjectTilt();
  initProfilePhoto();
  initProfileButterflies();
  initPolaroidTilt();
  initLightbox();
  initScrollTop();
  initCarousels();
  initMobileCardScrollbars();
}

async function boot() {
  const app = document.getElementById("app");
  if (!app) return;

  try {
    const res = await fetch("data.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`Could not load data.json (HTTP ${res.status})`);
    const data = await res.json();
    renderApp(app, data);
  } catch (err) {
    console.error("[portfolio] failed to initialise:", err);
    app.innerHTML =
      `<div class="load-error" role="alert">` +
      `<h1>Couldn’t load the portfolio</h1>` +
      `<p>${escapeHtml(err && err.message ? err.message : String(err))}</p>` +
      `<p>If you opened this page from the file system, serve it over HTTP so ` +
      `<code>fetch()</code> can read <code>data.json</code> — e.g. ` +
      `<code>python3 -m http.server</code>, then open ` +
      `<code>http://localhost:8000</code>.</p>` +
      `</div>`;
  }
}

boot();


/* Mobile landscape media: identify real image/video dimensions, including carousel slides. */
function initMobileLandscapeMedia() {
  const grids = ['work-grid', 'activity-grid'];
  const mark = (media) => {
    if (!media || !media.matches('img.media-fg, video.media-fg')) return;
    const slide = media.closest('.carousel-slide');
    if (!slide || !grids.some(id => slide.closest('#' + id))) return;
    const w = media.tagName === 'VIDEO' ? media.videoWidth : media.naturalWidth;
    const h = media.tagName === 'VIDEO' ? media.videoHeight : media.naturalHeight;
    if (!w || !h) return;
    slide.classList.toggle('mobile-landscape-media', w > h);
    slide.classList.toggle('mobile-portrait-media', w <= h);
  };
  document.addEventListener('load', e => mark(e.target), true);
  document.addEventListener('loadedmetadata', e => mark(e.target), true);
  const refresh = () => document.querySelectorAll('#work-grid .media-fg, #activity-grid .media-fg').forEach(mark);
  refresh();
  const observer = new MutationObserver(refresh);
  grids.forEach(id => {
    const grid = document.getElementById(id);
    if (grid) observer.observe(grid, {childList: true, subtree: true});
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMobileLandscapeMedia();
});
