const MOBILE_BREAKPOINT = 768;

function isMobilePhone() {
  return window.innerWidth <= MOBILE_BREAKPOINT;
}

// Force mobile browsers to report true device width instead of virtual desktop width (~980px)
(function enforceMobileViewport() {
  let viewport = document.querySelector('meta[name="viewport"]');
  if (!viewport) {
    viewport = document.createElement('meta');
    viewport.name = 'viewport';
    document.head.appendChild(viewport);
  }
  viewport.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
})();

// 1. Apply mobile class early (including on the login screen)
Hooks.once("init", () => {
  if (isMobilePhone()) {
    document.body.classList.add("pf2e-phone-mode");
  }

  window.addEventListener("resize", () => {
    document.body.classList.toggle("pf2e-phone-mode", isMobilePhone());
  });
});

// 2. Suppress Foundry's small-screen viewport warning on phones
Hooks.on("renderNotifications", (app, html) => {
  if (!isMobilePhone()) return;
  const root = html instanceof HTMLElement ? html : html[0];
  if (!root) return;

  root.querySelectorAll(".notification").forEach((el) => {
    const text = el.textContent.toLowerCase();
    if (text.includes("resolution") || text.includes("screen size") || text.includes("minimum")) {
      el.remove();
    }
  });
});

// 3. Build the 5-page controller UI once the game is ready
Hooks.once("ready", () => {
  if (!isMobilePhone()) return;

  // Disable heavy PixiJS canvas rendering on mobile to save battery & RAM
  if (canvas?.app?.ticker) {
    canvas.app.ticker.stop();
  }

  buildPhoneController();
});

function getActiveToken() {
  if (canvas?.tokens?.controlled?.length > 0) {
    return canvas.tokens.controlled[0];
  }
  const char = game.user?.character;
  if (!char || !canvas?.tokens) return null;

  const ownedTokens = canvas.tokens.placeables.filter((t) => t.actor?.id === char.id);
  if (ownedTokens.length > 0) {
    ownedTokens[0].control({ releaseOthers: true });
    return ownedTokens[0];
  }
  return null;
}

async function moveTokenStep(dx, dy) {
  if (game.paused) {
    ui.notifications.warn("Game is paused.");
    return;
  }

  const token = getActiveToken();
  if (!token) {
    ui.notifications.warn("No token found on the active scene.");
    return;
  }

  const gridSize = canvas.grid?.size || 100;
  const newX = token.document.x + dx * gridSize;
  const newY = token.document.y + dy * gridSize;

  await token.document.update({ x: newX, y: newY });
}

function cycleControlledToken() {
  if (!canvas?.tokens) return;
  const owned = canvas.tokens.placeables.filter((t) => t.isOwner);
  if (owned.length === 0) {
    ui.notifications.warn("No owned tokens on this scene.");
    return;
  }

  const current = canvas.tokens.controlled[0];
  const nextIndex = current ? (owned.indexOf(current) + 1) % owned.length : 0;
  owned[nextIndex].control({ releaseOthers: true });

  const label = document.getElementById("pf2e-pc-token-name");
  if (label) label.textContent = owned[nextIndex].name;
}

