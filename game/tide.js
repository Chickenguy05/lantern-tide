"use strict";

const species = [
  { name: "Chalkfin", depth: "Shelf", metres: 4, weight: "0.8", worth: 8, color: "#b8e1bd", height: 203, surge: 1.7, rest: 1.65, pull: .52, size: 23 },
  { name: "Copper Siltback", depth: "Silt bed", metres: 9, weight: "1.6", worth: 16, color: "#e9ad73", height: 320, surge: 1.45, rest: 1.55, pull: .66, size: 30 },
  { name: "Vesper Ray", depth: "Trench", metres: 15, weight: "2.4", worth: 24, color: "#c1b7ed", height: 423, surge: 2.05, rest: 1.55, pull: .78, size: 35 },
];
const $ = id => document.getElementById(id);
const canvas = $("quarry");
const ctx = canvas.getContext("2d");
const action = $("act");
const depthButtons = [...document.querySelectorAll("[data-depth]")];
const maxCasts = 6;
let state;
let held = false;
let reelPointer = false;

function reset() {
  held = false;
  state = {
    depth: 0, phase: "ready", age: 0, used: 0, catches: [], tension: .2,
    distance: 14, strain: 0, result: null, note: "Pick a depth and cast.",
  };
  renderHud();
}

function choose(depth) {
  if (!["ready", "landed", "missed"].includes(state.phase)) return;
  state.depth = (depth + species.length) % species.length;
  renderHud();
}

function start() {
  if (state.phase === "end") return reset();
  if (state.phase === "bite") {
    state.phase = "fight";
    state.age = 0;
    state.tension = .2;
    state.strain = 0;
    state.distance = 13 + state.depth * 3;
    state.note = "Fish on. Reel when it rests.";
  } else if (["ready", "landed", "missed"].includes(state.phase)) {
    state.phase = "waiting";
    state.age = 0;
    state.result = null;
    state.note = "Watch the float for a committed bite.";
  }
  renderHud();
}

function resolve(caught, message) {
  const fish = species[state.depth];
  state.used++;
  state.age = 0;
  held = false;
  if (caught) state.catches.push(fish);
  state.result = caught ? fish : null;
  const won = new Set(state.catches).size === species.length;
  state.phase = won || state.used === maxCasts ? "end" : caught ? "landed" : "missed";
  state.note = state.phase === "end"
    ? won ? "Survey complete. All three species recorded." : "Survey closed. Some species are still missing."
    : message;
  renderHud();
}

function isSurge(fish) {
  return (state.age % (fish.rest + fish.surge)) > fish.rest;
}

function tick(dt) {
  const fish = species[state.depth];
  state.age += dt;
  if (state.phase === "waiting" && state.age > 2.45 + state.depth * .42) {
    state.phase = "bite";
    state.age = 0;
    state.note = "Float down. Strike now!";
    renderHud();
  } else if (state.phase === "bite" && state.age > 2.6) {
    resolve(false, "The float resurfaced. The bait is gone.");
  } else if (state.phase === "fight") {
    const surge = isSurge(fish);
    if (held) {
      state.distance -= dt * (surge ? .8 : 5.6);
      state.tension += dt * (surge ? fish.pull : .15);
    } else {
      state.distance += dt * (surge ? .72 : .24);
      state.tension -= dt * (surge ? .58 : .39);
    }
    state.distance = Math.min(state.distance, 23);
    state.tension = Math.max(.08, Math.min(1, state.tension));
    state.strain = state.tension > .95 ? state.strain + dt : 0;
    if (state.strain > .38) resolve(false, "Line snapped. Let the next surge run.");
    else if (state.distance <= 0) resolve(true, `${fish.name} landed. ${fish.weight} kg · +${fish.worth} credits.`);
    else {
      state.note = surge ? "Surge! Release the reel." : "Fish resting. Reel it in.";
      renderHud();
    }
  }
}

