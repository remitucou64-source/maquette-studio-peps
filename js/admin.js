/* ==========================================================================
   Studio PEPS — Tableau de bord administrateur complet & intuitif
   ========================================================================== */

(function () {
  "use strict";

  const Store = window.PepsStore;
  const esc = Store.escapeHtml;
  const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
  const CATEGORIES = [
    { value: "posture", label: "Posture / Seniors / Douce" },
    { value: "fitball", label: "Fitball" },
    { value: "stretch", label: "Stretch Yoga" },
    { value: "maternite", label: "Yoga pré & postnatal" }
  ];
  const CONDITION_ICONS = [
    { value: "check", label: "Validation" },
    { value: "calendar", label: "Calendrier" },
    { value: "card", label: "Paiement" },
    { value: "split", label: "Plusieurs fois" },
    { value: "gift", label: "Cadeau / Essai" },
    { value: "clock", label: "Horloge / Annulation" }
  ];

  const TITLES = {
    dashboard: "Tableau de bord",
    texts: "Accueil & Textes",
    media: "Photos & Logo",
    courses: "Les Cours",
    planning: "Planning hebdomadaire",
    pricing: "Tarifs & Conditions",
    reviews: "Avis clients",
    contact: "Contact & Réseaux",
    theme: "Couleurs du site",
    messages: "Messages reçus",
    backup: "Sauvegarde & Publication"
  };

  let draft = Store.loadContent();
  let messages = Store.loadMessages();
  let activeTab = "dashboard";
  let isDirty = false;

  const $ = (id) => document.getElementById(id);

  function toast(text) {
    const el = $("adm-toast");
    el.textContent = text;
    el.classList.add("is-visible");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("is-visible"), 3000);
  }

  function markDirty() {
    isDirty = true;
    $("adm-dirty-pill").classList.add("is-visible");
  }

  function clearDirty() {
    isDirty = false;
    $("adm-dirty-pill").classList.remove("is-visible");
  }

  async function persist() {
    const btn = $("adm-save-btn");
    if (btn) btn.disabled = true;
    const res = await Store.saveContent(draft);
    if (btn) btn.disabled = false;
    if (res.ok) {
      draft = res.content;
      clearDirty();
      toast(Store.isServerMode()
        ? "Modifications publiées en ligne pour tous les visiteurs ✓"
        : "Modifications enregistrées localement ✓");
    } else {
      toast(res.error);
    }
  }

  async function updateMsgBadge() {
    messages = await Store.loadMessagesAsync();
    const unread = messages.filter(m => !m.read).length;
    const b = $("nav-msg-badge");
    if (unread > 0) {
      b.style.display = "inline-block";
      b.textContent = unread;
    } else {
      b.style.display = "none";
    }
  }

  function setTab(tab) {
    activeTab = tab;
    $("adm-page-title").textContent = TITLES[tab] || "Tableau de bord";
    document.querySelectorAll(".adm-nav-btn[data-tab]").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.tab === tab);
    });
    $("adm-sidebar").classList.remove("is-open");
    renderTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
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

  /* ── Rendu de chaque onglet ── */
  async function renderTab() {
    await updateMsgBadge();
    $("sb-logo").src = draft.branding.logo || "assets/images/logo-studiopeps-transparent.png";
    const body = $("adm-body");

    if (activeTab === "dashboard") {
      const unread = messages.filter(m => !m.read).length;
      const visibleCourses = (draft.courses || []).filter(c => c.visible !== false).length;
      body.innerHTML = `
        <div class="panel" style="background:linear-gradient(125deg, #5a3c73 0%, #8660ad 56%, #c88ba6 100%); color:#fff; border:none;">
          <h3 style="font-family:var(--font-display); font-size:2.1rem; color:#fff; margin-bottom:6px;">Bonjour Sandra 👋</h3>
          <p style="margin:0; color:rgba(255,255,255,0.86); max-width:650px;">
            Bienvenue dans votre espace de gestion Studio PEPS. Toutes vos modifications (textes, photos du studio, planning, tarifs, avis) s'enregistrent en un clic et apparaissent instantanément sur votre site.
          </p>
        </div>

        <div class="stats-grid">
          <div class="stat-card"><div class="stat-val">${visibleCourses}</div><div class="stat-lbl">Cours affichés</div></div>
          <div class="stat-card"><div class="stat-val">${(draft.schedule || []).length}</div><div class="stat-lbl">Créneaux / semaine</div></div>
          <div class="stat-card"><div class="stat-val">${(draft.pricing || []).length}</div><div class="stat-lbl">Formules & tarifs</div></div>
          <div class="stat-card"><div class="stat-val">${unread}</div><div class="stat-lbl">Message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}</div></div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Actions rapides</h3>
              <p class="panel-sub">Modifiez les éléments les plus courants en un clic.</p>
            </div>
          </div>
          <div class="quick-grid">
            <button type="button" class="quick-card" data-go-tab="media">
              <strong>🖼️ Changer une photo</strong>
              <span>Remplacez la photo d'intérieur de l'accueil, votre portrait ou les visuels de cours.</span>
            </button>
            <button type="button" class="quick-card" data-go-tab="planning">
              <strong>📅 Modifier le planning</strong>
              <span>Ajoutez, déplacez ou supprimez un créneau de la semaine facilement.</span>
            </button>
            <button type="button" class="quick-card" data-go-tab="pricing">
              <strong>💶 Mettre à jour les tarifs</strong>
              <span>Le prix par séance se recalcule tout seul pour éviter toute erreur.</span>
            </button>
            <button type="button" class="quick-card" data-go-tab="texts">
              <strong>✏️ Éditer les textes</strong>
              <span>Titre principal, présentation du studio, parcours de Sandra, accueil.</span>
            </button>
            <button type="button" class="quick-card" data-go-tab="reviews">
              <strong>⭐ Gérer les avis clients</strong>
              <span>Ajoutez de nouveaux témoignages d'élèves à tout moment.</span>
            </button>
            <a class="quick-card" href="index.html">
              <strong>✨ Édition directe sur le site</strong>
              <span>Ouvrez la page d'accueil avec la barre flottante « Éditer en direct ».</span>
            </a>
          </div>
        </div>

        <div class="notice ${Store.isServerMode() ? "notice--ok" : "notice--warn"}">
          ${Store.isServerMode()
            ? `<strong>Mode production actif (Cloudflare KV) :</strong> authentification sécurisée serveur (PBKDF2 + cookie HttpOnly), photos stockées sur Cloudflare et modifications publiées instantanément pour tous les visiteurs.`
            : `<strong>Mode local hors-ligne :</strong> ouvrez <strong>https://maquette-studio-peps.pages.dev/admin</strong> pour accéder au serveur sécurisé et publier vos modifications en direct.`}
        </div>
      `;
      body.querySelectorAll("[data-go-tab]").forEach(el => {
        el.addEventListener("click", () => setTab(el.dataset.goTab));
      });
      return;
    }

    if (activeTab === "texts") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Bandeau d'accueil (Hero)</h3><p class="panel-sub">Le texte affiché sur la photo d'intérieur du studio.</p></div></div>
          <div class="form-grid">
            <div class="field"><label>Nom du studio</label><input type="text" data-bind="meta.siteName" value="${esc(draft.meta.siteName)}"></div>
            <div class="field"><label>Slogan</label><input type="text" data-bind="meta.tagline" value="${esc(draft.meta.tagline)}"></div>
            <div class="field field--full"><label>Pastille supérieure</label><input type="text" data-bind="hero.eyebrow" value="${esc(draft.hero.eyebrow)}"></div>
            <div class="field field--full"><label>Grand titre</label><input type="text" data-bind="hero.title" value="${esc(draft.hero.title)}"></div>
            <div class="field field--full"><label>Sous-titre</label><textarea data-bind="hero.subtitle">${esc(draft.hero.subtitle)}</textarea></div>
            <div class="field"><label>Bouton principal</label><input type="text" data-bind="hero.primaryCtaLabel" value="${esc(draft.hero.primaryCtaLabel)}"></div>
            <div class="field"><label>Bouton secondaire</label><input type="text" data-bind="hero.secondaryCtaLabel" value="${esc(draft.hero.secondaryCtaLabel)}"></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Section Bienvenue & Philosophie</h3></div></div>
          <div class="form-grid">
            <div class="field"><label>Sur-titre</label><input type="text" data-bind="welcome.eyebrow" value="${esc(draft.welcome.eyebrow)}"></div>
            <div class="field"><label>Titre</label><input type="text" data-bind="welcome.title" value="${esc(draft.welcome.title)}"></div>
            <div class="field field--full"><label>Texte de présentation</label><textarea data-bind="welcome.lead">${esc(draft.welcome.lead)}</textarea></div>
            <div class="field field--full"><label>Citation mise en avant</label><input type="text" data-bind="welcome.quote" value="${esc(draft.welcome.quote)}"></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Le Studio & Le Concept</h3></div></div>
          <div class="form-grid">
            <div class="field"><label>Sur-titre</label><input type="text" data-bind="studio.eyebrow" value="${esc(draft.studio.eyebrow)}"></div>
            <div class="field"><label>Titre</label><input type="text" data-bind="studio.title" value="${esc(draft.studio.title)}"></div>
            <div class="field field--full"><label>Paragraphes « Le Studio » (1 ligne vide = nouveau paragraphe)</label><textarea style="min-height:130px;" id="studio-paras">${esc((draft.studio.studioParagraphs || []).join("\n\n"))}</textarea></div>
            <div class="field field--full"><label>Paragraphes « Le Concept » (1 ligne vide = nouveau paragraphe)</label><textarea style="min-height:130px;" id="concept-paras">${esc((draft.studio.conceptParagraphs || []).join("\n\n"))}</textarea></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">La Coach (Sandra)</h3></div></div>
          <div class="form-grid">
            <div class="field"><label>Nom affiché</label><input type="text" data-bind="coach.title" value="${esc(draft.coach.title)}"></div>
            <div class="field"><label>Fonction / diplôme</label><input type="text" data-bind="coach.role" value="${esc(draft.coach.role)}"></div>
            <div class="field field--full"><label>Histoire & parcours (1 ligne vide = nouveau paragraphe)</label><textarea style="min-height:180px;" id="coach-paras">${esc((draft.coach.paragraphs || []).join("\n\n"))}</textarea></div>
            <div class="field field--full"><label>Phrase signature</label><input type="text" data-bind="coach.signature" value="${esc(draft.coach.signature)}"></div>
          </div>
        </div>
      `;
      bindSimpleInputs();
      ["studio-paras", "concept-paras", "coach-paras"].forEach(id => {
        $(id).addEventListener("input", () => {
          const split = (val) => val.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
          if (id === "studio-paras") draft.studio.studioParagraphs = split($(id).value);
          if (id === "concept-paras") draft.studio.conceptParagraphs = split($(id).value);
          if (id === "coach-paras") draft.coach.paragraphs = split($(id).value);
          markDirty();
        });
      });
      return;
    }

    if (activeTab === "media") {
      const defaults = Store.getDefaultContent();
      const slots = [
        { key: "hero.backgroundImage", label: "Photo de fond d'accueil (intérieur du studio)", desc: "Affichée derrière « Un studio dédié au bien-être » — format paysage recommandé.", fallback: defaults.hero.backgroundImage },
        { key: "branding.logo", label: "Logo Studio PEPS", desc: "Affiché dans la barre de navigation, l'accueil et le pied de page.", fallback: defaults.branding.logo, contain: true, preserveAlpha: true },
        { key: "studio.interiorImage", label: "Photo principale — Intérieur du studio", desc: "Section Le Studio & Le Concept (format 4:3).", fallback: defaults.studio.interiorImage },
        { key: "studio.courtyardImage", label: "Photo secondaire — Cour & vélos", desc: "Superposée en bas à droite de la galerie studio.", fallback: defaults.studio.courtyardImage },
        { key: "coach.image", label: "Portrait de Sandra", desc: "Vraie photo actuelle récupérée depuis studiopeps.fr.", fallback: defaults.coach.image }
      ];
      body.innerHTML = `
        <div class="notice" style="margin-bottom:20px;">
          Importez directement vos propres photos depuis votre ordinateur ou téléphone : elles sont automatiquement redimensionnées pour que votre site reste rapide. Vous pouvez aussi changer la photo de chaque cours dans l'onglet <strong>Les Cours</strong>.
        </div>
        <div class="media-grid">
          ${slots.map((s, idx) => {
            const val = getByPath(draft, s.key) || s.fallback;
            return `
              <div class="media-card">
                <div class="media-preview ${s.contain ? "media-preview--contain" : ""}">
                  <img src="${esc(val)}" alt="${esc(s.label)}" id="media-prev-${idx}">
                </div>
                <div class="media-info">
                  <div>
                    <strong>${esc(s.label)}</strong>
                    <br><small>${esc(s.desc)}</small>
                  </div>
                  <div class="media-actions">
                    <button type="button" class="btn btn-navy btn-sm" data-pick-media="${idx}">Changer la photo</button>
                    <button type="button" class="btn btn-outline btn-sm" data-reset-media="${idx}">Rétablir</button>
                    <input type="file" accept="image/*" hidden id="media-file-${idx}">
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
      slots.forEach((s, idx) => {
        body.querySelector(`[data-pick-media="${idx}"]`).addEventListener("click", () => $(`media-file-${idx}`).click());
        $(`media-file-${idx}`).addEventListener("change", async (ev) => {
          const file = ev.target.files && ev.target.files[0];
          if (!file) return;
          try {
            const url = await Store.compressImageFile(file, {
              maxWidth: s.contain ? 600 : 1600,
              maxHeight: s.contain ? 600 : 1100,
              quality: 0.82,
              preserveAlpha: !!s.preserveAlpha
            });
            setByPath(draft, s.key, url);
            $(`media-prev-${idx}`).src = url;
            markDirty();
            toast("Image chargée — cliquez sur Enregistrer pour publier.");
          } catch (err) {
            toast(err.message);
          }
          ev.target.value = "";
        });
        body.querySelector(`[data-reset-media="${idx}"]`).addEventListener("click", () => {
          setByPath(draft, s.key, s.fallback);
          $(`media-prev-${idx}`).src = s.fallback;
          markDirty();
          toast("Image par défaut rétablie.");
        });
      });
      return;
    }

    if (activeTab === "courses") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Texte introductif des cours</h3></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Titre</label><input type="text" data-bind="coursesSection.title" value="${esc(draft.coursesSection.title)}"></div>
            <div class="field"><label>Sur-titre</label><input type="text" data-bind="coursesSection.eyebrow" value="${esc(draft.coursesSection.eyebrow)}"></div>
            <div class="field field--full"><label>Introduction</label><textarea data-bind="coursesSection.intro">${esc(draft.coursesSection.intro)}</textarea></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Vos disciplines (${(draft.courses || []).length})</h3><p class="panel-sub">Ajoutez, modifiez ou masquez n'importe quel cours.</p></div>
            <button type="button" class="btn btn-primary btn-sm" id="add-course-btn">+ Ajouter un cours</button>
          </div>
          <div id="courses-list">
            ${(draft.courses || []).map((c, i) => `
              <div class="item-card">
                <div class="item-card-head">
                  <div class="item-card-title">
                    <img class="course-thumb" src="${esc(c.image)}" alt="${esc(c.name)}" id="course-thumb-${i}">
                    <span>${esc(c.name || "Nouveau cours")}</span>
                  </div>
                  <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <label style="font-size:0.8rem; display:flex; align-items:center; gap:5px;">
                      <input type="checkbox" data-c-idx="${i}" data-c-field="visible" ${c.visible !== false ? "checked" : ""}> Visible
                    </label>
                    <button type="button" class="btn btn-outline btn-sm" data-c-photo="${i}">Photo</button>
                    <input type="file" accept="image/*" hidden id="course-file-${i}">
                    <button type="button" class="btn btn-danger btn-sm" data-c-del="${i}">Supprimer</button>
                  </div>
                </div>
                <div class="form-grid-3">
                  <div class="field"><label>Nom du cours</label><input type="text" data-c-idx="${i}" data-c-field="name" value="${esc(c.name)}"></div>
                  <div class="field"><label>Badge court</label><input type="text" data-c-idx="${i}" data-c-field="shortTag" value="${esc(c.shortTag)}"></div>
                  <div class="field"><label>Catégorie planning</label><select data-c-idx="${i}" data-c-field="category">${CATEGORIES.map(cat => `<option value="${cat.value}" ${c.category === cat.value ? "selected" : ""}>${cat.label}</option>`).join("")}</select></div>
                  <div class="field"><label>Durée</label><input type="text" data-c-idx="${i}" data-c-field="duration" value="${esc(c.duration)}"></div>
                  <div class="field"><label>Niveau / public</label><input type="text" data-c-idx="${i}" data-c-field="level" value="${esc(c.level)}"></div>
                  <div class="field"><label>Couleur du badge</label><input type="color" style="height:40px; width:100%; border-radius:10px; border:1px solid var(--adm-border);" data-c-idx="${i}" data-c-field="color" value="${esc(c.color || "#800080")}"></div>
                  <div class="field field--full"><label>Résumé court (sur la carte)</label><input type="text" data-c-idx="${i}" data-c-field="summary" value="${esc(c.summary)}"></div>
                  <div class="field field--full"><label>Description détaillée (dans la fenêtre « En savoir plus »)</label><textarea data-c-idx="${i}" data-c-field="details">${esc((c.details || []).join("\n\n"))}</textarea></div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
      bindSimpleInputs();
      $("add-course-btn").addEventListener("click", () => {
        draft.courses.push({
          id: "cours-" + Date.now(),
          category: "posture",
          name: "Nouveau cours",
          shortTag: "Bien-être",
          duration: "50 min",
          level: "Tous niveaux",
          color: "#800080",
          image: "assets/images/studio-interior.jpg",
          imageAlt: "Nouveau cours Studio PEPS",
          summary: "Description courte du cours.",
          details: ["Description complète du cours."],
          visible: true
        });
        markDirty();
        renderTab();
      });
      body.querySelectorAll("[data-c-field]").forEach(el => {
        const eventType = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(eventType, () => {
          const idx = Number(el.dataset.cIdx);
          const f = el.dataset.cField;
          if (f === "visible") draft.courses[idx].visible = el.checked;
          else if (f === "details") draft.courses[idx].details = el.value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
          else draft.courses[idx][f] = el.value;
          markDirty();
        });
      });
      body.querySelectorAll("[data-c-del]").forEach(el => {
        el.addEventListener("click", () => {
          if (!confirm("Supprimer ce cours ?")) return;
          draft.courses.splice(Number(el.dataset.cDel), 1);
          markDirty();
          renderTab();
        });
      });
      body.querySelectorAll("[data-c-photo]").forEach(el => {
        const idx = Number(el.dataset.cPhoto);
        el.addEventListener("click", () => $(`course-file-${idx}`).click());
        $(`course-file-${idx}`).addEventListener("change", async (ev) => {
          const file = ev.target.files && ev.target.files[0];
          if (!file) return;
          try {
            const url = await Store.compressImageFile(file, { maxWidth: 1200, maxHeight: 900, quality: 0.82 });
            draft.courses[idx].image = url;
            $(`course-thumb-${idx}`).src = url;
            markDirty();
            toast("Photo du cours mise à jour.");
          } catch (err) {
            toast(err.message);
          }
          ev.target.value = "";
        });
      });
      return;
    }

    if (activeTab === "planning") {
      const grouped = {};
      DAYS.forEach(d => { grouped[d] = []; });
      (draft.schedule || []).forEach((s, idx) => {
        if (!grouped[s.day]) grouped[s.day] = [];
        grouped[s.day].push(Object.assign({ _idx: idx }, s));
      });
      DAYS.forEach(d => grouped[d].sort((a, b) => a.start.localeCompare(b.start)));

      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Textes & note du planning</h3></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Titre</label><input type="text" data-bind="planningSection.title" value="${esc(draft.planningSection.title)}"></div>
            <div class="field"><label>Note en bas de planning</label><input type="text" data-bind="planningSection.note" value="${esc(draft.planningSection.note)}"></div>
          </div>
        </div>

        ${DAYS.map(day => `
          <div class="day-block">
            <div class="day-block-head">
              <strong>${day} (${grouped[day].length} séance${grouped[day].length > 1 ? "s" : ""})</strong>
              <button type="button" class="btn btn-primary btn-sm" data-add-slot="${day}">+ Ajouter</button>
            </div>
            ${grouped[day].length ? grouped[day].map(s => `
              <div class="slot-row">
                <input type="time" data-s-idx="${s._idx}" data-s-field="start" value="${esc(s.start)}" aria-label="Début">
                <input type="time" data-s-idx="${s._idx}" data-s-field="end" value="${esc(s.end)}" aria-label="Fin">
                <input type="text" data-s-idx="${s._idx}" data-s-field="title" value="${esc(s.title)}" placeholder="Intitulé du cours">
                <select data-s-idx="${s._idx}" data-s-field="category">
                  ${CATEGORIES.map(c => `<option value="${c.value}" ${s.category === c.value ? "selected" : ""}>${c.label}</option>`).join("")}
                </select>
                <input type="text" data-s-idx="${s._idx}" data-s-field="note" value="${esc(s.note || "")}" placeholder="Note (ex. Doux)">
                <button type="button" class="btn btn-danger btn-sm" data-s-del="${s._idx}" title="Supprimer">✕</button>
              </div>
            `).join("") : `<div style="padding:14px 16px; color:var(--adm-muted); font-size:0.84rem;">Aucun cours ce jour.</div>`}
          </div>
        `).join("")}
      `;
      bindSimpleInputs();
      body.querySelectorAll("[data-add-slot]").forEach(btn => {
        btn.addEventListener("click", () => {
          draft.schedule.push({
            id: "slot-" + Date.now(),
            day: btn.dataset.addSlot,
            start: "18:00",
            end: "18:50",
            title: "Posture",
            category: "posture",
            courseId: "posture",
            note: ""
          });
          markDirty();
          renderTab();
        });
      });
      body.querySelectorAll("[data-s-field]").forEach(el => {
        const evName = el.tagName === "SELECT" || el.type === "time" ? "change" : "input";
        el.addEventListener(evName, () => {
          draft.schedule[Number(el.dataset.sIdx)][el.dataset.sField] = el.value;
          markDirty();
        });
      });
      body.querySelectorAll("[data-s-del]").forEach(el => {
        el.addEventListener("click", () => {
          draft.schedule.splice(Number(el.dataset.sDel), 1);
          markDirty();
          renderTab();
        });
      });
      return;
    }

    if (activeTab === "pricing") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Formules & Cartes</h3><p class="panel-sub">Le prix par séance est calculé automatiquement.</p></div>
            <button type="button" class="btn btn-primary btn-sm" id="add-price-btn">+ Ajouter une formule</button>
          </div>
          ${(draft.pricing || []).map((p, i) => `
            <div class="item-card">
              <div class="item-card-head">
                <div class="item-card-title">
                  <span>${esc(p.name)}</span>
                  <span style="font-size:0.78rem; color:var(--adm-plum);" id="unit-calc-${i}">${esc(Store.formatUnitPrice(p.price, p.sessions))}</span>
                </div>
                <div style="display:flex; gap:10px; align-items:center;">
                  <label style="font-size:0.8rem; display:flex; align-items:center; gap:5px;">
                    <input type="checkbox" data-p-idx="${i}" data-p-field="featured" ${p.featured ? "checked" : ""}> Mise en avant
                  </label>
                  <button type="button" class="btn btn-danger btn-sm" data-p-del="${i}">Supprimer</button>
                </div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Nom</label><input type="text" data-p-idx="${i}" data-p-field="name" value="${esc(p.name)}"></div>
                <div class="field"><label>Nb de séances</label><input type="number" min="1" data-p-idx="${i}" data-p-field="sessions" value="${esc(p.sessions)}"></div>
                <div class="field"><label>Prix total (€)</label><input type="number" min="0" step="0.5" data-p-idx="${i}" data-p-field="price" value="${esc(p.price)}"></div>
                <div class="field"><label>Validité</label><input type="text" data-p-idx="${i}" data-p-field="validity" value="${esc(p.validity)}"></div>
                <div class="field"><label>Badge (optionnel)</label><input type="text" data-p-idx="${i}" data-p-field="badge" value="${esc(p.badge || "")}" placeholder="Ex. Populaire"></div>
                <div class="field"><label>Couleur d'accent</label><select data-p-idx="${i}" data-p-field="accent">
                  <option value="navy" ${p.accent === "navy" ? "selected" : ""}>Prune doux</option>
                  <option value="violet" ${p.accent === "violet" ? "selected" : ""}>Violet clair</option>
                  <option value="rose" ${p.accent === "rose" ? "selected" : ""}>Rose pâle</option>
                  <option value="orange" ${p.accent === "orange" ? "selected" : ""}>Rose soutenu</option>
                </select></div>
                <div class="field field--full"><label>Description courte</label><input type="text" data-p-idx="${i}" data-p-field="subtitle" value="${esc(p.subtitle || "")}"></div>
              </div>
            </div>
          `).join("")}
        </div>

        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Conditions & modalités</h3></div>
            <button type="button" class="btn btn-outline btn-sm" id="add-cond-btn">+ Ajouter</button>
          </div>
          ${(draft.conditions || []).map((c, i) => `
            <div style="display:grid; grid-template-columns:160px 1fr auto; gap:10px; margin-bottom:10px;">
              <select data-cond-idx="${i}" data-cond-field="icon" style="padding:9px; border-radius:10px; border:1px solid var(--adm-border);">
                ${CONDITION_ICONS.map(ic => `<option value="${ic.value}" ${c.icon === ic.value ? "selected" : ""}>${ic.label}</option>`).join("")}
              </select>
              <input type="text" data-cond-idx="${i}" data-cond-field="text" value="${esc(c.text)}" style="padding:9px 12px; border-radius:10px; border:1px solid var(--adm-border);">
              <button type="button" class="btn btn-danger btn-sm" data-cond-del="${i}">✕</button>
            </div>
          `).join("")}
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Réservations SuperSaaS</h3></div></div>
          <div class="form-grid">
            <div class="field field--full"><label>Lien de réservation en ligne</label><input type="url" data-bind="booking.url" value="${esc(draft.booking.url)}"></div>
            <div class="field"><label>Titre du bandeau</label><input type="text" data-bind="booking.title" value="${esc(draft.booking.title)}"></div>
            <div class="field"><label>Texte du bouton</label><input type="text" data-bind="booking.ctaLabel" value="${esc(draft.booking.ctaLabel)}"></div>
            <div class="field field--full"><label>Texte principal</label><textarea data-bind="booking.text">${esc(draft.booking.text)}</textarea></div>
          </div>
        </div>
      `;
      bindSimpleInputs();
      $("add-price-btn").addEventListener("click", () => {
        draft.pricing.push({ id: "p-" + Date.now(), name: "Nouvelle carte", sessions: 5, price: 75, validity: "Valable 3 mois", subtitle: "", badge: "", featured: false, accent: "navy" });
        markDirty();
        renderTab();
      });
      $("add-cond-btn").addEventListener("click", () => {
        draft.conditions.push({ icon: "check", text: "Nouvelle condition" });
        markDirty();
        renderTab();
      });
      body.querySelectorAll("[data-p-field]").forEach(el => {
        const evName = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(evName, () => {
          const idx = Number(el.dataset.pIdx);
          const f = el.dataset.pField;
          if (f === "featured") draft.pricing[idx].featured = el.checked;
          else if (f === "sessions" || f === "price") draft.pricing[idx][f] = Number(el.value);
          else draft.pricing[idx][f] = el.value;
          const u = $(`unit-calc-${idx}`);
          if (u) u.textContent = Store.formatUnitPrice(draft.pricing[idx].price, draft.pricing[idx].sessions);
          markDirty();
        });
      });
      body.querySelectorAll("[data-p-del]").forEach(el => {
        el.addEventListener("click", () => { draft.pricing.splice(Number(el.dataset.pDel), 1); markDirty(); renderTab(); });
      });
      body.querySelectorAll("[data-cond-field]").forEach(el => {
        el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
          draft.conditions[Number(el.dataset.condIdx)][el.dataset.condField] = el.value;
          markDirty();
        });
      });
      body.querySelectorAll("[data-cond-del]").forEach(el => {
        el.addEventListener("click", () => { draft.conditions.splice(Number(el.dataset.condDel), 1); markDirty(); renderTab(); });
      });
      return;
    }

    if (activeTab === "reviews") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Lien Google Avis</h3></div></div>
          <div class="form-grid">
            <div class="field"><label>Titre de la section</label><input type="text" data-bind="testimonialsSection.title" value="${esc(draft.testimonialsSection.title)}"></div>
            <div class="field"><label>Libellé du bouton</label><input type="text" data-bind="testimonialsSection.googleReviewsLabel" value="${esc(draft.testimonialsSection.googleReviewsLabel)}"></div>
            <div class="field field--full"><label>URL Google Reviews</label><input type="url" data-bind="testimonialsSection.googleReviewsUrl" value="${esc(draft.testimonialsSection.googleReviewsUrl)}"></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Témoignages affichés</h3></div>
            <button type="button" class="btn btn-primary btn-sm" id="add-review-btn">+ Ajouter un avis</button>
          </div>
          ${(draft.testimonials || []).map((t, i) => `
            <div class="item-card">
              <div class="item-card-head">
                <strong>${esc(t.author)}</strong>
                <button type="button" class="btn btn-danger btn-sm" data-t-del="${i}">Supprimer</button>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Prénom</label><input type="text" data-t-idx="${i}" data-t-field="author" value="${esc(t.author)}"></div>
                <div class="field"><label>Cours suivi</label><input type="text" data-t-idx="${i}" data-t-field="course" value="${esc(t.course || "")}"></div>
                <div class="field"><label>Note (1 à 5)</label><input type="number" min="1" max="5" data-t-idx="${i}" data-t-field="rating" value="${esc(t.rating || 5)}"></div>
                <div class="field field--full"><label>Témoignage</label><textarea data-t-idx="${i}" data-t-field="quote">${esc(t.quote)}</textarea></div>
              </div>
            </div>
          `).join("")}
        </div>
      `;
      bindSimpleInputs();
      $("add-review-btn").addEventListener("click", () => {
        draft.testimonials.push({ id: "t-" + Date.now(), author: "Nouvelle élève", course: "Cours de Posture", rating: 5, quote: "Super ambiance et accompagnement très attentif !" });
        markDirty();
        renderTab();
      });
      body.querySelectorAll("[data-t-field]").forEach(el => {
        el.addEventListener("input", () => {
          const val = el.dataset.tField === "rating" ? Number(el.value) : el.value;
          draft.testimonials[Number(el.dataset.tIdx)][el.dataset.tField] = val;
          markDirty();
        });
      });
      body.querySelectorAll("[data-t-del]").forEach(el => {
        el.addEventListener("click", () => { draft.testimonials.splice(Number(el.dataset.tDel), 1); markDirty(); renderTab(); });
      });
      return;
    }

    if (activeTab === "contact") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Coordonnées & accès</h3></div></div>
          <div class="form-grid">
            <div class="field"><label>Téléphone affiché</label><input type="text" data-bind="contact.phone" value="${esc(draft.contact.phone)}"></div>
            <div class="field"><label>Téléphone (lien appel)</label><input type="text" data-bind="contact.phoneRaw" value="${esc(draft.contact.phoneRaw)}"></div>
            <div class="field"><label>E-mail principal</label><input type="email" data-bind="contact.emailPrimary" value="${esc(draft.contact.emailPrimary)}"></div>
            <div class="field"><label>E-mail cours d'essai</label><input type="email" data-bind="contact.emailTrial" value="${esc(draft.contact.emailTrial || "")}"></div>
            <div class="field"><label>Adresse (ligne 1)</label><input type="text" data-bind="contact.addressLine1" value="${esc(draft.contact.addressLine1)}"></div>
            <div class="field"><label>Ville / Code postal</label><input type="text" data-bind="contact.addressLine2" value="${esc(draft.contact.addressLine2)}"></div>
            <div class="field field--full"><label>Précisions d'accès</label><textarea data-bind="contact.accessNote">${esc(draft.contact.accessNote)}</textarea></div>
            <div class="field"><label>Page Facebook</label><input type="url" data-bind="contact.facebookUrl" value="${esc(draft.contact.facebookUrl)}"></div>
            <div class="field"><label>Lien Instagram</label><input type="url" data-bind="contact.instagramUrl" value="${esc(draft.contact.instagramUrl || "")}" placeholder="https://www.instagram.com/..."></div>
            <div class="field"><label>Libellé Instagram (ex. @studiopeps)</label><input type="text" data-bind="contact.instagramLabel" value="${esc(draft.contact.instagramLabel || "")}" placeholder="@studiopeps"></div>
            <div class="field"><label>Année copyright pied de page</label><input type="text" data-bind="meta.copyrightYear" value="${esc(draft.meta.copyrightYear)}"></div>
          </div>
        </div>
      `;
      bindSimpleInputs();
      return;
    }

    if (activeTab === "theme") {
      const palette = [
        { key: "navy", label: "Prune doux (bandeau & pied de page)" },
        { key: "plumDeep", label: "Violet profond (titres éditoriaux)" },
        { key: "plum", label: "Violet doux (Posture & accents)" },
        { key: "violet", label: "Violet clair (signature)" },
        { key: "mauve", label: "Mauve clair (Fitball)" },
        { key: "lilac", label: "Lilas doux (Stretch Yoga)" },
        { key: "rose", label: "Rose pâle (Pré & Postnatal)" },
        { key: "orange", label: "Boutons principaux (violet clair)" },
        { key: "orangeDark", label: "Boutons au survol & liens" }
      ];
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Palette de couleurs Studio PEPS</h3><p class="panel-sub">Les couleurs actuelles du site sont pré-configurées et harmonisées.</p></div>
            <button type="button" class="btn btn-outline btn-sm" id="reset-colors-btn">Rétablir les couleurs d'origine</button>
          </div>
          <div class="color-grid">
            ${palette.map(p => `
              <div class="color-item">
                <input type="color" data-color-key="${p.key}" value="${esc(draft.theme[p.key] || "#0d3c55")}">
                <div>
                  <div style="font-size:0.82rem; font-weight:700; color:var(--adm-plum-deep);">${esc(p.label)}</div>
                  <div style="font-size:0.76rem; color:var(--adm-muted);" id="hex-${p.key}">${esc(draft.theme[p.key] || "")}</div>
                </div>
              </div>
            `).join("")}
          </div>
          <div class="color-preview-bar" id="color-preview-bar" style="background:linear-gradient(120deg, ${esc(draft.theme.navy)}, ${esc(draft.theme.plumDeep)});">
            <div>
              <strong style="font-family:var(--font-display); font-size:1.5rem;">Aperçu rapide de votre harmonie</strong>
              <div style="font-size:0.82rem; opacity:0.88;">Titres, bandeaux, badges de cours et bouton d'action.</div>
            </div>
            <span class="btn" style="background:${esc(draft.theme.orange)}; color:#fff;">Réserver un cours</span>
          </div>
        </div>
      `;
      body.querySelectorAll("[data-color-key]").forEach(inp => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.colorKey;
          draft.theme[k] = inp.value;
          $(`hex-${k}`).textContent = inp.value;
          $("color-preview-bar").style.background = `linear-gradient(120deg, ${draft.theme.navy}, ${draft.theme.plumDeep})`;
          $("color-preview-bar").querySelector(".btn").style.background = draft.theme.orange;
          markDirty();
        });
      });
      $("reset-colors-btn").addEventListener("click", () => {
        draft.theme = Object.assign({}, Store.getDefaultContent().theme);
        markDirty();
        renderTab();
        toast("Palette Studio PEPS rétablie.");
      });
      return;
    }

    if (activeTab === "messages") {
      messages = await Store.loadMessagesAsync();
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Messages reçus (${messages.length})</h3><p class="panel-sub">Demandes envoyées depuis le formulaire Contact de la maquette.</p></div>
            ${messages.length ? `<button type="button" class="btn btn-outline btn-sm" id="mark-all-read-btn">Tout marquer comme lu</button>` : ""}
          </div>
          ${messages.length ? messages.map((m, i) => `
            <div class="msg-card ${m.read ? "" : "is-unread"}">
              <div class="msg-meta">
                <div>
                  <strong>${esc(m.name)}</strong>
                  <span style="color:var(--adm-muted); font-size:0.8rem;"> · ${esc(m.course)}</span>
                  ${m.read ? "" : `<span style="margin-left:6px; font-size:0.7rem; font-weight:700; color:#8f65bd;">NOUVEAU</span>`}
                </div>
                <span style="font-size:0.76rem; color:var(--adm-muted);">${new Date(m.date).toLocaleString("fr-FR")}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--adm-muted); margin-bottom:8px;">
                ${esc(m.email)}${m.phone ? " · " + esc(m.phone) : ""}
              </div>
              <div class="msg-text">${esc(m.message)}</div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a class="btn btn-navy btn-sm" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Réponse Studio PEPS — " + m.course)}">Répondre par e-mail</a>
                <button type="button" class="btn btn-outline btn-sm" data-m-toggle="${i}">${m.read ? "Marquer non lu" : "Marquer lu"}</button>
                <button type="button" class="btn btn-danger btn-sm" data-m-del="${i}">Supprimer</button>
              </div>
            </div>
          `).join("") : `<div class="notice">Aucun message pour le moment. Essayez d'envoyer un message depuis le formulaire de contact sur la page d'accueil !</div>`}
        </div>
      `;
      const markAll = $("mark-all-read-btn");
      if (markAll) markAll.addEventListener("click", async () => {
        messages.forEach(m => { m.read = true; });
        await Store.saveMessages(messages);
        renderTab();
      });
      body.querySelectorAll("[data-m-toggle]").forEach(el => {
        el.addEventListener("click", async () => {
          const idx = Number(el.dataset.mToggle);
          messages[idx].read = !messages[idx].read;
          await Store.saveMessages(messages);
          renderTab();
        });
      });
      body.querySelectorAll("[data-m-del]").forEach(el => {
        el.addEventListener("click", async () => {
          messages.splice(Number(el.dataset.mDel), 1);
          await Store.saveMessages(messages);
          renderTab();
        });
      });
      return;
    }

    if (activeTab === "backup") {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">Exporter ou restaurer le site</h3><p class="panel-sub">Stockage local actuellement utilisé : ${Store.storageSizeKB()} Ko.</p></div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:18px;">
            <button type="button" class="btn btn-primary" id="export-json-btn">Télécharger une sauvegarde (.json)</button>
            <button type="button" class="btn btn-navy" id="export-js-btn">Exporter default-content.js</button>
            <button type="button" class="btn btn-outline" id="import-json-btn">Importer une sauvegarde</button>
            <input type="file" id="import-json-file" accept="application/json,.json" hidden>
          </div>
          <p class="field-hint">Astuce : pour publier vos modifications de façon permanente sur un hébergement statique, remplacez le fichier <code>js/default-content.js</code> par la version exportée.</p>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Modifier l'accès local (aperçu)</h3><p class="panel-sub">Enregistre une nouvelle empreinte localement dans ce navigateur.</p></div></div>
          <div class="form-grid-3">
            <div class="field"><label>Mot de passe actuel</label><input type="password" id="pw-cur"></div>
            <div class="field"><label>Nouvel identifiant</label><input type="text" id="pw-new-user" value="sandradu64"></div>
            <div class="field"><label>Nouveau mot de passe</label><input type="password" id="pw-new-pass"></div>
          </div>
          <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="update-pw-btn">Mettre à jour</button>
          </div>
          <div id="pw-status" class="notice" style="display:none; margin-top:12px;"></div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3 class="panel-title">Zone de réinitialisation</h3></div></div>
          <button type="button" class="btn btn-danger btn-sm" id="reset-all-btn">Rétablir le contenu d'origine de la maquette</button>
        </div>
      `;
      $("export-json-btn").addEventListener("click", () => {
        Store.exportJsonBackup(draft);
        toast("Sauvegarde JSON téléchargée ✓");
      });
      $("export-js-btn").addEventListener("click", () => {
        Store.exportDefaultContentJs(draft);
        toast("Fichier default-content.js téléchargé ✓");
      });
      $("import-json-btn").addEventListener("click", () => $("import-json-file").click());
      $("import-json-file").addEventListener("change", (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const parsed = JSON.parse(r.result);
            const imported = parsed.content || parsed;
            draft = imported;
            persist();
            renderTab();
          } catch (e) {
            toast("Fichier JSON invalide.");
          }
        };
        r.readAsText(file);
        ev.target.value = "";
      });
      $("update-pw-btn").addEventListener("click", async () => {
        const res = await Store.updatePassword($("pw-cur").value, $("pw-new-user").value, $("pw-new-pass").value);
        const st = $("pw-status");
        st.style.display = "block";
        if (res.ok) {
          st.className = "notice notice--ok";
          st.textContent = "Identifiants administrateur mis à jour côté serveur (PBKDF2).";
          $("pw-cur").value = "";
          $("pw-new-pass").value = "";
        } else {
          st.className = "notice notice--err";
          st.textContent = res.error;
        }
      });
      $("reset-all-btn").addEventListener("click", async () => {
        if (!confirm("Effacer toutes les modifications et restaurer le contenu initial ?")) return;
        draft = await Store.resetContent();
        clearDirty();
        renderTab();
        toast("Contenu initial restauré.");
      });
      return;
    }
  }

  function bindSimpleInputs() {
    $("adm-body").querySelectorAll("[data-bind]").forEach(el => {
      el.addEventListener("input", () => {
        setByPath(draft, el.dataset.bind, el.value);
        markDirty();
      });
    });
  }

  /* ── Authentification & démarrage ── */
  async function showApp() {
    $("auth-screen").style.display = "none";
    $("adm-app").classList.add("is-ready");
    setTab(activeTab);
  }

  function showAuth() {
    $("adm-app").classList.remove("is-ready");
    $("auth-screen").style.display = "flex";
    $("adm-login-error").style.display = "none";
  }

  $("adm-pw-toggle").addEventListener("click", () => {
    const inp = $("adm-pass");
    inp.type = inp.type === "password" ? "text" : "password";
  });

  $("adm-login-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const res = await Store.login($("adm-user").value, $("adm-pass").value);
    if (res.ok) {
      const state = await Store.init();
      draft = state.content;
      showApp();
      toast("Connexion réussie — bienvenue Sandra !");
    } else {
      const err = $("adm-login-error");
      err.textContent = res.error;
      err.style.display = "block";
    }
  });

  $("adm-logout-btn").addEventListener("click", async () => {
    await Store.logout();
    showAuth();
  });

  $("adm-save-btn").addEventListener("click", persist);
  $("adm-mobile-menu").addEventListener("click", () => $("adm-sidebar").classList.toggle("is-open"));

  document.querySelectorAll(".adm-nav-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => setTab(btn.dataset.tab));
  });

  document.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s" && Store.isAuthenticated()) {
      ev.preventDefault();
      persist();
    }
  });

  Store.init().then((state) => {
    draft = state.content;
    if (state.authenticated) showApp();
    else showAuth();
  });
})();
