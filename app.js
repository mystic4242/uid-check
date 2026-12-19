const API_BASE = "https://auraffxserverinfocheckerapi.onrender.com";
const $ = id => document.getElementById(id);
const form = $("lookup-form"), input = $("uid-input"), button = $("search-button");
const statusLine = $("status-line"), resultSection = $("result-section"), emptyState = $("empty-state");
let currentPlayer = null;
let allFieldRows = [];

function firstValue(...values) { return values.find(v => v !== undefined && v !== null && v !== ""); }
function display(value) {
  if (value === undefined || value === null || value === "" || value === "None") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return new Intl.NumberFormat().format(value);
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
function setText(id, value) { $(id).textContent = display(value); }
function setStatus(message = "", type = "") { statusLine.textContent = message; statusLine.className = ("status-line " + type).trim(); }
function safeObject(value) { return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
function rankValue(rank, ...keys) { return firstValue(...keys.map(key => rank?.[key])); }
function labelize(key) { return String(key).replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/[_-]+/g," ").replace(/\\bbr\\b/gi,"BR").replace(/\\bcs\\b/gi,"CS").replace(/\\buid\\b/gi,"UID").replace(/\\bid\\b/gi,"ID").replace(/\\bexp\\b/gi,"EXP").replace(/\\bbp\\b/gi,"BP").replace(/\\bapi\\b/gi,"API").replace(/\\b ob /gi," OB ").replace(/^\\w/,c=>c.toUpperCase()); }
function addFieldCard(container, label, value) {
  const card = document.createElement("div");
  card.className = "all-field";
  const name = document.createElement("span"); name.className = "all-field-label"; name.textContent = labelize(label);
  const val = document.createElement("strong"); val.className = "all-field-value"; val.textContent = display(value);
  card.append(name,val); container.append(card);
}
function renderAllFields(player, raw) {
  const host = $("all-fields-container");
  host.replaceChildren();
  const fields = Array.isArray(player.all_fields) ? player.all_fields : (Array.isArray(raw.all_fields) ? raw.all_fields : []);
  const normalized = fields.filter(item => item && typeof item.key === "string").map(item => ({key:item.key,label:item.label || item.key,value:item.value}));
  const known = new Set(normalized.map(item => item.key));
  const extraGroups = [
    ["Battle Royale", safeObject(player.battle_royale)],
    ["Clash Squad", safeObject(player.clash_squad)],
    ["Guild", safeObject(player.guild)],
    ["Guild Leader", Object.fromEntries(Object.entries(player).filter(([key])=>key.startsWith("guild_leader_")).map(([key,value])=>[key.replace(/^guild_leader_/,""),value]))],
    ["Equipment", safeObject(player.equipment)],
    ["Pet", safeObject(player.pet)],
    ["Valuation", safeObject(player.valuation)]
  ];
  const groups = [
    {title:"Player & Account", test:k=>/^(name|uid|id|region|region_name|region_flag|account_type|level|exp|likes|gender|language|signature|created_at|days_old|last_login|last_updated|fetched_at|source|release_version|most_recent_ob|season_id|mode_prefer|time_active|honor_score|credit_score|fromDatabase|cached|success|years_old|diamond_cost|booyah_pass|fire_pass|has_elite_pass|prime_level|celebrity_status|title|rank_show)$/.test(k)},
    {title:"Ranked Stats", test:k=>/^(br_|cs_|show_br_rank|show_cs_rank|battle_royale|clash_squad)/.test(k)},
    {title:"Guild & Guild Leader", test:k=>k.startsWith("guild_")},
    {title:"Pet", test:k=>k.startsWith("pet_")},
    {title:"Equipment & Cosmetics", test:k=>/^(equipped_|avatar_id|badge_id|banner_id|banner_image|bottom_id|bp_badges|face_paint_id|head_id|mask_id|pin_id|shoe_id|top_id|transform_animation_id)/.test(k)}
  ];
  const used = new Set();
  const addGroup = (title, items) => {
    if (!items.length) return;
    const section = document.createElement("section"); section.className = "all-fields-group";
    const heading = document.createElement("h3"); heading.textContent = title;
    const grid = document.createElement("div"); grid.className = "all-fields-grid";
    items.forEach(item=>{addFieldCard(grid,item.label || item.key,item.value);used.add(item.key);});
    section.append(heading,grid); host.append(section);
  };
  groups.forEach(group=>addGroup(group.title,normalized.filter(item=>!used.has(item.key)&&group.test(item.key))));
  addGroup("Other Account Data",normalized.filter(item=>!used.has(item.key)));
  extraGroups.forEach(([title,obj])=>{
    const entries = Object.entries(obj).filter(([,value])=>value!==undefined);
    if (!entries.length) return;
    const section = document.createElement("section"); section.className = "all-fields-group nested-fields";
    const heading = document.createElement("h3"); heading.textContent = title + " · structured";
    const grid = document.createElement("div"); grid.className = "all-fields-grid";
    entries.forEach(([key,value])=>addFieldCard(grid,key,value));
    section.append(heading,grid); host.append(section);
  });
  if (!normalized.length) {
    const note = document.createElement("p"); note.className="data-note"; note.textContent="The API did not provide an all_fields list. Available structured data is shown below.";
    host.append(note);
    extraGroups.forEach(([title,obj])=>{Object.entries(obj).forEach(([key,value])=>addFieldCard(host,key,value));});
  }
  allFieldRows = Array.from(host.querySelectorAll(".all-field"));
  $("all-fields-count").textContent = normalized.length ? normalized.length + " API fields" : "Structured data";
  filterAllFields($("field-search").value);
}
function filterAllFields(query) {
  const term = String(query || "").trim().toLowerCase();
  allFieldRows.forEach(card=>{card.hidden = term && !card.textContent.toLowerCase().includes(term);});
  hostGroupVisibility();
}
function hostGroupVisibility() {
  document.querySelectorAll(".all-fields-group").forEach(group=>{
    group.hidden = !Array.from(group.querySelectorAll(".all-field")).some(card=>!card.hidden);
  });
}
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
  setText("guild-name", firstValue(guild.name, guild.guild_name, player.guild_name, "No guild information"));
  setText("guild-level", firstValue(guild.level, guild.guild_level, player.guild_level));
  setText("guild-members", firstValue(guild.member_count, guild.members, guild.memberCount, player.guild_members));
  setText("pet-name", firstValue(pet.name, pet.pet_name, player.pet_name, "No pet information"));
  setText("pet-level", firstValue(pet.level, pet.pet_level, player.pet_level));
  setText("pet-id", firstValue(pet.id, pet.pet_id, player.pet_id));
  const initials = String(firstValue(player.name, player.nickname, "FF")).trim().split(/\\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
  $("avatar").textContent = initials || "FF";
  $("raw-json").textContent = JSON.stringify(raw, null, 2);
  renderAllFields(player, raw);
  resultSection.hidden = false; emptyState.hidden = true;
  setStatus("Player profile loaded.", "success");
  resultSection.scrollIntoView({behavior:"smooth",block:"start"});
}
async function lookup(uid) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 75000);
  try {
    const response = await fetch(API_BASE + "/api/player?uid=" + encodeURIComponent(uid), {headers:{Accept:"application/json"},signal:controller.signal});
    if (response.status === 429) throw new Error("The API is busy. Wait a few seconds and try again.");
    let payload;
    try { payload = await response.json(); } catch { throw new Error("The API returned an unreadable response. Try again later."); }
    if (!response.ok || payload?.success === false || payload?.error) throw new Error(payload?.error || payload?.message || ("Lookup failed (HTTP " + response.status + ")."));
    const player = payload?.player || payload?.data || payload;
    if (!player || typeof player !== "object" || Array.isArray(player) || !Object.keys(player).length) throw new Error("No player profile was returned for that UID.");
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
  if (!/^\\d{5,20}$/.test(uid)) { setStatus("Enter a numeric UID between 5 and 20 digits.", "error"); input.focus(); return; }
  button.disabled = true; button.querySelector("span").textContent = "CHECKING...";
  setStatus("Connecting to the player database…");
  try { renderPlayer(await lookup(uid)); }
  catch (error) { setStatus(error.message || "Something went wrong. Please try again.", "error"); resultSection.hidden = true; emptyState.hidden = false; }
  finally { button.disabled = false; button.querySelector("span").textContent = "CHECK UID"; }
});
$("copy-button").addEventListener("click", async () => {
  if (!currentPlayer) return;
  const summary = ["Player: " + firstValue(currentPlayer.name,currentPlayer.nickname,"Unknown"),"UID: " + firstValue(currentPlayer.uid,currentPlayer.account_id,input.value.trim()),"Level: " + firstValue(currentPlayer.level,"—"),"Region: " + firstValue(currentPlayer.region_name,currentPlayer.region,"—"),"Likes: " + firstValue(currentPlayer.likes,"—")].join("\\n");
  try { await navigator.clipboard.writeText(summary); $("copy-button").textContent = "COPIED"; }
  catch { setStatus("Clipboard access is unavailable in this browser.", "error"); }
});
$("field-search").addEventListener("input",event=>filterAllFields(event.target.value));
fetch(API_BASE + "/health", {headers:{Accept:"application/json"}}).catch(() => {});
