type Tab = "dashboard" | "universes" | "aliens" | "preview" | "auction";

interface Universe {
  id: string;
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  bgColor: string;
  logoPath?: string;
  backgroundPath?: string;
  enabled: boolean;
  published: boolean;
  contentVersion: number;
}

interface Alien {
  id: string;
  name: string;
  series: string;
  universeId: string;
  rarity: string;
  description: string;
  specialAbility: string;
  strengths: string;
  weaknesses: string;
  stats: Record<string, number>;
  portraitPath: string;
  battleArtPath: string;
  assetStatus: string;
  active: boolean;
  published: boolean;
}

const root = document.getElementById("admin-root")!;
let token = sessionStorage.getItem("ben10_admin_token") || "";
let activeTab: Tab = "dashboard";
let universes: Universe[] = [];
let aliens: Alien[] = [];
let previewAlienId = "";
let editingAlienId: string | null = null;

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401) {
    token = "";
    sessionStorage.removeItem("ben10_admin_token");
    render();
    throw new Error("Session expired or unauthorized.");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function uploadImage(folder: string, file: File): Promise<string> {
  const fd = new FormData();
  fd.append("folder", folder);
  fd.append("file", file);
  const res = await apiFetch<{ publicPath: string }>("/api/admin/assets/upload", {
    method: "POST",
    body: fd,
  });
  return res.publicPath;
}

function renderLogin(errMsg = ""): void {
  root.innerHTML = `
    <div class="login-box">
      <div class="brand">OMNITRIX ADMIN CONSOLE</div>
      <p style="color:var(--muted);font-size:13px;">Sign in with your server-configured administrator credentials.</p>
      <label>Username</label>
      <input id="adm-user" value="admin" autocomplete="username" />
      <label>Password</label>
      <input id="adm-pass" type="password" autocomplete="current-password" />
      <div style="margin-top:16px;display:flex;gap:10px;">
        <button id="adm-login" class="primary" style="flex:1;">SIGN IN</button>
        <button onclick="location.href='/'">GAME</button>
      </div>
      <div id="adm-err" class="msg err">${errMsg}</div>
    </div>
  `;
  document.getElementById("adm-login")!.addEventListener("click", async () => {
    const username = (document.getElementById("adm-user") as HTMLInputElement).value;
    const password = (document.getElementById("adm-pass") as HTMLInputElement).value;
    try {
      const res = await apiFetch<{ token: string }>("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      token = res.token;
      sessionStorage.setItem("ben10_admin_token", token);
      render();
    } catch (e) {
      renderLogin((e as Error).message);
    }
  });
}

async function render(): Promise<void> {
  if (!token) {
    renderLogin();
    return;
  }

  root.innerHTML = `
    <div class="topbar">
      <div class="brand">BEN 10 // OMNITRIX ADMIN</div>
      <div class="nav">
        <button data-tab="dashboard" class="${activeTab === "dashboard" ? "primary" : ""}">DASHBOARD</button>
        <button data-tab="universes" class="${activeTab === "universes" ? "primary" : ""}">UNIVERSES</button>
        <button data-tab="aliens" class="${activeTab === "aliens" ? "primary" : ""}">ALIENS & ASSETS</button>
        <button data-tab="preview" class="${activeTab === "preview" ? "primary" : ""}">CARD PREVIEW</button>
        <button data-tab="auction" class="${activeTab === "auction" ? "primary" : ""}">AUCTION & LORE</button>
        <button onclick="location.href='/'">PLAYER GAME</button>
        <button id="adm-logout" class="danger">LOGOUT</button>
      </div>
    </div>
    <div id="adm-body" class="container">Loading...</div>
  `;

  root.querySelectorAll<HTMLButtonElement>("button[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab as Tab;
      render();
    });
  });
  document.getElementById("adm-logout")!.addEventListener("click", () => {
    token = "";
    sessionStorage.removeItem("ben10_admin_token");
    render();
  });

  const body = document.getElementById("adm-body")!;
  try {
    if (activeTab === "dashboard") await renderDashboard(body);
    else if (activeTab === "universes") await renderUniverses(body);
    else if (activeTab === "aliens") await renderAliens(body);
    else if (activeTab === "auction") await renderAuctionAndLore(body);
    else await renderPreview(body);
  } catch (e) {
    body.innerHTML = `<div class="panel err">${(e as Error).message}</div>`;
  }
}

