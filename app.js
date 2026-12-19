const API_BASE = "https://auraffxserverinfocheckerapi.onrender.com";
const $ = id => document.getElementById(id);
const form = $("lookup-form"), input = $("uid-input"), button = $("search-button");
const statusLine = $("status-line"), resultSection = $("result-section"), emptyState = $("empty-state");
let currentPlayer = null;

function firstValue(...values) { return values.find(v => v !== undefined && v !== null && v !== ""); }
function display(value) {
  if (value === undefined || value === null || value === "") return "—";
  return typeof value === "number" ? new Intl.NumberFormat().format(value) : String(value);
}
function setText(id, value) { $(id).textContent = display(value); }
function setStatus(message = "", type = "") { statusLine.textContent = message; statusLine.className = ("status-line " + type).trim(); }
function safeObject(value) { return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
function rankValue(rank, ...keys) { return firstValue(...keys.map(key => rank?.[key])); }

function renderPlayer(raw) {
  const player = safeObject(raw.player || raw.data || raw);
  currentPlayer = player;
  const br = safeObject(firstValue(player.battle_royale, player.br, player.br_rank));
  const cs = safeObject(firstValue(player.clash_squad, player.cs, player.cs_rank));
  const guild = safeObject(player.guild), pet = safeObject(player.pet);
  setText("player-name", firstValue(player.name, player.nickname, player.username, "Unknown player"));
  setText("player-uid", firstValue(player.uid, player.account_id, player.id, input.value.trim()));
  setText("player-region", firstValue(player.region_name, player.region, "UNKNOWN"));
  setText("player-level", firstValue(player.level, player.account_level));
  setText("player-likes", firstValue(player.likes, player.like_count));
  setText("player-exp", firstValue(player.exp, player.experience));
  setText("player-credit", firstValue(player.credit_score, player.creditScore));
  setText("br-tier", rankValue(br, "tier", "current_rank", "rank"));
  setText("br-points", rankValue(br, "points", "rank_points", "score"));
  setText("br-peak", rankValue(br, "max_rank", "peak_rank", "max_tier"));
  setText("cs-tier", rankValue(cs, "tier", "current_rank", "rank"));
  setText("cs-points", rankValue(cs, "points", "rank_points", "score"));
  setText("cs-peak", rankValue(cs, "max_rank", "peak_rank", "max_tier"));
  setText("guild-name", firstValue(guild.name, guild.guild_name, "No guild information"));
  setText("guild-level", firstValue(guild.level, guild.guild_level));
  setText("guild-members", firstValue(guild.member_count, guild.members, guild.memberCount));
  setText("pet-name", firstValue(pet.name, pet.pet_name, "No pet information"));
  setText("pet-level", firstValue(pet.level, pet.pet_level));
  setText("pet-id", firstValue(pet.id, pet.pet_id));
  const initials = String(firstValue(player.name, player.nickname, "FF")).trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
  $("avatar").textContent = initials || "FF";
  $("raw-json").textContent = JSON.stringify(raw, null, 2);
  resultSection.hidden = false; emptyState.hidden = true;
  setStatus("Player profile loaded.", "success");
  resultSection.scrollIntoView({behavior:"smooth",block:"start"});
}

async function lookup(uid) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 75000);
  try {
    const response = await fetch(API_BASE + "/api/player?uid=" + encodeURIComponent(uid), {
      headers: {Accept:"application/json"}, signal: controller.signal
    });
    if (response.status === 429) throw new Error("The API is busy. Wait a few seconds and try again.");
    let payload;
    try { payload = await response.json(); }
    catch { throw new Error("The API returned an unreadable response. Try again later."); }
    if (!response.ok || payload?.success === false || payload?.error)
      throw new Error(payload?.error || payload?.message || ("Lookup failed (HTTP " + response.status + ")."));
    const player = payload?.player || payload?.data || payload;
    if (!player || typeof player !== "object" || Array.isArray(player) || !Object.keys(player).length)
      throw new Error("No player profile was returned for that UID.");
    return payload;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The API took too long to respond. It may be waking up; try again.");
    if (error instanceof TypeError) throw new Error("Could not reach the API. Check your connection and try again.");
    throw error;
  } finally { clearTimeout(timeout); }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const uid = input.value.trim();
  if (!/^\d{5,20}$/.test(uid)) { setStatus("Enter a numeric UID between 5 and 20 digits.", "error"); input.focus(); return; }
  button.disabled = true; button.querySelector("span").textContent = "CHECKING...";
  setStatus("Connecting to the player database…");
  try { renderPlayer(await lookup(uid)); }
  catch (error) { setStatus(error.message || "Something went wrong. Please try again.", "error"); resultSection.hidden = true; emptyState.hidden = false; }
  finally { button.disabled = false; button.querySelector("span").textContent = "CHECK UID"; }
});

$("copy-button").addEventListener("click", async () => {
  if (!currentPlayer) return;
  const summary = [
    "Player: " + firstValue(currentPlayer.name, currentPlayer.nickname, "Unknown"),
    "UID: " + firstValue(currentPlayer.uid, currentPlayer.account_id, input.value.trim()),
    "Level: " + firstValue(currentPlayer.level, "—"),
    "Region: " + firstValue(currentPlayer.region_name, currentPlayer.region, "—"),
    "Likes: " + firstValue(currentPlayer.likes, "—")
  ].join("\n");
  try { await navigator.clipboard.writeText(summary); $("copy-button").textContent = "COPIED"; }
  catch { setStatus("Clipboard access is unavailable in this browser.", "error"); }
});

// Wake the free Render service; its first request may take longer after inactivity.
fetch(API_BASE + "/health", {headers:{Accept:"application/json"}}).catch(() => {});