function renderHud() {
  const fighting = state.phase === "fight";
  document.body.dataset.phase = state.phase;
  document.body.classList.toggle("surge", fighting && isSurge(species[state.depth]));
  $("casts").textContent = `${maxCasts - state.used} / ${maxCasts}`;
  $("caught").textContent = state.catches.length;
  $("credits").textContent = state.catches.reduce((total, fish) => total + fish.worth, 0);
  if ($("status").textContent !== state.note) $("status").textContent = state.note;
  $("meters").hidden = !fighting;
  const load = Math.round(state.tension * 100);
  $("tension").value = load;
  $("load").textContent = load + "%";
  $("distance").textContent = Math.max(0, state.distance).toFixed(1) + " m";
  const labels = { waiting: "Watching the float", bite: "Strike", fight: "Hold to reel", end: "Start a new survey" };
  const label = labels[state.phase] ?? "Cast line";
  if (action.textContent !== label) action.textContent = label;
  action.disabled = state.phase === "waiting";
  depthButtons.forEach((button, depth) => {
    button.setAttribute("aria-pressed", depth === state.depth);
    button.disabled = ["waiting", "bite", "fight", "end"].includes(state.phase);
  });
  if ($("log").dataset.count !== String(state.catches.length)) {
    $("log").dataset.count = state.catches.length;
    const rows = state.catches.map(fish => {
      const entry = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = fish.name;
      entry.append(title, `${fish.depth} · ${fish.weight} kg · ${fish.worth} cr`);
      return entry;
    });
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.textContent = "No landings yet";
      rows.push(empty);
    }
    $("log").replaceChildren(...rows);
  }
}

function polygon(fill, points) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function stroke(color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.stroke();
}

function ellipse(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function background(time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 148);
  sky.addColorStop(0, "#263e4d");
  sky.addColorStop(1, "#c49b78");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 150);
  ellipse("#f1d2a1", 780, 62, 23, 23);
  polygon("#435955", [[0,144],[0,65],[90,83],[137,51],[188,69],[255,130],[420,150],[540,113],[615,115],[689,85],[704,97],[770,92],[849,121],[960,75],[960,154]]);
  polygon("#2d4544", [[0,115],[84,126],[151,104],[232,116],[314,136],[504,146],[669,121],[834,125],[919,98],[960,113],[960,151],[0,151]]);
  const water = ctx.createLinearGradient(0, 144, 0, 550);
  water.addColorStop(0, "#538a7e");
  water.addColorStop(.45, "#23555b");
  water.addColorStop(1, "#0d2a39");
  ctx.fillStyle = water;
  ctx.fillRect(0, 144, 960, 416);
  for (let i = 0; i < 12; i++) {
    const x = 62 + i * 87 + Math.sin(i + time * .5) * 18;
    polygon(i % 3 === 0 ? "#b0d5a312" : "#b0d5a307", [[x,144],[x+12,144],[x+130,440],[x+108,440]]);
  }
  const cliff = [[0,230],[84,250],[141,232],[217,245],[295,229],[352,269],[371,334],[473,346],[565,375],[603,432],[685,459],[777,453],[827,413],[912,421],[960,385],[960,560],[0,560]];
  polygon("#3d514d", cliff);
  polygon("#233c3c", [[0,262],[87,289],[182,270],[302,270],[337,317],[367,376],[487,385],[550,419],[615,482],[777,494],[865,459],[960,457],[960,560],[0,560]]);
  stroke("#b3c4a679", 2, cliff.slice(0, 16));
  for (let i = 0; i < 90; i++) {
    const x = (i * 71.79) % 954;
    const y = 151 + (i * 39.7) % 348;
    ellipse("#b6d7bd32", x + Math.sin(time + i) * 4, y, i % 4 === 0 ? 1.7 : .8, .85);
  }
  for (let i = 0; i < 18; i++) {
    const x = (i * 63 + time * 9) % 960;
    const y = 147 + (i % 4) * 4;
    stroke(i % 2 ? "#c1e3c95c" : "#183e3e66", 1, [[x,y],[x+22+i%10,y]]);
  }
}

function drawFish(fish, x, y, scale, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const size = fish.size;
  if (fish.metres === 15) {
    polygon(fish.color, [[-size,0],[0,-size*.73],[size,-1],[5,size*.54]]);
    stroke(fish.color, 2, [[6,1],[size+12,10],[size+24,1+pulse*4]]);
  } else {
    ellipse(fish.color, 0, 0, size, size * .39);
    polygon(fish.color, [[size*.78,0],[size*1.48,-size*.42-pulse*4],[size*1.42,size*.35]]);
    polygon("#e6f0cf8c", [[-9,-4],[5,-size*.66],[16,-2]]);
    stroke("#183938", 1.7, [[-16,3],[8,3],[size*.78,0]]);
  }
  ellipse("#142e34", -size*.68, -3, 2.8, 2.8);
  ctx.restore();
}

