const API_BASE = "https://auraffxserverinfocheckerapi.onrender.com";
const $ = id => document.getElementById(id);
const form = $("lookup-form"), input = $("uid-input"), button = $("search-button");
const statusLine = $("status-line"), resultSection = $("result-section"), emptyState = $("empty-state");
let currentPlayer = null, allFieldRows = [];

const object = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const first = (...values) => values.find(value => value !== undefined && value !== null && value !== "" && value !== "None");
const fmt = value => {
  if (value === undefined || value === null || value === "" || value === "None") return "Not set";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return new Intl.NumberFormat().format(value);
  if (Array.isArray(value)) return value.length ? value.map(fmt).join(", ") : "—";
  if (typeof value === "object") return Object.entries(value).map(([k,v]) => k + ": " + fmt(v)).join(" · ");
  return String(value);
};
const setText = (id,value) => { const el=$(id); if(el) el.textContent=fmt(value); };
const setStatus = (message="",type="") => { statusLine.textContent=message; statusLine.className=("status-line "+type).trim(); };
const labelize = key => String(key).replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/[_-]+/g," ").replace(/\bbr\b/gi,"BR").replace(/\bcs\b/gi,"CS").replace(/\buid\b/gi,"UID").replace(/\bid\b/gi,"ID").replace(/\bexp\b/gi,"EXP").replace(/\bbp\b/gi,"BP").replace(/^\w/,c=>c.toUpperCase());