function buildPhoneController(activeTab = "1") {
  const existing = document.getElementById("pf2e-phone-controller");
  if (existing) existing.remove();

  const actor = game.user?.character;
  const actorName = actor ? actor.name : "No Character Assigned";

  const container = document.createElement("div");
  container.id = "pf2e-phone-controller";
  container.innerHTML = `
    <header class="pc-header">
      <div>
        <div class="pc-char-title">${actorName}</div>
        <div class="pc-token-status">Token: <span id="pf2e-pc-token-name">Auto</span></div>
      </div>
      <button class="pc-refresh-btn" id="pc-refresh-ui" title="Reload character sheet data">↻ Sync</button>
    </header>

    <main class="pc-pages">
      <!-- PAGE 1: MOVEMENT -->
      <section class="pc-page" data-page="1">
        <div class="pc-dpad-grid">
          <button class="pc-dpad-btn" data-dx="-1" data-dy="-1">↖</button>
          <button class="pc-dpad-btn" data-dx="0"  data-dy="-1">↑</button>
          <button class="pc-dpad-btn" data-dx="1"  data-dy="-1">↗</button>

          <button class="pc-dpad-btn" data-dx="-1" data-dy="0">←</button>
          <button class="pc-dpad-center" id="pc-cycle-token">TOKEN</button>
          <button class="pc-dpad-btn" data-dx="1"  data-dy="0">→</button>

          <button class="pc-dpad-btn" data-dx="-1" data-dy="1">↙</button>
          <button class="pc-dpad-btn" data-dx="0"  data-dy="1">↓</button>
          <button class="pc-dpad-btn" data-dx="1"  data-dy="1">↘</button>
        </div>
        <p class="pc-hint">Tap arrows to move 1 square. Tap TOKEN to switch.</p>
      </section>

      <!-- PAGE 2: STRIKES & ACTIONS -->
      <section class="pc-page" data-page="2"></section>

      <!-- PAGE 3: SPELLS & FOCUS -->
      <section class="pc-page" data-page="3"></section>

      <!-- PAGE 4: SAVES & SKILLS -->
      <section class="pc-page" data-page="4"></section>

      <!-- PAGE 5: FEATS & FEATURES -->
      <section class="pc-page" data-page="5"></section>
    </main>

    <nav class="pc-nav">
      <button class="pc-nav-btn" data-target="1">Move</button>
      <button class="pc-nav-btn" data-target="2">Combat</button>
      <button class="pc-nav-btn" data-target="3">Spells</button>
      <button class="pc-nav-btn" data-target="4">Skills</button>
      <button class="pc-nav-btn" data-target="5">Feats</button>
    </nav>
  `;

  document.body.appendChild(container);

  // Wire Page 1 D-Pad
  container.querySelectorAll(".pc-dpad-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      moveTokenStep(Number(btn.dataset.dx), Number(btn.dataset.dy));
    });
  });

  document.getElementById("pc-cycle-token")?.addEventListener("click", cycleControlledToken);

  // Wire Refresh Button (preserves current tab)
  document.getElementById("pc-refresh-ui")?.addEventListener("click", () => {
    const currentTab = container.querySelector(".pc-nav-btn.active")?.dataset.target || "1";
    buildPhoneController(currentTab);
    ui.notifications.info("Controller synced with character sheet.");
  });

  // Populate Pages 2–5 if actor is assigned
  if (actor) {
    renderCombatPage(container.querySelector('.pc-page[data-page="2"]'), actor);
    renderSpellsPage(container.querySelector('.pc-page[data-page="3"]'), actor);
    renderSkillsPage(container.querySelector('.pc-page[data-page="4"]'), actor);
    renderFeatsPage(container.querySelector('.pc-page[data-page="5"]'), actor);
  } else {
    container.querySelectorAll('.pc-page:not([data-page="1"])').forEach((p) => {
      p.innerHTML = `<div class="pc-card">No character assigned to this player login.</div>`;
    });
  }

  // Wire Bottom Navigation
  container.querySelectorAll(".pc-nav-btn").forEach((navBtn) => {
    navBtn.addEventListener("click", () => {
      const target = navBtn.dataset.target;
      container.querySelectorAll(".pc-nav-btn, .pc-page").forEach((el) => el.classList.remove("active"));
      navBtn.classList.add("active");
      container.querySelector(`.pc-page[data-page="${target}"]`)?.classList.add("active");
    });
  });

  // Activate requested tab
  container.querySelector(`.pc-nav-btn[data-target="${activeTab}"]`)?.click();

  // Set initial token name
  const initialToken = getActiveToken();
  const label = document.getElementById("pf2e-pc-token-name");
  if (initialToken && label) {
    label.textContent = initialToken.name;
  }
}

