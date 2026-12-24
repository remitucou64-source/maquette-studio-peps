/* ==========================================================================
   Studio PEPS — Couche de données & authentification locale (sans dépendance)
   Fonctionne aussi bien en HTTP(S) qu'en ouverture locale file://.
   NOTE SÉCURITÉ : Pour une mise en ligne publique, reliez l'authentification
   et la sauvegarde à un serveur sécurisé (API / base de données).
   ========================================================================== */

(function (global) {
  "use strict";

  const CONTENT_KEY = "studiopeps_site_content_v2";
  const MESSAGES_KEY = "studiopeps_messages_v1";
  const AUTH_SESSION_KEY = "studiopeps_admin_session_v1";
  const AUTH_OVERRIDE_KEY = "studiopeps_admin_auth_override_v1";
  const AUTH_SALT = "studiopeps-pau-v1:";

  // Empreintes SHA-256 salées (identifiants initiaux configurés à la demande)
  const DEFAULT_USER_HASH = "4f8091cbbfd632e3e652a049da766c047b86b746a093aedb58e76f962339a537";
  const DEFAULT_PASS_HASH = "abd072911a28dae5d350001677a008c8aeaa30426b2f60b3b00ce879c24750da";

  /* ── SHA-256 pur JS (fonctionne partout, y compris en file:// sans HTTPS) ── */
  function sha256Hex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const bitLength = utf8.length * 8;
    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let s = utf8 + "\x80";
    while (s.length % 64 !== 56) s += "\x00";
    for (let i = 0; i < s.length; i++) {
      words[i >> 2] |= s.charCodeAt(i) << (((3 - i) % 4) * 8);
    }
    words[words.length] = (bitLength / maxWord) | 0;
    words[words.length] = bitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = (
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] = i < 16 ? w[i] : (
            w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0)
        ) | 0;
        const temp2 = (
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))
        ) | 0;
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    return hash.map(v => ((v >>> 0).toString(16)).padStart(8, "0")).join("");
  }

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

  /* ── Gestion du contenu ── */
  function getDefaultContent() {
    return deepClone(global.STUDIO_PEPS_DEFAULT_CONTENT || {});
  }

  function loadContent() {
    const defaults = getDefaultContent();
    try {
      const raw = localStorage.getItem(CONTENT_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return deepMerge(defaults, parsed);
    } catch (e) {
      return defaults;
    }
  }

  function saveContent(content) {
    const next = deepClone(content);
    next.meta = next.meta || {};
    next.meta.updatedAt = new Date().toISOString().slice(0, 10);
    try {
      localStorage.setItem(CONTENT_KEY, JSON.stringify(next));
      return { ok: true, content: next };
    } catch (err) {
      return {
        ok: false,
        error: "Espace de stockage local saturé. Essayez d'alléger vos photos ou d'exporter une sauvegarde."
      };
    }
  }

  function resetContent() {
    localStorage.removeItem(CONTENT_KEY);
    return getDefaultContent();
  }

  function hasCustomChanges() {
    return !!localStorage.getItem(CONTENT_KEY);
  }

  /* ── Gestion des messages reçus via le formulaire contact ── */
  function loadMessages() {
    try {
      const raw = localStorage.getItem(MESSAGES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function addMessage(msg) {
    const list = loadMessages();
    const item = {
      id: "msg-" + Date.now(),
      date: new Date().toISOString(),
      read: false,
      name: String(msg.name || "").trim(),
      email: String(msg.email || "").trim(),
      phone: String(msg.phone || "").trim(),
      course: String(msg.course || "Renseignement général").trim(),
      message: String(msg.message || "").trim()
    };
    list.unshift(item);
    try {
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(list));
    } catch (e) {}
    return item;
  }

  function saveMessages(list) {
    try {
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  /* ── Authentification administrateur ── */
  function getAuthHashes() {
    try {
      const raw = localStorage.getItem(AUTH_OVERRIDE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && o.userHash && o.passHash) return o;
      }
    } catch (e) {}
    return { userHash: DEFAULT_USER_HASH, passHash: DEFAULT_PASS_HASH };
  }

  function login(username, password, remember) {
    const u = String(username || "").trim();
    const p = String(password || "");
    const uHash = sha256Hex(AUTH_SALT + u);
    const pHash = sha256Hex(AUTH_SALT + p);
    const expected = getAuthHashes();
    if (uHash === expected.userHash && pHash === expected.passHash) {
      const token = JSON.stringify({
        user: u,
        loggedAt: new Date().toISOString(),
        remember: !!remember
      });
      if (remember) {
        localStorage.setItem(AUTH_SESSION_KEY, token);
        sessionStorage.removeItem(AUTH_SESSION_KEY);
      } else {
        sessionStorage.setItem(AUTH_SESSION_KEY, token);
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
      return { ok: true, user: u };
    }
    return { ok: false, error: "Identifiant ou mot de passe incorrect." };
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(AUTH_SESSION_KEY) || localStorage.getItem(AUTH_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function isAuthenticated() {
    return !!getSession();
  }

  function logout() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(AUTH_SESSION_KEY);
  }

  function updatePassword(currentPass, newUser, newPass) {
    const expected = getAuthHashes();
    if (sha256Hex(AUTH_SALT + String(currentPass || "")) !== expected.passHash) {
      return { ok: false, error: "Le mot de passe actuel est incorrect." };
    }
    const cleanUser = String(newUser || "").trim();
    const cleanPass = String(newPass || "");
    if (cleanUser.length < 4 || cleanPass.length < 6) {
      return { ok: false, error: "Identifiant (4 car. min.) et mot de passe (6 car. min.) requis." };
    }
    const next = {
      userHash: sha256Hex(AUTH_SALT + cleanUser),
      passHash: sha256Hex(AUTH_SALT + cleanPass)
    };
    localStorage.setItem(AUTH_OVERRIDE_KEY, JSON.stringify(next));
    return { ok: true };
  }

  function resetAuthToDefault() {
    localStorage.removeItem(AUTH_OVERRIDE_KEY);
  }

  /* ── Compression d'images uploadées (préserve la rapidité & localStorage) ── */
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
          const dataUrl = isPng ? canvas.toDataURL("image/png") : canvas.toDataURL(mime, opts.quality);
          resolve(dataUrl);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ── Application des couleurs CSS dynamiques ── */
  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (clean.length !== 6) return { r: 13, g: 60, b: 85 };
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

  /* ── Export fichiers ── */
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
      app: "Studio PEPS Maquette",
      exportedAt: new Date().toISOString(),
      content: content || loadContent()
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`studiopeps-sauvegarde-${stamp}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  }

  function exportDefaultContentJs(content) {
    const c = content || loadContent();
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
      [CONTENT_KEY, MESSAGES_KEY, AUTH_OVERRIDE_KEY].forEach((k) => {
        const v = localStorage.getItem(k);
        if (v) bytes += v.length * 2;
      });
    } catch (e) {}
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
    getDefaultContent,
    loadContent,
    saveContent,
    resetContent,
    hasCustomChanges,
    loadMessages,
    addMessage,
    saveMessages,
    login,
    logout,
    getSession,
    isAuthenticated,
    updatePassword,
    resetAuthToDefault,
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
