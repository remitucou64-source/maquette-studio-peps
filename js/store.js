/* ==========================================================================
   Studio PEPS — Couche de données hybride (Cloudflare Pages KV + fallback local)
   - En ligne (*.pages.dev / domaine officiel) : authentification serveur
     PBKDF2 + cookie HttpOnly, contenu & photos stockés dans Cloudflare KV,
     formulaire contact relié à une vraie boîte de réception serveur.
   - En local hors-ligne : repli transparent sur localStorage.
   ========================================================================== */

(function (global) {
  "use strict";

  const CONTENT_KEY = "studiopeps_site_content_v2";
  const MESSAGES_KEY = "studiopeps_messages_v1";
  const AUTH_SESSION_KEY = "studiopeps_admin_session_v1";

  let serverAvailable = null; // null = non testé, true/false ensuite
  let sessionCache = null;    // { user } ou null

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function deepMerge(target, source) {
    if (!source || typeof source !== "object") return target;
    const out = Array.isArray(target) ? target.slice() : Object.assign({}, target);
    Object.keys(source).forEach((key) => {
      const sv = source[key];
      const tv = out[key];
      if (Array.isArray(sv)) {
        out[key] = deepClone(sv);
      } else if (sv && typeof sv === "object" && tv && typeof tv === "object" && !Array.isArray(tv)) {
        out[key] = deepMerge(tv, sv);
      } else if (sv !== undefined) {
        out[key] = sv;
      }
    });
    return out;
  }

  function getDefaultContent() {
    return deepClone(global.STUDIO_PEPS_DEFAULT_CONTENT || {});
  }

  function loadLocalContent() {
    const defaults = getDefaultContent();
    try {
      const raw = localStorage.getItem(CONTENT_KEY);
      if (!raw) return defaults;
      return deepMerge(defaults, JSON.parse(raw));
    } catch {
      return defaults;
    }
  }

  function saveLocalContent(content) {
    const next = deepClone(content);
    next.meta = next.meta || {};
    next.meta.updatedAt = new Date().toISOString().slice(0, 10);
    try {
      localStorage.setItem(CONTENT_KEY, JSON.stringify(next));
      return { ok: true, content: next };
    } catch {
      return {
        ok: false,
        error: "Espace de stockage local saturé. Allégez vos photos ou exportez une sauvegarde."
      };
    }
  }

  /* ── Détection automatique de l'API Cloudflare Pages ── */
  async function apiFetch(url, options) {
    const opts = Object.assign({
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" }
    }, options);
    return fetch(url, opts);
  }

  async function init() {
    if (window.location.protocol === "file:") {
      serverAvailable = false;
      return { mode: "local", content: loadLocalContent(), authenticated: false, user: null };
    }
    try {
      const [cRes, aRes] = await Promise.all([
        fetch("/api/content", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      ]);
      const cType = cRes.headers.get("content-type") || "";
      const aType = aRes.headers.get("content-type") || "";
      if (cRes.ok && aRes.ok && cType.includes("json") && aType.includes("json")) {
        serverAvailable = true;
        const cData = await cRes.json();
        const aData = await aRes.json();
        const defaults = getDefaultContent();
        const merged = cData && cData.content ? deepMerge(defaults, cData.content) : defaults;
        sessionCache = aData && aData.authenticated ? { user: aData.user } : null;
        return {
          mode: "server",
          content: merged,
          authenticated: !!sessionCache,
          user: sessionCache ? sessionCache.user : null
        };
      }
    } catch {
      // Hors-ligne ou serveur statique simple
    }
    serverAvailable = false;
    return { mode: "local", content: loadLocalContent(), authenticated: false, user: null };
  }

  function isServerMode() {
    return serverAvailable === true;
  }

  function loadContent() {
    return loadLocalContent();
  }

  async function saveContent(content) {
    const next = deepClone(content);
    next.meta = next.meta || {};
    next.meta.updatedAt = new Date().toISOString().slice(0, 10);

    if (serverAvailable === true) {
      try {
        const res = await apiFetch("/api/content", {
          method: "PUT",
          body: JSON.stringify({ content: next })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || "Erreur lors de l'enregistrement serveur." };
        }
        const saved = data.content ? deepMerge(getDefaultContent(), data.content) : next;
        try { localStorage.setItem(CONTENT_KEY, JSON.stringify(saved)); } catch {}
        return { ok: true, content: saved };
      } catch {
        return { ok: false, error: "Impossible de joindre le serveur." };
      }
    }
    return saveLocalContent(next);
  }

  async function resetContent() {
    if (serverAvailable === true) {
      try {
        await apiFetch("/api/content", { method: "DELETE" });
      } catch {}
    }
    localStorage.removeItem(CONTENT_KEY);
    return getDefaultContent();
  }

  /* ── Messages contact ── */
  async function loadMessagesAsync() {
    if (serverAvailable === true) {
      try {
        const res = await fetch("/api/messages", { credentials: "same-origin", cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          return Array.isArray(data.messages) ? data.messages : [];
        }
      } catch {}
      return [];
    }
    return loadMessages();
  }

  function loadMessages() {
    try {
      const raw = localStorage.getItem(MESSAGES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async function addMessage(msg) {
    const item = {
      name: String(msg.name || "").trim(),
      email: String(msg.email || "").trim(),
      phone: String(msg.phone || "").trim(),
      course: String(msg.course || "Renseignement général").trim(),
      message: String(msg.message || "").trim()
    };
    if (serverAvailable === true) {
      try {
        const res = await apiFetch("/api/messages", {
          method: "POST",
          body: JSON.stringify(item)
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) return { ok: true, message: data.message };
        return { ok: false, error: data.error || "Erreur d'envoi." };
      } catch {
        return { ok: false, error: "Impossible d'envoyer le message pour le moment." };
      }
    }
    const list = loadMessages();
    const saved = Object.assign({ id: "msg-" + Date.now(), date: new Date().toISOString(), read: false }, item);
    list.unshift(saved);
    try { localStorage.setItem(MESSAGES_KEY, JSON.stringify(list)); } catch {}
    return { ok: true, message: saved };
  }

  async function saveMessages(list) {
    if (serverAvailable === true) {
      try {
        await apiFetch("/api/messages", {
          method: "PUT",
          body: JSON.stringify({ messages: list })
        });
      } catch {}
      return;
    }
    try { localStorage.setItem(MESSAGES_KEY, JSON.stringify(list)); } catch {}
  }

  /* ── Authentification serveur sécurisée ── */
  async function login(username, password) {
    if (serverAvailable === true) {
      try {
        const res = await apiFetch("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ username: String(username || "").trim(), password: String(password || "") })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          sessionCache = { user: data.user };
          return { ok: true, user: data.user };
        }
        return { ok: false, error: data.error || "Identifiant ou mot de passe incorrect." };
      } catch {
        return { ok: false, error: "Impossible de joindre le serveur d'authentification." };
      }
    }
    return {
      ok: false,
      error: "L'authentification sécurisée est active sur la version en ligne (https://maquette-studio-peps.pages.dev/admin)."
    };
  }

  function getSession() {
    return sessionCache;
  }

  function isAuthenticated() {
    return !!sessionCache;
  }

  async function logout() {
    sessionCache = null;
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(AUTH_SESSION_KEY);
    if (serverAvailable === true) {
      try {
        await apiFetch("/api/auth/logout", { method: "POST" });
      } catch {}
    }
  }

  async function updatePassword(currentPassword, newUsername, newPassword) {
    if (serverAvailable === true) {
      try {
        const res = await apiFetch("/api/auth/password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newUsername, newPassword })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          sessionCache = { user: data.user };
          return { ok: true, user: data.user };
        }
        return { ok: false, error: data.error || "Erreur lors de la mise à jour." };
      } catch {
        return { ok: false, error: "Impossible de joindre le serveur." };
      }
    }
    return { ok: false, error: "Disponible uniquement sur la version en ligne." };
  }

  /* ── Compression d'images uploadées ── */
  function compressImageFile(file, options) {
    const opts = Object.assign({ maxWidth: 1600, maxHeight: 1200, quality: 0.82, preserveAlpha: false }, options);
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Veuillez choisir un fichier image (JPG, PNG ou WebP)."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Impossible de lire ce fichier image."));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Image invalide ou corrompue."));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > opts.maxWidth || h > opts.maxHeight) {
            const ratio = Math.min(opts.maxWidth / w, opts.maxHeight / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const isPng = opts.preserveAlpha || file.type === "image/png";
          const mime = isPng ? "image/png" : "image/jpeg";
          resolve(isPng ? canvas.toDataURL("image/png") : canvas.toDataURL(mime, opts.quality));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ── Couleurs CSS dynamiques ── */
  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (clean.length !== 6) return { r: 78, g: 53, b: 99 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function applyThemeVars(theme) {
    if (!theme) return;
    const root = document.documentElement.style;
    if (theme.navy) {
      root.setProperty("--peps-navy", theme.navy);
      const n = hexToRgb(theme.navy);
      root.setProperty("--peps-navy-rgb", `${n.r}, ${n.g}, ${n.b}`);
    }
    if (theme.violet) {
      root.setProperty("--peps-violet", theme.violet);
      const v = hexToRgb(theme.violet);
      root.setProperty("--peps-violet-rgb", `${v.r}, ${v.g}, ${v.b}`);
    }
    if (theme.plum) root.setProperty("--peps-plum", theme.plum);
    if (theme.plumDeep) root.setProperty("--peps-plum-deep", theme.plumDeep);
    if (theme.mauve) root.setProperty("--peps-mauve", theme.mauve);
    if (theme.lilac) root.setProperty("--peps-lilac", theme.lilac);
    if (theme.rose) root.setProperty("--peps-rose", theme.rose);
    if (theme.orange) {
      root.setProperty("--peps-orange", theme.orange);
      const o = hexToRgb(theme.orange);
      root.setProperty("--peps-orange-rgb", `${o.r}, ${o.g}, ${o.b}`);
    }
    if (theme.orangeDark) root.setProperty("--peps-orange-dark", theme.orangeDark);
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJsonBackup(content) {
    const payload = {
      app: "Studio PEPS",
      exportedAt: new Date().toISOString(),
      content: content || loadLocalContent()
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`studiopeps-sauvegarde-${stamp}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  }

  function exportDefaultContentJs(content) {
    const c = content || loadLocalContent();
    const header = `/* Studio PEPS — Contenu exporté le ${new Date().toLocaleDateString("fr-FR")} */\n\nwindow.STUDIO_PEPS_DEFAULT_CONTENT = `;
    downloadTextFile("default-content.js", header + JSON.stringify(c, null, 2) + ";\n", "application/javascript;charset=utf-8");
  }

  function formatUnitPrice(price, sessions) {
    const p = Number(price);
    const s = Number(sessions);
    if (!s || s <= 1 || isNaN(p)) return "";
    const unit = p / s;
    return unit.toFixed(2).replace(".", ",").replace(",00", "") + " €/cours";
  }

  function formatPriceEuro(price) {
    const p = Number(price);
    if (isNaN(p)) return "";
    return (Number.isInteger(p) ? String(p) : p.toFixed(2).replace(".", ",")) + " €";
  }

  function storageSizeKB() {
    let bytes = 0;
    try {
      [CONTENT_KEY, MESSAGES_KEY].forEach((k) => {
        const v = localStorage.getItem(k);
        if (v) bytes += v.length * 2;
      });
    } catch {}
    return Math.round(bytes / 1024);
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  global.PepsStore = {
    CONTENT_KEY,
    MESSAGES_KEY,
    AUTH_SESSION_KEY,
    init,
    isServerMode,
    getDefaultContent,
    loadContent,
    saveContent,
    resetContent,
    loadMessages,
    loadMessagesAsync,
    addMessage,
    saveMessages,
    login,
    logout,
    getSession,
    isAuthenticated,
    updatePassword,
    compressImageFile,
    applyThemeVars,
    exportJsonBackup,
    exportDefaultContentJs,
    formatUnitPrice,
    formatPriceEuro,
    storageSizeKB,
    escapeHtml
  };
})(window);