function draw(time) {
  background(time);
  const fish = species[state.depth];
  const rodBase = [382, 131];
  const rodTip = [527, state.phase === "fight" ? 104 + state.tension * 40 : 105];
  const rocking = Math.sin(time * 2) * 2;
  ctx.save();
  ctx.translate(0, rocking);
  polygon("#d89756", [[284,135],[452,130],[432,149],[311,152]]);
  polygon("#59362c", [[290,141],[446,138],[432,151],[311,153]]);
  stroke("#ffcf8a", 2, [[282,134],[451,130]]);
  polygon("#ccbb8b", [[324,133],[327,109],[347,107],[353,132]]);
  stroke("#c8c4a5", 4, [[365,130],[365,101]]);
  ellipse("#ffcf73", 365, 101, 5, 7);
  ctx.shadowColor = "#ffbc6a";
  ctx.shadowBlur = 24;
  ellipse("#fff3bd", 365, 101, 3, 4);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#e1c291";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(...rodBase);
  ctx.quadraticCurveTo(448, 64, ...rodTip);
  ctx.stroke();
  ctx.restore();

  const shown = ["waiting", "bite", "fight"].includes(state.phase);
  if (shown) {
    const fighting = state.phase === "fight";
    const floatX = 587;
    const x = fighting ? 558 + state.distance * 11 : floatX;
    const y = fighting ? 178 + state.distance / (13 + state.depth * 3) * (fish.height - 148) + Math.sin(time * 6) * 7
      : 149 + (fish.height - 149) * Math.min(1, state.age * 2.6) + Math.sin(time * 5) * 3;
    const hook = fighting ? [x - fish.size, y] : [x, state.phase === "bite" ? fish.height : y];
    stroke("#e3efb8", 1.6, [[rodTip[0],rodTip[1]+rocking],[floatX,149],hook]);
    ellipse(state.phase === "bite" ? "#ff7d61" : "#ecc69c", floatX, state.phase === "bite" ? 158 : 149, 5, 7);
    if (fighting) drawFish(fish, x, y, 1, Math.sin(time * 12));
    else {
      ellipse("#fff2a8", hook[0], hook[1], 2.8, 2.8);
      drawFish(fish, 660 - Math.min(state.age, 2.7) * 18, fish.height + 3, .92, Math.sin(time * 7));
    }
  }

  ctx.font = "600 13px Courier New";
  for (const [i, row] of species.entries()) {
    const left = 20 + 14 * i;
    const y = row.height + (i === 0 ? 8 : 0);
    stroke(i === state.depth ? "#f3ce8da3" : "#b6d7bd55", 1, [[left,y],[left+100,y]]);
    ctx.fillStyle = i === state.depth ? "#ffdfa2" : "#bed5c8";
    ctx.fillText(`${row.metres} M · ${row.depth.toUpperCase()}`, left, y - 8);
  }
  if (state.result) showLanding();
}

function showLanding() {
  const fish = state.result;
  ctx.fillStyle = "#102825ed";
  ctx.fillRect(590, 52, 333, 113);
  stroke("#ddad6b", 1.5, [[590,165],[923,165]]);
  drawFish(fish, 645, 104, 1.12, 0);
  ctx.fillStyle = "#f3cd8b";
  ctx.font = "600 12px Courier New";
  ctx.fillText("RECORDED SPECIMEN", 704, 82);
  ctx.fillStyle = "#f7f1dd";
  ctx.font = "24px Georgia";
  ctx.fillText(fish.name, 704, 112);
  ctx.font = "13px Courier New";
  ctx.fillText(`${fish.weight} KG · ${fish.worth} CREDITS`, 704, 135);
}

action.addEventListener("click", event => {
  if (!reelPointer || event.detail === 0) start();
  reelPointer = false;
});
action.addEventListener("pointerdown", event => {
  reelPointer = state.phase === "fight";
  if (!reelPointer) return;
  action.setPointerCapture(event.pointerId);
  held = true;
});
window.addEventListener("pointerup", () => held = false);
window.addEventListener("pointercancel", () => held = false);
window.addEventListener("blur", () => held = false);
window.addEventListener("keydown", event => {
  if (!["Space", "ArrowUp", "ArrowDown"].includes(event.code)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "Space") {
    if (state.phase === "fight") held = true;
    else start();
  } else choose(state.depth + (event.code === "ArrowDown" ? 1 : -1));
});
window.addEventListener("keyup", event => {
  if (event.code === "Space") held = false;
});
depthButtons.forEach(button => button.addEventListener("click", () => choose(Number(button.dataset.depth))));

reset();
let lastFrame = performance.now();
function animate(now) {
  tick(Math.min((now - lastFrame) / 1000, .07));
  draw(now / 1000);
  lastFrame = now;
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