async function renderDashboard(el: HTMLElement): Promise<void> {
  const d = await apiFetch<{
    totalUniverses: number;
    publishedUniverses: number;
    totalAliens: number;
    publishedAliens: number;
    rarityDistribution: Record<string, number>;
    auditLogs: { actor: string; action: string; targetType: string; targetId: string; details: string; createdAt: string }[];
  }>("/api/admin/dashboard");

  el.innerHTML = `
    <div class="grid-stats">
      <div class="stat-box"><div>Total Universes</div><div class="stat-val">${d.totalUniverses}</div></div>
      <div class="stat-box"><div>Published Universes</div><div class="stat-val">${d.publishedUniverses}</div></div>
      <div class="stat-box"><div>Total Aliens</div><div class="stat-val">${d.totalAliens}</div></div>
      <div class="stat-box"><div>Published Aliens</div><div class="stat-val">${d.publishedAliens}</div></div>
    </div>
    <div class="split">
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Rarity Distribution</h3>
        <table>
          <thead><tr><th>Rarity</th><th>Count</th></tr></thead>
          <tbody>
            ${Object.entries(d.rarityDistribution)
              .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Recent Audit Trail</h3>
        <table>
          <thead><tr><th>Action</th><th>Target</th><th>Details</th></tr></thead>
          <tbody>
            ${d.auditLogs
              .slice(0, 8)
              .map((l) => `<tr><td>${l.action}</td><td>${l.targetId || ""}</td><td>${l.details || ""}</td></tr>`)
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function renderUniverses(el: HTMLElement): Promise<void> {
  universes = await apiFetch<Universe[]>("/api/admin/universes");
  el.innerHTML = `
    <div class="split">
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Universes</h3>
        <table>
          <thead><tr><th>Name</th><th>Status</th><th>Ver</th><th>Actions</th></tr></thead>
          <tbody>
            ${universes
              .map(
                (u) => `<tr>
                  <td><strong>${u.name}</strong><br><small style="color:var(--muted)">${u.id}</small></td>
                  <td>${u.published ? "PUBLISHED" : "DRAFT"} • ${u.enabled ? "ON" : "OFF"}</td>
                  <td>v${u.contentVersion}</td>
                  <td>
                    <button data-pub="${u.id}" data-next="${!u.published}">${u.published ? "Unpublish" : "Publish"}</button>
                    <button data-del-u="${u.id}" class="danger">Disable</button>
                  </td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Create New Universe</h3>
        <label>ID / Slug</label><input id="u-id" placeholder="omniverse" />
        <label>Name</label><input id="u-name" placeholder="Omniverse" />
        <label>Description</label><textarea id="u-desc" rows="2"></textarea>
        <div class="row">
          <div><label>Accent Color</label><input id="u-accent" value="#9BCB36" /></div>
          <div><label>Background Color</label><input id="u-bg" value="#111511" /></div>
        </div>
        <label>Background Image (optional)</label><input id="u-bg-file" type="file" accept="image/png,image/jpeg,image/webp" />
        <div style="margin-top:14px;"><button id="u-save" class="primary">CREATE UNIVERSE</button></div>
        <div id="u-msg" class="msg"></div>
      </div>
    </div>
  `;

  el.querySelectorAll<HTMLButtonElement>("button[data-pub]").forEach((b) => {
    b.addEventListener("click", async () => {
      await apiFetch(`/api/admin/universes/${b.dataset.pub}/publish?published=${b.dataset.next}`, { method: "POST" });
      render();
    });
  });
  el.querySelectorAll<HTMLButtonElement>("button[data-del-u]").forEach((b) => {
    b.addEventListener("click", async () => {
      await apiFetch(`/api/admin/universes/${b.dataset.delU}`, { method: "DELETE" });
      render();
    });
  });
  document.getElementById("u-save")!.addEventListener("click", async () => {
    const msgEl = document.getElementById("u-msg")!;
    try {
      const fileInput = document.getElementById("u-bg-file") as HTMLInputElement;
      let backgroundPath: string | null = null;
      if (fileInput.files?.[0]) {
        backgroundPath = await uploadImage("universes", fileInput.files[0]);
      }
      await apiFetch("/api/admin/universes", {
        method: "POST",
        body: JSON.stringify({
          id: (document.getElementById("u-id") as HTMLInputElement).value,
          name: (document.getElementById("u-name") as HTMLInputElement).value,
          description: (document.getElementById("u-desc") as HTMLTextAreaElement).value,
          accentColor: (document.getElementById("u-accent") as HTMLInputElement).value,
          bgColor: (document.getElementById("u-bg") as HTMLInputElement).value,
          backgroundPath,
          enabled: true,
          published: false,
        }),
      });
      render();
    } catch (e) {
      msgEl.className = "msg err";
      msgEl.textContent = (e as Error).message;
    }
  });
}

async function renderAliens(el: HTMLElement): Promise<void> {
  [universes, aliens] = await Promise.all([
    apiFetch<Universe[]>("/api/admin/universes"),
    apiFetch<Alien[]>("/api/admin/aliens"),
  ]);

  const editing = editingAlienId ? aliens.find((a) => a.id === editingAlienId) || null : null;

  el.innerHTML = `
    <div class="split">
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Aliens (${aliens.length})</h3>
        <table>
          <thead><tr><th>Alien</th><th>Rarity</th><th>Stats</th><th>Image</th><th>Actions</th></tr></thead>
          <tbody>
            ${aliens
              .map(
                (a) => `<tr>
                  <td><strong>${a.name}</strong><br><small style="color:var(--muted)">${a.series}</small></td>
                  <td>${a.rarity}</td>
                  <td style="font-size:11px;color:var(--muted);">IQ:${a.stats.IQ} STR:${a.stats.STRENGTH} SPD:${a.stats.SPEED}<br>DUR:${a.stats.DURABILITY} BIQ:${a.stats.BATTLE_IQ} SPC:${a.stats.SPECIAL_ABILITY}</td>
                  <td>${a.assetStatus === "DOWNLOADED" ? `<span style="color:var(--green)">OK</span>` : `<span style="color:#f59e0b">MISSING</span>`}</td>
                  <td>
                    <button data-edit-a="${a.id}">Edit</button>
                    <button data-del-a="${a.id}" class="danger">Disable</button>
                  </td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3 style="margin:0;color:var(--green);">${editing ? `Edit: ${editing.name}` : "Add Alien & Upload Artwork"}</h3>
          ${editing ? `<button id="a-cancel">New Alien</button>` : ""}
        </div>
        <div class="row">
          <div><label>ID</label><input id="a-id" placeholder="feedback" value="${editing?.id || ""}" ${editing ? "disabled" : ""} /></div>
          <div><label>Name</label><input id="a-name" placeholder="Feedback" value="${editing?.name || ""}" /></div>
        </div>
        <div class="row">
          <div><label>Universe</label><select id="a-uni">${universes.map((u) => `<option value="${u.id}" ${editing?.universeId === u.id ? "selected" : ""}>${u.name}</option>`).join("")}</select></div>
          <div><label>Rarity</label><select id="a-rar">
            ${["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"]
              .map((r) => `<option ${(editing?.rarity || "EPIC") === r ? "selected" : ""}>${r}</option>`)
              .join("")}
          </select></div>
        </div>
        <label>Description</label><input id="a-desc" value="${editing?.description || "Energy-absorbing Conductoid."}" />
        <div class="row">
          <div><label>Special Ability</label><input id="a-spec" value="${editing?.specialAbility || "Energy Redirection"}" /></div>
          <div><label>Strengths</label><input id="a-str-txt" value="${editing?.strengths || "Energy absorption"}" /></div>
        </div>
        <label>Weaknesses</label><input id="a-weak" value="${editing?.weaknesses || "Needs energy source"}" />
        <div class="row-3">
          <div><label>IQ</label><input id="s-iq" type="number" min="0" max="100" value="${editing?.stats.IQ ?? 68}" /></div>
          <div><label>Strength</label><input id="s-str" type="number" min="0" max="100" value="${editing?.stats.STRENGTH ?? 70}" /></div>
          <div><label>Speed</label><input id="s-spd" type="number" min="0" max="100" value="${editing?.stats.SPEED ?? 82}" /></div>
          <div><label>Durability</label><input id="s-dur" type="number" min="0" max="100" value="${editing?.stats.DURABILITY ?? 74}" /></div>
          <div><label>Battle IQ</label><input id="s-biq" type="number" min="0" max="100" value="${editing?.stats.BATTLE_IQ ?? 84}" /></div>
          <div><label>Special</label><input id="s-spc" type="number" min="0" max="100" value="${editing?.stats.SPECIAL_ABILITY ?? 92}" /></div>
        </div>
        <label>Artwork Image (PNG/JPG/WebP, max 5MB)</label>
        <input id="a-file" type="file" accept="image/png,image/jpeg,image/webp" />
        <div id="a-img-prev" style="margin-top:8px;">
          ${editing?.assetStatus === "DOWNLOADED" ? `<img src="/${editing.portraitPath}" style="max-height:80px;border:1px solid var(--border);padding:4px;" />` : ""}
        </div>
        <div style="margin-top:14px;"><button id="a-save" class="primary">${editing ? "UPDATE ALIEN & BALANCE" : "SAVE ALIEN"}</button></div>
        <div id="a-msg" class="msg"></div>
      </div>
    </div>
  `;

  el.querySelectorAll<HTMLButtonElement>("button[data-edit-a]").forEach((b) => {
    b.addEventListener("click", () => {
      editingAlienId = b.dataset.editA || null;
      render();
    });
  });

  document.getElementById("a-cancel")?.addEventListener("click", () => {
    editingAlienId = null;
    render();
  });

  document.getElementById("a-file")!.addEventListener("change", (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      document.getElementById("a-img-prev")!.innerHTML = `<img src="${url}" style="max-height:80px;border:1px solid var(--green);padding:4px;" />`;
    }
  });

  el.querySelectorAll<HTMLButtonElement>("button[data-del-a]").forEach((b) => {
    b.addEventListener("click", async () => {
      await apiFetch(`/api/admin/aliens/${b.dataset.delA}`, { method: "DELETE" });
      render();
    });
  });

  document.getElementById("a-save")!.addEventListener("click", async () => {
    const msgEl = document.getElementById("a-msg")!;
    try {
      const fileInput = document.getElementById("a-file") as HTMLInputElement;
      let portraitPath = editing?.portraitPath || "";
      if (fileInput.files?.[0]) {
        portraitPath = await uploadImage("aliens", fileInput.files[0]);
      }
      const id = (document.getElementById("a-id") as HTMLInputElement).value.trim();
      const body = JSON.stringify({
        id,
        name: (document.getElementById("a-name") as HTMLInputElement).value,
        universeId: (document.getElementById("a-uni") as HTMLSelectElement).value,
        rarity: (document.getElementById("a-rar") as HTMLSelectElement).value,
        description: (document.getElementById("a-desc") as HTMLInputElement).value,
        specialAbility: (document.getElementById("a-spec") as HTMLInputElement).value,
        strengths: (document.getElementById("a-str-txt") as HTMLInputElement).value,
        weaknesses: (document.getElementById("a-weak") as HTMLInputElement).value,
        iq: Number((document.getElementById("s-iq") as HTMLInputElement).value),
        strength: Number((document.getElementById("s-str") as HTMLInputElement).value),
        speed: Number((document.getElementById("s-spd") as HTMLInputElement).value),
        durability: Number((document.getElementById("s-dur") as HTMLInputElement).value),
        battleIq: Number((document.getElementById("s-biq") as HTMLInputElement).value),
        specialAbilityScore: Number((document.getElementById("s-spc") as HTMLInputElement).value),
        portraitPath,
        battleArtPath: portraitPath,
        active: true,
        published: true,
      });

      if (editing) {
        await apiFetch(`/api/admin/aliens/${encodeURIComponent(editing.id)}`, { method: "PUT", body });
      } else {
        await apiFetch("/api/admin/aliens", { method: "POST", body });
      }
      editingAlienId = null;
      render();
    } catch (e) {
      msgEl.className = "msg err";
      msgEl.textContent = (e as Error).message;
    }
  });
}

async function renderPreview(el: HTMLElement): Promise<void> {
  aliens = await apiFetch<Alien[]>("/api/admin/aliens");
  if (!previewAlienId && aliens[0]) previewAlienId = aliens[0].id;
  const current = aliens.find((a) => a.id === previewAlienId) || aliens[0];

  el.innerHTML = `
    <div class="panel">
      <div class="row">
        <div>
          <label>Select Alien</label>
          <select id="pv-alien">
            ${aliens.map((a) => `<option value="${a.id}" ${a.id === current?.id ? "selected" : ""}>${a.name} (${a.rarity})</option>`).join("")}
          </select>
        </div>
        <div>
          <label>Preview Rarity Treatment</label>
          <select id="pv-rar">
            ${["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"]
              .map((r) => `<option ${current?.rarity === r ? "selected" : ""}>${r}</option>`)
              .join("")}
          </select>
        </div>
      </div>
      <div class="preview-stage">
        <div id="pv-card" class="card-preview ${current?.rarity || "COMMON"}">
          <div style="width:100%;display:flex;justify-content:space-between;font-size:11px;font-weight:700;">
            <span id="pv-rar-lbl">${current?.rarity || ""}</span>
            <span>${current?.series || ""}</span>
          </div>
          ${current?.portraitPath && !current.portraitPath.endsWith(".svg") ? `<img src="${current.portraitPath.startsWith("uploads/") ? `${API_BASE}/${current.portraitPath}` : `/${current.portraitPath}`}" alt="${current.name}" />` : `<div style="font-size:28px;color:var(--green);">OMNITRIX</div>`}
          <div style="text-align:center;">
            <div style="font-weight:700;font-size:16px;">${current?.name?.toUpperCase() || ""}</div>
            <div style="font-size:11px;color:var(--muted);margin-top:4px;">
              IQ:${current?.stats.IQ} STR:${current?.stats.STRENGTH} SPD:${current?.stats.SPEED}
            </div>
          </div>
        </div>
        <button id="pv-reveal" class="primary">TEST REVEAL ANIMATION</button>
      </div>
    </div>
  `;

  document.getElementById("pv-alien")!.addEventListener("change", (e) => {
    previewAlienId = (e.target as HTMLSelectElement).value;
    renderPreview(el);
  });
  document.getElementById("pv-rar")!.addEventListener("change", (e) => {
    const r = (e.target as HTMLSelectElement).value;
    const card = document.getElementById("pv-card")!;
    card.className = `card-preview ${r}`;
    document.getElementById("pv-rar-lbl")!.textContent = r;
  });
  document.getElementById("pv-reveal")!.addEventListener("click", () => {
    const card = document.getElementById("pv-card")!;
    card.classList.remove("reveal-anim");
    void card.offsetWidth;
    card.classList.add("reveal-anim");
  });
}

async function renderAuctionAndLore(el: HTMLElement): Promise<void> {
  const [cfg, loreList, verdicts, alienList] = await Promise.all([
    apiFetch<{
      enabled: boolean;
      startingBudget: number;
      startingBid: number;
      minIncrement: number;
      auctionDurationSeconds: number;
      aliensPerPlayer: number;
      allowDuplicateAcrossMatches: boolean;
      aiProvider: string;
      aiModel: string;
    }>("/api/admin/auction/config"),
    apiFetch<
      {
        alienId: string;
        continuity: string;
        canonicalAbilities: string;
        demonstratedFeats: string;
        weaknesses: string;
        limitations: string;
        notableFights: string;
        transformations: string;
        sourceReferences: string;
      }[]
    >("/api/admin/lore"),
    apiFetch<
      {
        id: string;
        matchId: string;
        slot: string;
        alienAId: string;
        alienBId: string;
        verdict: string;
        explanation: string;
        confidence: string;
        aiProvider: string;
        reviewedByAdmin: boolean;
      }[]
    >("/api/admin/auction/verdicts"),
    apiFetch<Alien[]>("/api/admin/aliens"),
  ]);

  const loreById = new Map(loreList.map((l) => [l.alienId, l]));
  const selectedAlienId = alienList[0]?.id || "";
  const curLore = loreById.get(selectedAlienId) || {
    alienId: selectedAlienId,
    continuity: "Classic Continuity",
    canonicalAbilities: "",
    demonstratedFeats: "",
    weaknesses: "",
    limitations: "",
    notableFights: "",
    transformations: "",
    sourceReferences: "",
  };

  el.innerHTML = `
    <div class="split">
      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Auction Mode Configuration</h3>
        <div class="row">
          <div><label>Enabled</label><select id="ac-enabled"><option value="true" ${cfg.enabled ? "selected" : ""}>Yes</option><option value="false" ${!cfg.enabled ? "selected" : ""}>No</option></select></div>
          <div><label>Starting Budget</label><input id="ac-budget" type="number" value="${cfg.startingBudget}" /></div>
          <div><label>Starting Bid</label><input id="ac-startbid" type="number" value="${cfg.startingBid}" /></div>
          <div><label>Min Bid Increment</label><input id="ac-inc" type="number" value="${cfg.minIncrement}" /></div>
          <div><label>Round Duration (s)</label><input id="ac-dur" type="number" value="${cfg.auctionDurationSeconds}" /></div>
          <div><label>Aliens Per Player</label><input id="ac-count" type="number" value="${cfg.aliensPerPlayer}" /></div>
          <div><label>AI Provider</label><select id="ac-prov"><option value="GEMINI" ${cfg.aiProvider === "GEMINI" ? "selected" : ""}>GEMINI</option><option value="GROQ" ${cfg.aiProvider === "GROQ" ? "selected" : ""}>GROQ</option></select></div>
          <div><label>AI Model</label><input id="ac-model" value="${cfg.aiModel}" /></div>
        </div>
        <div style="margin-top:12px;">
          <button id="ac-save" class="primary">SAVE AUCTION CONFIG</button>
          <span id="ac-msg" class="msg" style="margin-left:10px;"></span>
        </div>
      </div>

      <div class="panel">
        <h3 style="margin-top:0;color:var(--green);">Alien Canon Lore Profile</h3>
        <label>Alien</label>
        <select id="lr-alien">${alienList.map((a) => `<option value="${a.id}">${a.name} (${a.id})</option>`).join("")}</select>
        <label>Continuity</label><input id="lr-cont" value="${curLore.continuity}" />
        <label>Canonical Abilities</label><textarea id="lr-abil">${curLore.canonicalAbilities}</textarea>
        <label>Demonstrated Feats</label><textarea id="lr-feat">${curLore.demonstratedFeats}</textarea>
        <label>Weaknesses</label><textarea id="lr-weak">${curLore.weaknesses}</textarea>
        <label>Limitations</label><textarea id="lr-lim">${curLore.limitations}</textarea>
        <label>Notable Fights</label><textarea id="lr-fight">${curLore.notableFights}</textarea>
        <label>Transformations</label><textarea id="lr-trans">${curLore.transformations}</textarea>
        <label>Source References</label><input id="lr-src" value="${curLore.sourceReferences}" />
        <div style="margin-top:12px;">
          <button id="lr-save" class="primary">SAVE LORE PROFILE</button>
          <span id="lr-msg" class="msg" style="margin-left:10px;"></span>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top:16px;">
      <h3 style="margin-top:0;color:var(--green);">AI Battle Verdicts & Review (${verdicts.length})</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr style="text-align:left;color:var(--muted);"><th>Slot</th><th>Matchup</th><th>Verdict</th><th>Confidence</th><th>Explanation</th><th>Action</th></tr></thead>
        <tbody>
          ${verdicts
            .slice(-20)
            .reverse()
            .map(
              (v) => `
            <tr style="border-top:1px solid #253123;">
              <td>${v.slot}</td>
              <td>${v.alienAId} vs ${v.alienBId}</td>
              <td style="color:${v.verdict === "NEEDS_REVIEW" ? "#ff6b6b" : "var(--green)"};font-weight:700;">${v.verdict}${v.reviewedByAdmin ? " ✓" : ""}</td>
              <td>${v.confidence}</td>
              <td>${v.explanation}</td>
              <td>
                <button class="vd-rev" data-id="${v.id}" data-out="PLAYER_1_WIN">P1</button>
                <button class="vd-rev" data-id="${v.id}" data-out="PLAYER_2_WIN">P2</button>
                <button class="vd-rev" data-id="${v.id}" data-out="DRAW">DRAW</button>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("ac-save")!.addEventListener("click", async () => {
    const msg = document.getElementById("ac-msg")!;
    try {
      await apiFetch("/api/admin/auction/config", {
        method: "PUT",
        body: JSON.stringify({
          enabled: (document.getElementById("ac-enabled") as HTMLSelectElement).value === "true",
          startingBudget: Number((document.getElementById("ac-budget") as HTMLInputElement).value),
          startingBid: Number((document.getElementById("ac-startbid") as HTMLInputElement).value),
          minIncrement: Number((document.getElementById("ac-inc") as HTMLInputElement).value),
          auctionDurationSeconds: Number((document.getElementById("ac-dur") as HTMLInputElement).value),
          aliensPerPlayer: Number((document.getElementById("ac-count") as HTMLInputElement).value),
          allowDuplicateAcrossMatches: true,
          aiProvider: (document.getElementById("ac-prov") as HTMLSelectElement).value,
          aiModel: (document.getElementById("ac-model") as HTMLInputElement).value,
        }),
      });
      msg.textContent = "Saved!";
    } catch (e) {
      msg.textContent = (e as Error).message;
    }
  });

  document.getElementById("lr-alien")!.addEventListener("change", (e) => {
    const id = (e.target as HTMLSelectElement).value;
    const l = loreById.get(id);
    (document.getElementById("lr-cont") as HTMLInputElement).value = l?.continuity || "Classic Continuity";
    (document.getElementById("lr-abil") as HTMLTextAreaElement).value = l?.canonicalAbilities || "";
    (document.getElementById("lr-feat") as HTMLTextAreaElement).value = l?.demonstratedFeats || "";
    (document.getElementById("lr-weak") as HTMLTextAreaElement).value = l?.weaknesses || "";
    (document.getElementById("lr-lim") as HTMLTextAreaElement).value = l?.limitations || "";
    (document.getElementById("lr-fight") as HTMLTextAreaElement).value = l?.notableFights || "";
    (document.getElementById("lr-trans") as HTMLTextAreaElement).value = l?.transformations || "";
    (document.getElementById("lr-src") as HTMLInputElement).value = l?.sourceReferences || "";
  });

  document.getElementById("lr-save")!.addEventListener("click", async () => {
    const id = (document.getElementById("lr-alien") as HTMLSelectElement).value;
    const msg = document.getElementById("lr-msg")!;
    try {
      const updated = await apiFetch<typeof curLore>(`/api/admin/lore/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          continuity: (document.getElementById("lr-cont") as HTMLInputElement).value,
          canonicalAbilities: (document.getElementById("lr-abil") as HTMLTextAreaElement).value,
          demonstratedFeats: (document.getElementById("lr-feat") as HTMLTextAreaElement).value,
          weaknesses: (document.getElementById("lr-weak") as HTMLTextAreaElement).value,
          limitations: (document.getElementById("lr-lim") as HTMLTextAreaElement).value,
          notableFights: (document.getElementById("lr-fight") as HTMLTextAreaElement).value,
          transformations: (document.getElementById("lr-trans") as HTMLTextAreaElement).value,
          sourceReferences: (document.getElementById("lr-src") as HTMLInputElement).value,
        }),
      });
      loreById.set(id, updated);
      msg.textContent = "Lore saved!";
    } catch (e) {
      msg.textContent = (e as Error).message;
    }
  });

  el.querySelectorAll<HTMLButtonElement>(".vd-rev").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id!;
      const outcome = btn.dataset.out!;
      await apiFetch(`/api/admin/auction/verdicts/${id}/review`, {
        method: "POST",
        body: JSON.stringify({
          verdict: outcome,
          explanation: `Reviewed by admin as ${outcome}.`,
        }),
      });
      renderAuctionAndLore(el);
    });
  });
}

render();