function addFieldCard(container,label,value){
  const card=document.createElement("div"); card.className="all-field";
  const name=document.createElement("span"); name.className="all-field-label"; name.textContent=labelize(label);
  const val=document.createElement("strong"); val.className="all-field-value"; val.textContent=fmt(value);
  card.append(name,val); container.append(card);
}
function getValue(profile,fieldMap,key,...paths){
  const fromPaths=paths.map(path=>path.split(".").reduce((value,part)=>value?.[part],profile));
  return first(...fromPaths,fieldMap.get(key));
}
function renderAllFields(profile,fieldMap){
  const host=$("all-fields-container"); host.replaceChildren();
  const source=Array.from(fieldMap,([key,value])=>({key,value}));
  // Include additional response-level fields that are not part of all_fields.
  const excludedRoot=new Set(["all_fields","player","raw","raw_data","battle_royale","clash_squad","guild","pet","equipment","valuation"]);
  Object.entries(profile).forEach(([key,value])=>{
    if(excludedRoot.has(key)||fieldMap.has(key)||value===undefined||value===null||typeof value==="object")return;
    source.push({key,value});
  });
  const groups=[
    {title:"Player & Account",test:k=>/^(name|uid|id|region|region_name|region_flag|account_type|level|exp|likes|gender|language|signature|created_at|days_old|last_login|last_updated|fetched_at|source|release_version|most_recent_ob|season_id|mode_prefer|time_active|honor_score|credit_score|fromDatabase|cached|success|years_old|diamond_cost|booyah_pass|fire_pass|has_elite_pass|prime_level|celebrity_status|title|rank_show)$/.test(k)},
    {title:"Ranked Stats",test:k=>/^(br_|cs_|show_br_rank|show_cs_rank)/.test(k)},
    {title:"Guild & Guild Leader",test:k=>k.startsWith("guild_")},
    {title:"Pet",test:k=>k.startsWith("pet_")},
    {title:"Equipment & Cosmetics",test:k=>/^(equipped_|avatar_id|badge_id|banner_id|banner_image|bottom_id|bp_badges|face_paint_id|head_id|mask_id|pin_id|shoe_id|top_id|transform_animation_id)/.test(k)}
  ];
  const used=new Set();
  const addGroup=(title,items)=>{
    if(!items.length)return;
    const section=document.createElement("section");section.className="all-fields-group";
    const heading=document.createElement("h3");heading.textContent=title;
    const grid=document.createElement("div");grid.className="all-fields-grid";
    items.forEach(item=>{addFieldCard(grid,item.key,item.value);used.add(item.key);});
    section.append(heading,grid);host.append(section);
  };
  groups.forEach(group=>addGroup(group.title,source.filter(item=>!used.has(item.key)&&group.test(item.key))));
  addGroup("Other Account Data",source.filter(item=>!used.has(item.key)));
  const structured=[
    ["Battle Royale",profile.battle_royale],
    ["Clash Squad",profile.clash_squad],
    ["Guild Details",profile.guild],
    ["Guild Leader",Object.fromEntries(Object.entries(profile).filter(([key])=>key.startsWith("guild_leader_")))],
    ["Equipment Details",profile.equipment],
    ["Pet Details",profile.pet],
    ["Valuation",profile.valuation]
  ];
  structured.forEach(([title,data])=>{
    const entries=Object.entries(object(data)).filter(([,value])=>value!==undefined);
    if(!entries.length)return;
    const section=document.createElement("section");section.className="all-fields-group nested-fields";
    const heading=document.createElement("h3");heading.textContent=title;
    const grid=document.createElement("div");grid.className="all-fields-grid";
    entries.forEach(([key,value])=>addFieldCard(grid,key,value));
    section.append(heading,grid);host.append(section);
  });

  // raw_data contains additional original API sections (including guild-owner
  // rank entries) that are not represented in the flattened all_fields list.
  let rawSections=profile.raw_data;
  if(typeof rawSections==="string"){try{rawSections=JSON.parse(rawSections);}catch{rawSections=null;}}
  const renderNested=(parent,title,data)=>{
    if(Array.isArray(data)){
      addFieldCard(parent,title,data.map(item=>typeof item==="object"?JSON.stringify(item):item).join(" · "));
      return;
    }
    if(!data||typeof data!=="object"){addFieldCard(parent,title,data);return;}
    Object.entries(data).forEach(([key,value])=>{
      const path=title?title+" · "+labelize(key):labelize(key);
      if(value&&typeof value==="object"&&!Array.isArray(value))renderNested(parent,path,value);
      else addFieldCard(parent,path,Array.isArray(value)?value.map(item=>typeof item==="object"?JSON.stringify(item):item).join(" · "):value);
    });
  };
  if(rawSections&&typeof rawSections==="object"){
    const section=document.createElement("section");section.className="all-fields-group nested-fields";
    const heading=document.createElement("h3");heading.textContent="Original API Data · Nested Sections";
    const grid=document.createElement("div");grid.className="all-fields-grid";
    Object.entries(rawSections).forEach(([key,value])=>renderNested(grid,key,value));
    section.append(heading,grid);host.append(section);
  }
  allFieldRows=Array.from(host.querySelectorAll(".all-field"));
  $("all-fields-count").textContent=source.length+" API fields";
  filterAllFields($("field-search").value);
}
function filterAllFields(query){
  const term=String(query||"").trim().toLowerCase();
  allFieldRows.forEach(card=>card.hidden=!!term&&!card.textContent.toLowerCase().includes(term));
  document.querySelectorAll(".all-fields-group").forEach(group=>group.hidden=!Array.from(group.querySelectorAll(".all-field")).some(card=>!card.hidden));
}
function renderPlayer(raw){
  // The API duplicates data at the response root and inside player/data. Merge all layers
  // so a thinner nested object cannot hide fields returned at the root.
  const profile={...object(raw),...object(raw.data),...object(raw.player)};
  const fields=Array.isArray(profile.all_fields)?profile.all_fields:(Array.isArray(raw.all_fields)?raw.all_fields:[]);
  const fieldMap=new Map(fields.filter(item=>item&&typeof item.key==="string").map(item=>[item.key,item.value]));
  currentPlayer=profile;
  const br=object(profile.battle_royale),cs=object(profile.clash_squad);
  const guild=object(profile.guild),pet=object(profile.pet);
  const value=(key,...paths)=>getValue(profile,fieldMap,key,...paths);
  const name=value("name","name","nickname","username");
  const uid=value("uid","uid","account_id","id")||input.value.trim();
  const region=value("region_name","region_name","region");
  setText("player-name",name||"Unknown player");
  setText("player-uid",uid);
  setText("player-region",region||"UNKNOWN");
  setText("player-level",value("level","level","account_level"));
  setText("player-likes",value("likes","likes","like_count"));
  setText("player-exp",value("exp","exp","experience"));
  setText("player-credit",value("credit_score","credit_score","creditScore"));
  const primeLevel=first(value("prime_level","prime_level"),object(profile.raw_data?.AccountInfo).PrimeLevel);
  setText("player-prime",primeLevel===undefined?"Not available":primeLevel);
  setText("br-tier",first(br.tier,value("br_rank","br_rank")));
  setText("br-points",first(br.points,value("br_rank_point","br_rank_point")));
  setText("br-peak",first(br.max_rank,value("br_max_rank","br_max_rank")));
  setText("cs-tier",first(cs.tier,value("cs_rank","cs_rank")));
  setText("cs-points",first(cs.points,value("cs_rank_point","cs_rank_point","cs_points")));
  setText("cs-peak",first(cs.max_rank,value("cs_max_rank","cs_max_rank")));
  setText("guild-name",first(guild.name,value("guild_name","guild_name"))||"No guild information");
  setText("guild-level",first(guild.level,value("guild_level","guild_level")));
  setText("guild-members",first(guild.member_count,value("guild_member","guild_member","guild_members")));
  setText("pet-name",first(pet.name,value("pet_name","pet_name"))||"No pet information");
  setText("pet-level",first(pet.level,value("pet_level","pet_level")));
  setText("pet-id",first(pet.id,value("pet_id","pet_id")));
  const initials=String(name||"FF").trim().split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase();
  $("avatar").textContent=initials||"FF";
  $("raw-json").textContent=JSON.stringify(raw,null,2);
  renderAllFields(profile,fieldMap);
  resultSection.hidden=false;emptyState.hidden=true;
  setStatus("Player profile loaded.","success");
  resultSection.scrollIntoView({behavior:"smooth",block:"start"});
}
async function lookup(uid){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),75000);
  try{
    const response=await fetch(API_BASE+"/api/player?uid="+encodeURIComponent(uid),{headers:{Accept:"application/json"},signal:controller.signal});
    if(response.status===429)throw new Error("The API is busy. Wait a few seconds and try again.");
    let payload;try{payload=await response.json();}catch{throw new Error("The API returned an unreadable response. Try again later.");}
    if(!response.ok||payload?.success===false||payload?.error)throw new Error(payload?.error||payload?.message||("Lookup failed (HTTP "+response.status+")."));
    const data=payload?.player||payload?.data||payload;
    if(!data||typeof data!=="object"||Array.isArray(data)||!Object.keys(data).length)throw new Error("No player profile was returned for that UID.");
    return payload;
  }catch(error){
    if(error.name==="AbortError")throw new Error("The API took too long to respond. It may be waking up; try again.");
    if(error instanceof TypeError)throw new Error("Could not reach the API. Check your connection and try again.");
    throw error;
  }finally{clearTimeout(timeout);}
}
form.addEventListener("submit",async event=>{
  event.preventDefault();const uid=input.value.trim();
  if(!/^\d{5,20}$/.test(uid)){setStatus("Enter a numeric UID between 5 and 20 digits.","error");input.focus();return;}
  button.disabled=true;button.querySelector("span").textContent="CHECKING...";
  setStatus("Connecting to the player database…");
  try{renderPlayer(await lookup(uid));}
  catch(error){setStatus(error.message||"Something went wrong. Please try again.","error");resultSection.hidden=true;emptyState.hidden=false;}
  finally{button.disabled=false;button.querySelector("span").textContent="CHECK UID";}
});
$("copy-button").addEventListener("click",async()=>{
  if(!currentPlayer)return;
  const summary=["Player: "+first(currentPlayer.name,"Unknown"),"UID: "+first(currentPlayer.uid,input.value.trim()),"Level: "+first(currentPlayer.level,"—"),"Prime Level: "+first(currentPlayer.prime_level,"Not available"),"Region: "+first(currentPlayer.region_name,currentPlayer.region,"—"),"Likes: "+first(currentPlayer.likes,"—")].join("\n");
  try{await navigator.clipboard.writeText(summary);$("copy-button").textContent="COPIED";}
  catch{setStatus("Clipboard access is unavailable in this browser.","error");}
});
$("field-search").addEventListener("input",event=>filterAllFields(event.target.value));
fetch(API_BASE+"/health",{headers:{Accept:"application/json"}}).catch(()=>{});


/* Reveal the page after its assets have loaded, with a brief branded intro. */
const siteLoader = $("site-loader");
const loaderStartedAt = performance.now();
window.addEventListener("load", () => {
  const remaining = Math.max(0, 900 - (performance.now() - loaderStartedAt));
  setTimeout(() => {
    siteLoader?.classList.add("is-hidden");
    setTimeout(() => siteLoader?.remove(), 500);
  }, remaining);
}, { once: true });
