/* ==========================================================================
   Studio PEPS — Rendu dynamique du site public & Éditeur visuel en direct
   ========================================================================== */

(function () {
  "use strict";

  const Store = window.PepsStore;
  const esc = Store.escapeHtml;
  const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
  const CATEGORY_META = {
    all: { label: "Tous", color: "#4e3563" },
    posture: { label: "Posture", color: "#7e5a9b" },
    fitball: { label: "Fitball", color: "#a58cc2" },
    stretch: { label: "Stretch Yoga", color: "#cbb6df" },
    maternite: { label: "Pré & Postnatal", color: "#e6b3c6" }
  };

  let content = Store.loadContent();
  let activeFilter = "all";
  let activeMobileDay = "Lundi";
  let isInlineEditing = false;

  /* ── Icônes SVG légères (zéro dépendance CDN) ── */
  const ICONS = {
    pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
    bike: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-8h5l3 8M10 9l-2-3m7 3 2-3"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14c2.4.2 4.5 1.8 4.5 4.2"/></svg>`,
    sparkle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 13l4 4L19 7"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>`,
    card: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>`,
    split: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M5 8h14M5 16h14"/></svg>`,
    gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-1.5-3-5-3-5-1s3 1 5 1zm0 0c1.5-3 5-3 5-1s-3 1-5 1z"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L9.1 11a16 16 0 0 0 3.9 3.9l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
    star: `<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14M13 5l7 7-7 7"/></svg>`
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(message) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("is-visible"), 3000);
  }

  function formatTimeFr(hhmm) {
    return String(hhmm || "").replace(":", "h");
  }

  function isLightColor(hex) {
    const clean = String(hex || "").replace("#", "");
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 170;
  }

  /* ── Rendu complet ── */
  function renderAll() {
    Store.applyThemeVars(content.theme);
    document.title = `${content.meta.siteName} — ${content.meta.tagline}`;

    // Top bar
    const topBar = $("topbar");
    if (topBar) topBar.style.display = content.topBar.enabled === false ? "none" : "";
    $("topbar-contacts").innerHTML = `
      <a class="topbar-link" href="tel:${esc(content.contact.phoneRaw)}">${ICONS.phone}<span>${esc(content.contact.phone)}</span></a>
      <a class="topbar-link" href="mailto:${esc(content.contact.emailPrimary)}">${ICONS.mail}<span>${esc(content.contact.emailPrimary)}</span></a>
      <span class="topbar-link">${ICONS.pin}<span>${esc(content.contact.addressLine1)} · ${esc(content.contact.addressLine2)}</span></span>
    `;
    $("topbar-fb").href = content.contact.facebookUrl;
    const topIg = $("topbar-ig");
    if (topIg) {
      topIg.href = content.contact.instagramUrl || "https://www.instagram.com/studiopeps/";
      topIg.style.display = content.contact.instagramUrl === "" ? "none" : "";
    }
    $("topbar-mail").href = `mailto:${content.contact.emailPrimary}`;
    const fabCall = $("fab-call-link");
    const fabSms = $("fab-sms-link");
    if (fabCall) fabCall.href = `tel:${content.contact.phoneRaw}`;
    if (fabSms) fabSms.href = `sms:${content.contact.phoneRaw}`;

    // Branding / Nav
    const logoSrc = content.branding.logo || "assets/images/logo-studiopeps-transparent.png";
    $("nav-logo").src = logoSrc;
    $("nav-logo").style.display = content.branding.showLogoInHeader === false ? "none" : "";
    $("welcome-logo").src = logoSrc;
    $("footer-logo").src = logoSrc;
    $("nav-site-name").textContent = content.meta.siteName;
    $("nav-tagline").textContent = content.meta.tagline;
    $("footer-site-name").textContent = content.meta.siteName;
    $("footer-tagline").textContent = content.meta.tagline;
    $("nav-cta").href = content.booking.url;
    $("mobile-cta").href = content.booking.url;

    // Hero
    $("hero-bg-img").src = content.hero.backgroundImage;
    $("hero-bg-img").alt = content.hero.backgroundAlt || "Intérieur du Studio PEPS";
    $("hero-eyebrow").textContent = content.hero.eyebrow;
    $("hero-title").textContent = content.hero.title;
    $("hero-subtitle").textContent = content.hero.subtitle;
    $("hero-primary-cta").href = content.hero.primaryCtaUrl || content.booking.url;
    $("hero-primary-cta-label").textContent = content.hero.primaryCtaLabel;
    $("hero-secondary-cta").href = content.hero.secondaryCtaTarget || "#studio";
    $("hero-secondary-cta-label").textContent = content.hero.secondaryCtaLabel;
    $("hero-stats").innerHTML = (content.hero.highlights || []).map(item => `
      <div class="hero-stat">
        <span class="hero-stat-value">${esc(item.value)}</span>
        <span class="hero-stat-label">${esc(item.label)}</span>
      </div>
    `).join("");

    // Bienvenue
    $("welcome-eyebrow").textContent = content.welcome.eyebrow;
    $("welcome-title").textContent = content.welcome.title;
    $("welcome-lead").textContent = content.welcome.lead;
    $("welcome-quote").textContent = content.welcome.quote;
    const valuesEl = $("values-strip");
    if (valuesEl && Array.isArray(content.welcome.values) && content.welcome.values.length) {
      valuesEl.style.display = "";
      valuesEl.innerHTML = `
        <h3 class="values-heading">${esc(content.welcome.valuesTitle || "Nos valeurs")}</h3>
        <div class="values-list">
          ${content.welcome.values.map(v => `
            <div class="value-row">
              <div class="value-row-title">${esc(v.title)}</div>
              <div class="value-row-desc">${esc(v.description)}</div>
            </div>
          `).join("")}
        </div>
      `;
    } else if (valuesEl) {
      valuesEl.style.display = "none";
    }
    $("pillars-grid").innerHTML = (content.welcome.pillars || []).map(p => `
      <article class="pillar-card">
        <div class="pillar-num">${esc(p.number)}</div>
        <h3 class="pillar-title">${esc(p.title)}</h3>
        <p class="pillar-desc">${esc(p.description)}</p>
      </article>
    `).join("");

    // Le Studio & Concept
    $("studio-eyebrow").textContent = content.studio.eyebrow;
    $("studio-title").textContent = content.studio.title;
    $("studio-heading").textContent = content.studio.studioHeading;
    $("concept-heading").textContent = content.studio.conceptHeading;
    $("studio-interior-img").src = content.studio.interiorImage;
    $("studio-interior-img").alt = content.studio.interiorAlt || "Intérieur du studio";
    $("studio-courtyard-img").src = content.studio.courtyardImage;
    $("studio-courtyard-img").alt = content.studio.courtyardAlt || "Cour d'entrée du studio";
    $("studio-paragraphs").innerHTML = (content.studio.studioParagraphs || []).map(t => `<p>${esc(t)}</p>`).join("");
    $("concept-paragraphs").innerHTML = (content.studio.conceptParagraphs || []).map(t => `<p>${esc(t)}</p>`).join("");
    $("perks-grid").innerHTML = (content.studio.perks || []).map(pk => `
      <div class="perk-card">
        <div class="perk-icon">${ICONS[pk.icon] || ICONS.sparkle}</div>
        <div>
          <div class="perk-title">${esc(pk.title)}</div>
          <div class="perk-text">${esc(pk.text)}</div>
        </div>
      </div>
    `).join("");

    // Les Cours
    $("courses-eyebrow").textContent = content.coursesSection.eyebrow;
    $("courses-title").textContent = content.coursesSection.title;
    $("courses-intro").textContent = content.coursesSection.intro;
    renderCourses();

    // La Coach
    $("coach-eyebrow").textContent = content.coach.eyebrow;
    $("coach-title").textContent = content.coach.title;
    $("coach-role").textContent = content.coach.role;
    $("coach-img").src = content.coach.image;
    $("coach-img").alt = content.coach.imageAlt || content.coach.title;
    $("coach-paragraphs").innerHTML = (content.coach.paragraphs || []).map(t => `<p>${esc(t)}</p>`).join("");
    $("coach-signature").textContent = content.coach.signature;
    $("credentials-grid").innerHTML = (content.coach.credentials || []).map(c => `
      <div class="credential-item">
        <div class="credential-year">${esc(c.year)}</div>
        <div class="credential-label">${esc(c.label)}</div>
      </div>
    `).join("");

    // Planning
    $("planning-eyebrow").textContent = content.planningSection.eyebrow;
    $("planning-title").textContent = content.planningSection.title;
    $("planning-intro").textContent = content.planningSection.intro;
    $("planning-note-text").textContent = content.planningSection.note;
    $("planning-book-btn").href = content.booking.url;
    renderPlanning();

    // Tarifs & Réservations
    $("pricing-eyebrow").textContent = content.pricingSection.eyebrow;
    $("pricing-title").textContent = content.pricingSection.title;
    $("pricing-intro").textContent = content.pricingSection.intro;
    renderPricing();
    $("booking-title").textContent = content.booking.title;
    $("booking-text").textContent = content.booking.text;
    $("booking-trial").textContent = content.booking.trialText;
    $("booking-cta").href = content.booking.url;
    $("booking-cta-label").textContent = content.booking.ctaLabel;

    // Avis clients
    $("testimonials-eyebrow").textContent = content.testimonialsSection.eyebrow;
    $("testimonials-title").textContent = content.testimonialsSection.title;
    $("google-reviews-btn").href = content.testimonialsSection.googleReviewsUrl;
    $("google-reviews-label").textContent = content.testimonialsSection.googleReviewsLabel;
    $("testimonials-grid").innerHTML = (content.testimonials || []).map(t => {
      const stars = Array(Math.max(1, Math.min(5, Number(t.rating) || 5))).fill(ICONS.star).join("");
      const initial = (t.author || "S").charAt(0).toUpperCase();
      return `
        <article class="testimonial-card">
          <div class="testimonial-stars" aria-label="${t.rating || 5} étoiles sur 5">${stars}</div>
          <blockquote class="testimonial-quote">« ${esc(t.quote)} »</blockquote>
          <div class="testimonial-author">
            <div class="testimonial-avatar">${esc(initial)}</div>
            <div>
              <div class="testimonial-name">${esc(t.author)}</div>
              <div class="testimonial-course">${esc(t.course || "Élève Studio PEPS")}</div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    // Contact
    $("contact-eyebrow").textContent = content.contact.eyebrow;
    $("contact-title").textContent = content.contact.title;
    $("contact-intro").textContent = content.contact.intro;
    $("contact-list").innerHTML = `
      <div class="contact-row">
        <div class="contact-row-icon">${ICONS.pin}</div>
        <div>
          <div class="contact-row-label">Adresse du studio</div>
          <div class="contact-row-value">${esc(content.contact.addressLine1)}, ${esc(content.contact.addressLine2)}</div>
          <div class="contact-row-sub">${esc(content.contact.accessNote)}</div>
        </div>
      </div>
      <div class="contact-row">
        <div class="contact-row-icon">${ICONS.phone}</div>
        <div>
          <div class="contact-row-label">Téléphone</div>
          <div class="contact-row-value"><a href="tel:${esc(content.contact.phoneRaw)}">${esc(content.contact.phone)}</a></div>
        </div>
      </div>
      <div class="contact-row">
        <div class="contact-row-icon">${ICONS.mail}</div>
        <div>
          <div class="contact-row-label">E-mail</div>
          <div class="contact-row-value"><a href="mailto:${esc(content.contact.emailPrimary)}">${esc(content.contact.emailPrimary)}</a></div>
          ${content.contact.emailTrial ? `<div class="contact-row-sub">Cours d’essai : <a href="mailto:${esc(content.contact.emailTrial)}">${esc(content.contact.emailTrial)}</a></div>` : ""}
        </div>
      </div>
      <div class="contact-row">
        <div class="contact-row-icon">${ICONS.instagram}</div>
        <div>
          <div class="contact-row-label">Instagram</div>
          <div class="contact-row-value"><a href="${esc(content.contact.instagramUrl || "https://www.instagram.com/studiopeps/")}" target="_blank" rel="noopener">${esc(content.contact.instagramLabel || "@studiopeps")}</a></div>
        </div>
      </div>
    `;
    const mapQuery = encodeURIComponent(content.contact.googleMapsEmbedQuery || "34 rue Carnot, 64000 Pau, France");
    const mapEl = $("contact-map");
    if (mapEl.getAttribute("data-query") !== mapQuery) {
      mapEl.src = `https://maps.google.com/maps?q=${mapQuery}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
      mapEl.setAttribute("data-query", mapQuery);
    }
    $("contact-map-link").href = content.contact.googleMapsLink;

    // Formulaire liste de cours
    const visibleCourses = (content.courses || []).filter(c => c.visible !== false);
    $("cf-course").innerHTML = `
      <option value="Cours d'essai / Renseignement général">Cours d’essai / Renseignement général</option>
      ${visibleCourses.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
    `;

    // Footer
    $("footer-contacts").innerHTML = `
      <li><a href="tel:${esc(content.contact.phoneRaw)}">${esc(content.contact.phone)}</a></li>
      <li><a href="mailto:${esc(content.contact.emailPrimary)}">${esc(content.contact.emailPrimary)}</a></li>
      <li><span>${esc(content.contact.addressLine1)}<br>${esc(content.contact.addressLine2)}</span></li>
    `;
    $("footer-book-link").href = content.booking.url;
    $("footer-fb-link").href = content.contact.facebookUrl;
    const footerIg = $("footer-ig-link");
    if (footerIg) footerIg.href = content.contact.instagramUrl || "https://www.instagram.com/studiopeps/";
    $("footer-reviews-link").href = content.testimonialsSection.googleReviewsUrl;
    $("footer-copy").textContent = `© ${content.meta.copyrightYear} ${content.meta.siteName} — ${content.contact.addressLine1}, ${content.contact.addressLine2}`;

    syncAdminUiState();
  }

  function renderCourses() {
    const visible = (content.courses || []).filter(c => c.visible !== false);
    $("courses-grid").innerHTML = visible.map(c => {
      const badgeClass = isLightColor(c.color) ? "course-badge course-badge--light-bg" : "course-badge";
      return `
        <article class="course-card">
          <div class="course-media">
            <img src="${esc(c.image)}" alt="${esc(c.imageAlt || c.name)}" loading="lazy">
            <span class="${badgeClass}" style="background:${esc(c.color || "#7e5a9b")}">${esc(c.shortTag || c.name)}</span>
          </div>
          <div class="course-body">
            <div class="course-meta">
              <span>${esc(c.duration || "50 min")}</span>
              <span class="course-meta-dot"></span>
              <span>${esc(c.level || "Tous niveaux")}</span>
            </div>
            <h3 class="course-title">${esc(c.name)}</h3>
            <p class="course-summary">${esc(c.summary)}</p>
            <div class="course-footer">
              <button type="button" class="course-link" data-course-id="${esc(c.id)}">
                En savoir plus ${ICONS.arrow}
              </button>
              <button type="button" class="course-slot-jump" data-jump-category="${esc(c.category)}">
                Voir les créneaux
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderPlanning() {
    const schedule = (content.schedule || []).slice().sort((a, b) => a.start.localeCompare(b.start));

    // Filtres
    const counts = { all: schedule.length, posture: 0, fitball: 0, stretch: 0, maternite: 0 };
    schedule.forEach(s => { if (counts[s.category] !== undefined) counts[s.category]++; });

    $("planning-filters").innerHTML = Object.keys(CATEGORY_META).map(key => {
      const meta = CATEGORY_META[key];
      const active = activeFilter === key ? "is-active" : "";
      const dotColor = key === "all" ? (activeFilter === "all" ? "#ffffff" : meta.color) : meta.color;
      return `
        <button type="button" class="filter-pill ${active}" data-filter="${key}">
          <span class="filter-dot" style="background:${dotColor}"></span>
          ${esc(meta.label)}
          <span class="filter-count">(${counts[key] || 0})</span>
        </button>
      `;
    }).join("");

    // Onglets mobile
    $("mobile-day-tabs").innerHTML = DAYS.map(day => `
      <button type="button" class="day-tab ${activeMobileDay === day ? "is-active" : ""}" data-mobile-day="${day}">
        ${day.slice(0, 3)}.
      </button>
    `).join("");

    // Grille 5 jours
    $("planning-board").innerHTML = DAYS.map(day => {
      const slots = schedule.filter(s => s.day === day && (activeFilter === "all" || s.category === activeFilter));
      const isMobileActive = activeMobileDay === day ? "is-mobile-active" : "";
      return `
        <div class="day-column ${isMobileActive}">
          <div class="day-header">
            <h3>${day}</h3>
            <span>${slots.length} cours</span>
          </div>
          <div class="day-slots">
            ${slots.length ? slots.map(slot => `
              <button type="button" class="slot-card slot-card--${esc(slot.category)}" data-slot-id="${esc(slot.id)}">
                <span class="slot-time">${formatTimeFr(slot.start)} – ${formatTimeFr(slot.end)}</span>
                <span class="slot-title">${esc(slot.title)}</span>
                ${slot.note ? `<span class="slot-note">${esc(slot.note)}</span>` : ""}
              </button>
            `).join("") : `<div class="slot-empty">Aucun créneau pour ce filtre</div>`}
          </div>
        </div>
      `;
    }).join("");
  }

  function renderPricing() {
    $("pricing-grid").innerHTML = (content.pricing || []).map(p => {
      const unit = Store.formatUnitPrice(p.price, p.sessions);
      return `
        <article class="price-card ${p.featured ? "is-featured" : ""}" data-accent="${esc(p.accent || "navy")}">
          ${p.badge ? `<span class="price-badge">${esc(p.badge)}</span>` : ""}
          <h3 class="price-name">${esc(p.name)}</h3>
          ${p.subtitle ? `<p class="price-subtitle">${esc(p.subtitle)}</p>` : ""}
          <div class="price-amount">${Store.formatPriceEuro(p.price)}</div>
          <div class="price-unit">${esc(unit)}</div>
          <div class="price-validity">${esc(p.validity)}</div>
          <a class="btn ${p.featured ? "btn-primary" : "btn-outline"}" href="${esc(content.booking.url)}" target="_blank" rel="noopener">
            Choisir
          </a>
        </article>
      `;
    }).join("");

    $("conditions-grid").innerHTML = (content.conditions || []).map(c => `
      <div class="condition-item">
        <div class="condition-icon">${ICONS[c.icon] || ICONS.check}</div>
        <span>${esc(c.text)}</span>
      </div>
    `).join("");
  }

  /* ── Modales ── */
  function openModal(id) {
    const m = $(id);
    if (!m) return;
    m.classList.add("is-open");
    m.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    document.querySelectorAll(".modal.is-open").forEach(m => {
      m.classList.remove("is-open");
      m.setAttribute("aria-hidden", "true");
    });
    document.body.style.overflow = "";
  }

  const PAGE_GROUPS = {
    accueil: ["accueil", "methode", "avis"],
    studio: ["studio"],
    cours: ["cours"],
    coach: ["coach"],
    planning: ["planning"],
    tarifs: ["tarifs"],
    contact: ["contact"]
  };
  let activePage = "accueil";

  function resolvePageFromHash(rawHash) {
    const h = String(rawHash || "").replace(/^#/, "").trim().toLowerCase();
    if (!h || h === "accueil" || h === "methode" || h === "avis" || h === "admin") return "accueil";
    if (h === "reservations") return "tarifs";
    if (PAGE_GROUPS[h]) return h;
    return "accueil";
  }

  function showPage(pageKey, options) {
    const opts = Object.assign({ updateHash: true, scrollToId: null }, options);
    const key = PAGE_GROUPS[pageKey] ? pageKey : "accueil";
    activePage = key;
    const visibleIds = PAGE_GROUPS[key];

    document.querySelectorAll("main > section").forEach(sec => {
      const show = visibleIds.includes(sec.id);
      sec.classList.toggle("is-page-active", show);
      if (show) {
        sec.querySelectorAll(".reveal").forEach(el => el.classList.add("is-visible"));
      }
    });

    document.querySelectorAll(".nav-link").forEach(link => {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${key}`);
    });

    if (opts.updateHash) {
      const targetHash = opts.scrollToId ? `#${opts.scrollToId}` : `#${key}`;
      if (window.location.hash !== targetHash) {
        history.pushState(null, "", targetHash);
      }
    }

    if (opts.scrollToId && $(opts.scrollToId)) {
      setTimeout(() => $(opts.scrollToId).scrollIntoView({ behavior: "smooth" }), 40);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function matchSlotToCourse(slot, course) {
    if (!slot || !course) return false;
    if (slot.courseId) return slot.courseId === course.id;
    const t = String(slot.title || "").toLowerCase();
    if (course.id === "posture-seniors") return t.includes("senior") || t.includes("douce");
    if (course.id === "posture") return t.includes("posture") && !t.includes("senior") && !t.includes("douce");
    if (course.id === "yoga-prenatal") return t.includes("prénatal") || t.includes("prenatal");
    if (course.id === "yoga-postnatal") return t.includes("postnatal") || t.includes("post-natal");
    if (course.id === "fitball") return t.includes("fitball");
    if (course.id === "stretch-yoga") return t.includes("stretch");
    return slot.category === course.category;
  }

  function openCourseModal(courseId) {
    const course = (content.courses || []).find(c => c.id === courseId);
    if (!course) return;
    $("course-modal-img").src = course.image;
    $("course-modal-img").alt = course.imageAlt || course.name;
    $("course-modal-tag").textContent = `${course.shortTag} · ${course.duration} · ${course.level}`;
    $("course-modal-title").textContent = course.name;
    $("course-modal-text").innerHTML = (course.details || [course.summary]).map(p => `<p>${esc(p)}</p>`).join("");
    const slots = (content.schedule || [])
      .filter(s => matchSlotToCourse(s, course))
      .slice()
      .sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        return dayDiff !== 0 ? dayDiff : String(a.start || "").localeCompare(String(b.start || ""));
      });
    $("course-modal-slots").innerHTML = slots.length
      ? slots.map(s => `<span class="modal-slot-chip">${esc(s.day)} · ${formatTimeFr(s.start)} – ${formatTimeFr(s.end)}</span>`).join("")
      : `<span class="modal-slot-chip">Consultez le planning complet</span>`;
    $("course-modal-book").href = content.booking.url;
    $("course-modal-trial").onclick = () => {
      closeAllModals();
      showPage("contact");
      $("cf-course").value = course.name;
      $("cf-message").value = `Bonjour Sandra, je souhaiterais réserver un cours d'essai en ${course.name}.`;
      setTimeout(() => $("cf-name").focus(), 120);
    };
    openModal("course-modal");
  }

  function openSlotModal(slotId) {
    const slot = (content.schedule || []).find(s => s.id === slotId);
    if (!slot) return;
    const course = (content.courses || []).find(c => c.id === slot.courseId);
    $("slot-modal-day").textContent = slot.day;
    $("slot-modal-title").textContent = slot.title;
    $("slot-modal-time").textContent = `${formatTimeFr(slot.start)} – ${formatTimeFr(slot.end)}${slot.note ? " · " + slot.note : ""}`;
    $("slot-modal-desc").textContent = course ? course.summary : "Séance en petit groupe (10 personnes max) au Studio PEPS.";
    $("slot-modal-book").href = content.booking.url;
    $("slot-modal-trial").onclick = () => {
      closeAllModals();
      showPage("contact");
      if (course) $("cf-course").value = course.name;
      $("cf-message").value = `Bonjour Sandra, je souhaiterais essayer le cours « ${slot.title} » du ${slot.day} (${formatTimeFr(slot.start)} – ${formatTimeFr(slot.end)}).`;
      setTimeout(() => $("cf-name").focus(), 120);
    };
    openModal("slot-modal");
  }

  function openLegalModal(type) {
    if (type === "privacy") {
      $("legal-modal-title").textContent = "Politique de confidentialité";
      $("legal-modal-content").innerHTML = `
        <p>Dans le cadre de cette maquette de démonstration, les données saisies via le formulaire de contact sont enregistrées localement dans votre navigateur afin de simuler la boîte de réception de l’espace administrateur.</p>
        <p>Lors de la mise en ligne définitive du site Studio PEPS, les informations recueillies (nom, e-mail, téléphone, message) seront exclusivement destinées à répondre aux demandes de renseignements ou de cours d’essai, conformément au RGPD.</p>
        <p>Pour toute demande de suppression ou de modification : <strong>${esc(content.contact.emailPrimary)}</strong>.</p>
      `;
    } else {
      $("legal-modal-title").textContent = "Mentions légales";
      $("legal-modal-content").innerHTML = `
        <p><strong>Éditeur du site :</strong> ${esc(content.meta.siteName)} — ${esc(content.coach.title)}</p>
        <p><strong>Adresse :</strong> ${esc(content.contact.addressLine1)}, ${esc(content.contact.addressLine2)}</p>
        <p><strong>Téléphone :</strong> ${esc(content.contact.phone)}<br><strong>E-mail :</strong> ${esc(content.contact.emailPrimary)}</p>
        <p><strong>Réservations en ligne :</strong> plateforme externe SuperSaaS.</p>
        <p style="font-size:0.84rem; color:var(--ink-muted);">Note : les informations juridiques définitives (SIRET, hébergeur) seront complétées avant la mise en production officielle.</p>
      `;
    }
    openModal("legal-modal");
  }

  /* ── Gestion Administrateur & Édition directe en ligne ── */
  function syncAdminUiState() {
    const logged = Store.isAuthenticated();
    document.body.classList.toggle("is-admin-logged", logged);
    document.body.classList.toggle("is-admin-editing", logged && isInlineEditing);
    const navBtn = $("nav-admin-btn");
    if (navBtn) {
      navBtn.classList.toggle("is-logged", logged);
      navBtn.title = logged ? "Ouvrir le tableau de bord administrateur" : "Espace administrateur";
    }
    const toggleBtn = $("toggle-inline-edit-btn");
    if (toggleBtn) {
      toggleBtn.classList.toggle("is-active", isInlineEditing);
      toggleBtn.textContent = isInlineEditing ? "✓ Quitter l'édition" : "✏️ Éditer en direct";
    }

    document.querySelectorAll("[data-edit-path]").forEach(el => {
      if (logged && isInlineEditing) {
        el.setAttribute("contenteditable", "plaintext-only");
        el.setAttribute("spellcheck", "true");
      } else {
        el.removeAttribute("contenteditable");
      }
    });
  }

  function setByPath(obj, path, value) {
    const keys = path.split(".");
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!cur[keys[i]]) cur[keys[i]] = {};
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
  }

  function openAdminEntry() {
    if (Store.isAuthenticated()) {
      window.location.href = "admin.html";
    } else {
      $("login-error").className = "form-status";
      $("login-error").textContent = "";
      openModal("login-modal");
      setTimeout(() => $("login-user").focus(), 120);
    }
  }

  /* ── Liaison des événements ── */
  function bindEvents() {
    // Scroll header shadow & active nav
    const header = $("site-header");
    window.addEventListener("scroll", () => {
      header.classList.toggle("is-scrolled", window.scrollY > 36);
    }, { passive: true });

    // Mobile drawer
    const drawer = $("mobile-drawer");
    const closeDrawer = () => {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
    };
    $("burger-btn").addEventListener("click", () => {
      drawer.classList.add("is-open");
      drawer.setAttribute("aria-hidden", "false");
    });
    $("mobile-close-btn").addEventListener("click", closeDrawer);
    $("mobile-drawer-backdrop").addEventListener("click", closeDrawer);
    drawer.querySelectorAll("a").forEach(a => a.addEventListener("click", closeDrawer));
    $("mobile-admin-btn").addEventListener("click", () => {
      closeDrawer();
      openAdminEntry();
    });

    // Bouton flottant Appel / SMS (smartphone)
    const fabWrap = $("mobile-contact-fab");
    const fabToggle = $("mobile-fab-toggle");
    const fabMenu = $("mobile-fab-menu");
    if (fabWrap && fabToggle && fabMenu) {
      const closeFab = () => {
        fabWrap.classList.remove("is-open");
        fabToggle.setAttribute("aria-expanded", "false");
        fabMenu.setAttribute("aria-hidden", "true");
      };
      fabToggle.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const open = !fabWrap.classList.contains("is-open");
        fabWrap.classList.toggle("is-open", open);
        fabToggle.setAttribute("aria-expanded", String(open));
        fabMenu.setAttribute("aria-hidden", String(!open));
      });
      fabMenu.querySelectorAll("a").forEach(a => a.addEventListener("click", closeFab));
      document.addEventListener("click", (ev) => {
        if (!ev.target.closest("#mobile-contact-fab")) closeFab();
      });
    }

    // Délégation clics (navigation multi-pages, cours, planning, filtres, modales)
    document.addEventListener("click", (ev) => {
      const hashLink = ev.target.closest('a[href^="#"]');
      if (hashLink) {
        const href = hashLink.getAttribute("href");
        if (href && href.length > 1) {
          ev.preventDefault();
          const targetId = href.slice(1).toLowerCase();
          const page = resolvePageFromHash(targetId);
          const scrollSub = (targetId === "methode" || targetId === "avis" || targetId === "reservations") ? targetId : null;
          showPage(page, { updateHash: true, scrollToId: scrollSub });
          closeDrawer();
          return;
        }
      }
      const closeTarget = ev.target.closest("[data-close-modal]");
      if (closeTarget) {
        closeAllModals();
        return;
      }
      const courseBtn = ev.target.closest("[data-course-id]");
      if (courseBtn) {
        openCourseModal(courseBtn.dataset.courseId);
        return;
      }
      const jumpBtn = ev.target.closest("[data-jump-category]");
      if (jumpBtn) {
        activeFilter = jumpBtn.dataset.jumpCategory || "all";
        renderPlanning();
        showPage("planning");
        return;
      }
      const filterBtn = ev.target.closest("[data-filter]");
      if (filterBtn) {
        activeFilter = filterBtn.dataset.filter;
        renderPlanning();
        return;
      }
      const dayTab = ev.target.closest("[data-mobile-day]");
      if (dayTab) {
        activeMobileDay = dayTab.dataset.mobileDay;
        renderPlanning();
        return;
      }
      const slotBtn = ev.target.closest("[data-slot-id]");
      if (slotBtn) {
        openSlotModal(slotBtn.dataset.slotId);
        return;
      }
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closeAllModals();
      if (ev.ctrlKey && ev.shiftKey && ev.key.toLowerCase() === "a") {
        ev.preventDefault();
        openAdminEntry();
      }
    });

    // Impression planning
    $("print-planning-btn").addEventListener("click", () => window.print());

    // Modales légales
    $("open-legal-btn").addEventListener("click", () => openLegalModal("legal"));
    $("open-privacy-btn").addEventListener("click", () => openLegalModal("privacy"));

    // Admin triggers
    $("nav-admin-btn").addEventListener("click", openAdminEntry);
    $("footer-admin-btn").addEventListener("click", openAdminEntry);

    // Login form
    $("login-pass-toggle").addEventListener("click", () => {
      const input = $("login-pass");
      input.type = input.type === "password" ? "text" : "password";
    });

    $("login-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const res = await Store.login($("login-user").value, $("login-pass").value);
      if (res.ok) {
        closeAllModals();
        syncAdminUiState();
        showToast("Bienvenue Sandra ! Vous pouvez modifier le site.");
        setTimeout(() => { window.location.href = "admin.html"; }, 450);
      } else {
        const err = $("login-error");
        err.textContent = res.error;
        err.className = "form-status is-error";
      }
    });

    // Barre flottante admin
    $("toggle-inline-edit-btn").addEventListener("click", () => {
      isInlineEditing = !isInlineEditing;
      syncAdminUiState();
      showToast(isInlineEditing
        ? "Cliquez sur n'importe quel texte encadré pour le modifier."
        : "Mode édition en direct désactivé.");
    });

    $("float-logout-btn").addEventListener("click", async () => {
      await Store.logout();
      isInlineEditing = false;
      syncAdminUiState();
      showToast("Déconnexion réussie.");
    });

    // Sauvegarde automatique en mode édition directe
    document.addEventListener("focusout", async (ev) => {
      if (!isInlineEditing) return;
      const el = ev.target.closest("[data-edit-path]");
      if (!el) return;
      const path = el.dataset.editPath;
      const val = el.textContent.trim();
      setByPath(content, path, val);
      const res = await Store.saveContent(content);
      if (res.ok) {
        content = res.content;
        showToast("Modification enregistrée en ligne ✓");
      } else {
        showToast(res.error);
      }
    });

    // Changement rapide photo Hero depuis le mode édition directe
    $("hero-quick-photo-btn").addEventListener("click", () => $("hero-quick-photo-input").click());
    $("hero-quick-photo-input").addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await Store.compressImageFile(file, { maxWidth: 1600, maxHeight: 1100, quality: 0.82 });
        content.hero.backgroundImage = dataUrl;
        const res = await Store.saveContent(content);
        if (res.ok) {
          content = res.content;
          $("hero-bg-img").src = content.hero.backgroundImage;
          showToast("Photo d'intérieur publiée ✓");
        } else {
          showToast(res.error);
        }
      } catch (err) {
        showToast(err.message);
      }
      ev.target.value = "";
    });

    // Formulaire de contact -> Inbox Admin (Cloudflare KV en ligne)
    $("contact-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const name = $("cf-name").value.trim();
      const email = $("cf-email").value.trim();
      const phone = $("cf-phone").value.trim();
      const course = $("cf-course").value;
      const message = $("cf-message").value.trim();
      const status = $("contact-form-status");

      if (!name || !email || !message) {
        status.className = "form-status is-error";
        status.textContent = "Merci de renseigner votre nom, votre e-mail et votre message.";
        return;
      }
      const res = await Store.addMessage({ name, email, phone, course, message });
      if (!res.ok) {
        status.className = "form-status is-error";
        status.textContent = res.error || "Erreur lors de l'envoi du message.";
        return;
      }
      ev.target.reset();
      status.className = "form-status is-success";
      status.innerHTML = `Merci ${esc(name)} ! Votre demande a bien été transmise à Sandra. <a href="mailto:${esc(content.contact.emailPrimary)}?subject=${encodeURIComponent("Studio PEPS — " + course)}&body=${encodeURIComponent(message)}" style="font-weight:700; color:#1c5f3a; text-decoration:underline;">Envoyer aussi par e-mail</a>`;
    });

    // Synchronisation instantanée si admin.html modifie le contenu dans un autre onglet
    window.addEventListener("storage", (ev) => {
      if (ev.key === Store.CONTENT_KEY || ev.key === Store.AUTH_SESSION_KEY) {
        content = Store.loadContent();
        renderAll();
      }
    });

    // Boutons précédent / suivant du navigateur
    window.addEventListener("hashchange", () => {
      const targetId = window.location.hash.replace(/^#/, "").toLowerCase();
      const scrollSub = (targetId === "methode" || targetId === "avis" || targetId === "reservations") ? targetId : null;
      showPage(resolvePageFromHash(targetId), { updateHash: false, scrollToId: scrollSub });
    });

    // Apparition fluide sur la page active
    const reveals = Array.from(document.querySelectorAll(".reveal"));
    function checkReveals() {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      reveals.forEach(el => {
        if (el.classList.contains("is-visible")) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh + 40) {
          el.classList.add("is-visible");
        }
      });
    }
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.01, rootMargin: "0px 0px -10px 0px" });
      reveals.forEach(el => obs.observe(el));
      window.addEventListener("scroll", checkReveals, { passive: true });
      window.addEventListener("hashchange", () => setTimeout(checkReveals, 80));
      setTimeout(checkReveals, 120);
    } else {
      reveals.forEach(el => el.classList.add("is-visible"));
    }

    // Active nav scrollspy
    const sectionIds = ["studio", "cours", "coach", "planning", "tarifs", "contact"];
    if ("IntersectionObserver" in window) {
      const navObs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            document.querySelectorAll(".nav-link").forEach(link => {
              link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
            });
          }
        });
      }, { rootMargin: "-40% 0px -50% 0px" });
      sectionIds.forEach(id => {
        const s = $(id);
        if (s) navObs.observe(s);
      });
    }
  }

  /* ── Init (charge d'abord le contenu serveur Cloudflare KV si disponible) ── */
  renderAll();
  bindEvents();
  const initialHash = window.location.hash.replace(/^#/, "").toLowerCase();
  const initialScroll = (initialHash === "methode" || initialHash === "avis" || initialHash === "reservations") ? initialHash : null;
  showPage(resolvePageFromHash(initialHash), { updateHash: false, scrollToId: initialScroll });
  Store.init().then((state) => {
    content = state.content;
    renderAll();
    showPage(activePage, { updateHash: false });
    if (window.location.hash === "#admin") {
      openAdminEntry();
    }
  });
})();