function renderCombatPage(page2, actor) {
  const strikes = (actor.system?.actions || []).filter((a) => a.type === "strike" && a.visible !== false);

  let html = `<div class="pc-section-label">Strikes</div>`;
  if (!strikes.length) {
    html += `<div class="pc-card">No active strikes found.</div>`;
  } else {
    strikes.forEach((strike, idx) => {
      const mod = strike.totalModifier ?? 0;
      const sign = mod >= 0 ? "+" : "";
      const v1 = strike.variants?.[1]?.label || "MAP -5";
      const v2 = strike.variants?.[2]?.label || "MAP -10";
      html += `
        <div class="pc-card">
          <div class="pc-card-title">
            <span>${strike.label}</span>
            <span style="color:#ffd54f">${sign}${mod}</span>
          </div>
          <div class="pc-btn-row">
            <button class="pc-action-btn" data-strike="${idx}" data-var="0">Strike (${sign}${mod})</button>
            <button class="pc-action-btn" data-strike="${idx}" data-var="1">${v1}</button>
            <button class="pc-action-btn" data-strike="${idx}" data-var="2">${v2}</button>
          </div>
          <div class="pc-btn-row two-col">
            <button class="pc-action-btn dmg" data-dmg="${idx}">Damage</button>
            <button class="pc-action-btn crit" data-crit="${idx}">Critical</button>
          </div>
        </div>
      `;
    });
  }

  const actions = actor.itemTypes?.action || [];
  html += `<div class="pc-section-label">Actions & Activities</div>`;
  if (!actions.length) {
    html += `<div class="pc-card">No custom actions on sheet.</div>`;
  } else {
    actions.forEach((act, idx) => {
      html += `
        <div class="pc-card">
          <div class="pc-card-title" style="margin-bottom:0; cursor:pointer;" data-toggle-act="${idx}">
            <span>${act.name}</span>
            <span style="color:#9e9e9e; font-size:0.8rem;">▼ Info</span>
          </div>
          <div class="pc-desc" id="pc-act-desc-${idx}">
            <div style="margin-bottom:8px;">${act.system?.description?.value || "No description."}</div>
            <button class="pc-action-btn" style="width:100%;" data-post-act="${idx}">Send to Chat</button>
          </div>
        </div>
      `;
    });
  }

  page2.innerHTML = html;

  page2.querySelectorAll("[data-strike]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      const strike = strikes[Number(btn.dataset.strike)];
      strike?.variants?.[Number(btn.dataset.var)]?.roll?.({ event });
    });
  });

  page2.querySelectorAll("[data-dmg]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      strikes[Number(btn.dataset.dmg)]?.damage?.({ event });
    });
  });

  page2.querySelectorAll("[data-crit]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      strikes[Number(btn.dataset.crit)]?.critical?.({ event });
    });
  });

  page2.querySelectorAll("[data-toggle-act]").forEach((hdr) => {
    hdr.addEventListener("click", () => {
      document.getElementById(`pc-act-desc-${hdr.dataset.toggleAct}`)?.classList.toggle("open");
    });
  });

  page2.querySelectorAll("[data-post-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      actions[Number(btn.dataset.postAct)]?.toMessage?.();
    });
  });
}

function renderSpellsPage(page3, actor) {
  let html = "";
  const focus = actor.system?.resources?.focus;
  if (focus && focus.max > 0) {
    html += `
      <div class="pc-focus-bar">
        <span style="font-weight:700; color:#ffd54f;">Focus Points</span>
        <div style="display:flex; align-items:center; gap:8px;">
          <button class="pc-action-btn" id="pc-focus-dec" style="padding:4px 10px;">-</button>
          <strong id="pc-focus-val">${focus.value} / ${focus.max}</strong>
          <button class="pc-action-btn" id="pc-focus-inc" style="padding:4px 10px;">+</button>
        </div>
      </div>
    `;
  }

  const entries = actor.spellcasting?.contents || [];
  if (!entries.length) {
    html += `<div class="pc-card">No spellcasting entries on this character.</div>`;
  } else {
    entries.forEach((entry) => {
      const dc = entry.statistic?.dc?.value ?? "—";
      const atk = entry.statistic?.check?.mod;
      const atkStr = atk !== undefined ? (atk >= 0 ? `+${atk}` : `${atk}`) : "—";
      html += `<div class="pc-section-label">${entry.name} (DC ${dc} / Atk ${atkStr})</div>`;

      const spells = entry.spells?.contents || [];
      if (!spells.length) {
        html += `<div class="pc-card">No spells prepared/known in this entry.</div>`;
      } else {
        spells.forEach((spell) => {
          const rankLabel = spell.isCantrip ? "Cantrip" : `Rank ${spell.rank}`;
          html += `
            <div class="pc-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div class="pc-row-info" style="cursor:pointer;" data-toggle-spell="${spell.id}">
                  <div class="pc-row-name">${spell.name}</div>
                  <div class="pc-row-sub">${rankLabel} • Tap name for rules</div>
                </div>
                <button class="pc-roll-pill" data-cast-spell="${spell.id}">Cast</button>
              </div>
              <div class="pc-desc" id="pc-spell-desc-${spell.id}">${spell.system?.description?.value || "No description."}</div>
            </div>
          `;
        });
      }
    });
  }

  page3.innerHTML = html;

  document.getElementById("pc-focus-dec")?.addEventListener("click", async () => {
    const cur = actor.system.resources.focus.value;
    if (cur > 0) {
      await actor.update({ "system.resources.focus.value": cur - 1 });
      document.getElementById("pc-focus-val").textContent = `${cur - 1} / ${focus.max}`;
    }
  });

  document.getElementById("pc-focus-inc")?.addEventListener("click", async () => {
    const cur = actor.system.resources.focus.value;
    if (cur < focus.max) {
      await actor.update({ "system.resources.focus.value": cur + 1 });
      document.getElementById("pc-focus-val").textContent = `${cur + 1} / ${focus.max}`;
    }
  });

  page3.querySelectorAll("[data-cast-spell]").forEach((btn) => {
    btn.addEventListener("click", () => {
      actor.items.get(btn.dataset.castSpell)?.toMessage?.();
    });
  });

  page3.querySelectorAll("[data-toggle-spell]").forEach((el) => {
    el.addEventListener("click", () => {
      document.getElementById(`pc-spell-desc-${el.dataset.toggleSpell}`)?.classList.toggle("open");
    });
  });
}

