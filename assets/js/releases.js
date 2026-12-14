// Live release data from the GitHub REST API (CORS-enabled, no token: 60 requests per hour per visitor IP).
// Download links resolve to the exact files of the latest stable release when the page loads, so a new release
// needs no change to this site. If the API cannot be reached, each link keeps its fallback href, the
// "latest release" page on GitHub, and the changelog shows a link to GitHub Releases.
const REPO = "shellfin-app/shellfin";
const API = `https://api.github.com/repos/${REPO}`;
const RELEASES_URL = `https://github.com/${REPO}/releases`;

// Asset name patterns of the release workflow, e.g. Shellfin_0.2.0_x64-setup.exe, Shellfin-0.2.0-1.x86_64.rpm.
const ASSETS = {
  "win-x64": /_x64-setup\.exe$/,
  "win-arm64": /_arm64-setup\.exe$/,
  "mac-arm64": /_aarch64\.dmg$/,
  "linux-appimage": /_amd64\.AppImage$/,
  "linux-deb": /_amd64\.deb$/,
  "linux-rpm": /\.x86_64\.rpm$/,
};

const OS_LABELS = {
  "win-x64": "Windows",
  "win-arm64": "Windows (ARM64)",
  "mac-arm64": "macOS",
  "linux-appimage": "Linux",
};

const CACHE_KEY = "shellfin:releases";
const CACHE_MS = 10 * 60 * 1000;

function detectOs() {
  const ua = navigator.userAgent;
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  if (/iPhone|iPad|Android/i.test(ua)) return null;
  if (/Win/i.test(platform) || /Windows/.test(ua)) return /ARM64|aarch64/i.test(ua) ? "win-arm64" : "win-x64";
  if (/Mac/i.test(platform) || /Mac OS X/.test(ua)) return "mac-arm64";
  if (/Linux/i.test(platform) || /Linux|X11/.test(ua)) return "linux-appimage";
  return null;
}

const fmtSize = (bytes) => `${Math.max(1, Math.round(bytes / 1048576))} MB`;
const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const isStable = (r) => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name);

// One request serves both the download links and the changelog; cached briefly per tab to spare the rate limit.
async function loadReleases() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;
  } catch {}
  const res = await fetch(`${API}/releases?per_page=30`, {
    headers: { Accept: "application/vnd.github.html+json" },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const data = (await res.json()).filter(isStable).map((r) => ({
    tag_name: r.tag_name,
    html_url: r.html_url,
    published_at: r.published_at,
    body_html: r.body_html,
    assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
  }));
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {}
  return data;
}

function applyLatest(rel) {
  document.querySelectorAll("[data-version]").forEach((el) => (el.textContent = rel.tag_name));
  document.querySelectorAll("[data-release-date]").forEach((el) => (el.textContent = fmtDate(rel.published_at)));
  document.querySelectorAll("[data-release-date-wrap]").forEach((el) => (el.hidden = false));
  document.querySelectorAll("[data-asset]").forEach((el) => {
    const re = ASSETS[el.dataset.asset];
    const asset = re && rel.assets.find((a) => re.test(a.name));
    if (!asset) return;
    el.href = asset.url;
    const size = el.querySelector("[data-size]");
    if (size) size.textContent = fmtSize(asset.size);
  });
  const sums = rel.assets.find((a) => a.name === "SHA256SUMS");
  if (sums) document.querySelectorAll("[data-sums]").forEach((el) => (el.href = sums.url));
}

function renderChangelog(container, releases, limit) {
  container.replaceChildren();
  releases.slice(0, limit).forEach((r, i) => {
    const d = document.createElement("details");
    d.className = "release";
    d.open = i === 0;
    const summary = document.createElement("summary");
    const tag = Object.assign(document.createElement("span"), { className: "release-tag", textContent: r.tag_name });
    const date = Object.assign(document.createElement("time"), {
      className: "release-date",
      dateTime: r.published_at,
      textContent: fmtDate(r.published_at),
    });
    const row = Object.assign(document.createElement("span"), { className: "sum" }); // see .sum in site.css
    row.append(tag, date);
    summary.append(row);
    const body = document.createElement("div");
    body.className = "release-body";
    body.innerHTML = r.body_html || "<p>No release notes.</p>"; // rendered and sanitized by GitHub
    d.append(summary, body);
    container.append(d);
  });
}

export async function init({ changelog, limit = 8 } = {}) {
  const os = detectOs();
  // Download accordion: mark and open the visitor's platform, or the first one when it is unknown (e.g. a phone).
  const cards = [...document.querySelectorAll("[data-os-card]")];
  const current = cards.find((el) => !!os && os.startsWith(el.dataset.osCard));
  cards.forEach((el) => el.classList.toggle("is-current", el === current));
  const openCard = current || cards[0];
  if (openCard && !cards.some((el) => el.open)) openCard.open = true;
  const primary = document.querySelector("[data-primary-download]");
  if (primary && os) {
    primary.dataset.asset = os;
    primary.querySelector("[data-os-label]").textContent = OS_LABELS[os];
  }

  try {
    const releases = await loadReleases();
    if (releases.length) applyLatest(releases[0]);
    if (changelog) renderChangelog(changelog, releases, limit);
  } catch (e) {
    console.warn("Could not load releases from GitHub; links point to the releases page.", e);
    if (changelog) {
      changelog.innerHTML = `<p class="muted">Could not load the changelog right now. <a href="${RELEASES_URL}">Read it on GitHub Releases →</a></p>`;
    }
  }
}