function renderSkillsPage(page4, actor) {
  let html = `<div class="pc-section-label">Perception & Saving Throws</div>`;

  if (actor.perception) {
    const pMod = actor.perception.mod ?? 0;
    html += `
      <div class="pc-row">
        <div class="pc-row-info"><div class="pc-row-name">Perception</div></div>
        <button class="pc-roll-pill" data-roll-stat="perception">${pMod >= 0 ? "+" : ""}${pMod}</button>
      </div>
    `;
  }

  ["fortitude", "reflex", "will"].forEach((saveKey) => {
    const save = actor.saves?.[saveKey];
    if (!save) return;
    const mod = save.mod ?? 0;
    const label = save.label || saveKey.charAt(0).toUpperCase() + saveKey.slice(1);
    html += `
      <div class="pc-row">
        <div class="pc-row-info"><div class="pc-row-name">${label}</div></div>
        <button class="pc-roll-pill" data-roll-save="${saveKey}">${mod >= 0 ? "+" : ""}${mod}</button>
      </div>
    `;
  });

  html += `<div class="pc-section-label">Skills & Lore</div>`;
  const rankNames = ["Untrained", "Trained", "Expert", "Master", "Legendary"];
  const skills = Object.entries(actor.skills || {}).sort((a, b) => a[1].label.localeCompare(b[1].label));

  skills.forEach(([slug, skill]) => {
    const mod = skill.mod ?? 0;
    const rank = rankNames[skill.rank ?? 0] || "";
    html += `
      <div class="pc-row">
        <div class="pc-row-info">
          <div class="pc-row-name">${skill.label}</div>
          <div class="pc-row-sub">${rank}</div>
        </div>
        <button class="pc-roll-pill" data-roll-skill="${slug}">${mod >= 0 ? "+" : ""}${mod}</button>
      </div>
    `;
  });

  page4.innerHTML = html;

  page4.querySelectorAll("[data-roll-stat='perception']").forEach((btn) => {
    btn.addEventListener("click", (event) => actor.perception?.roll?.({ event }));
  });

  page4.querySelectorAll("[data-roll-save]").forEach((btn) => {
    btn.addEventListener("click", (event) => actor.saves?.[btn.dataset.rollSave]?.roll?.({ event }));
  });

  page4.querySelectorAll("[data-roll-skill]").forEach((btn) => {
    btn.addEventListener("click", (event) => actor.skills?.[btn.dataset.rollSkill]?.roll?.({ event }));
  });
}

function renderFeatsPage(page5, actor) {
  const feats = actor.itemTypes?.feat || [];
  let html = `<div class="pc-section-label">Feats & Class Features (${feats.length})</div>`;
  if (!feats.length) {
    html += `<div class="pc-card">No feats or features found.</div>`;
  } else {
    feats.forEach((feat) => {
      const cat = feat.category || feat.system?.category || "Feature";
      html += `
        <div class="pc-card">
          <div class="pc-card-title" style="margin-bottom:0; cursor:pointer;" data-toggle-feat="${feat.id}">
            <span>${feat.name}</span>
            <span style="color:#9e9e9e; font-size:0.8rem; text-transform:capitalize;">${cat} ▼</span>
          </div>
          <div class="pc-desc" id="pc-feat-desc-${feat.id}">
            <div style="margin-bottom:8px;">${feat.system?.description?.value || "No description."}</div>
            <button class="pc-action-btn" style="width:100%;" data-post-feat="${feat.id}">Send to Chat</button>
          </div>
        </div>
      `;
    });
  }
  page5.innerHTML = html;

  page5.querySelectorAll("[data-toggle-feat]").forEach((hdr) => {
    hdr.addEventListener("click", () => {
      document.getElementById(`pc-feat-desc-${hdr.dataset.toggleFeat}`)?.classList.toggle("open");
    });
  });

  page5.querySelectorAll("[data-post-feat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      actor.items.get(btn.dataset.postFeat)?.toMessage?.();
    });
  });
}
