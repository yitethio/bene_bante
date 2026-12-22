export const MINI_APP_CSS = `
/* Two colours carry the whole app: blue is money owed to you, pink is money you owe. */
:root {
  color-scheme: light;
  --ground: #EAEFFF;
  --ground-end: #FFF1F6;
  --ink: #15132F;
  --soft: #4D4C6E;
  --owed: #1F3BC4;
  --owe: #AD0F50;
  --owed-tint: rgba(43, 80, 240, 0.13);
  --owe-tint: rgba(232, 33, 111, 0.12);
  --clear-tint: rgba(21, 19, 47, 0.07);
  --orb-owed: radial-gradient(circle at 32% 26%, #9DB6FF 0%, #4A6DFF 34%, #2747E6 72%, #1B34BF 100%);
  --orb-owe: radial-gradient(circle at 32% 26%, #FFB3CE 0%, #FF5C98 36%, #EE2872 74%, #C9145A 100%);
  --fill-owed: linear-gradient(180deg, #4568FA, #2645DC);
  --fill-owe: linear-gradient(180deg, #E2246F, #C41259);
  --glass: rgba(255, 255, 255, 0.58);
  --glass-panel: rgba(255, 255, 255, 0.72);
  --glass-dock: rgba(255, 255, 255, 0.8);
  --glass-sheet: rgba(247, 248, 255, 0.84);
  --glass-solid: #F6F7FF;
  --inset: rgba(255, 255, 255, 0.62);
  --well: rgba(255, 255, 255, 0.72);
  --well-line: rgba(38, 42, 110, 0.13);
  --lift: rgba(255, 255, 255, 0.92);
  --line: rgba(38, 42, 110, 0.11);
  --rim: rgba(255, 255, 255, 0.95);
  --rim-low: rgba(255, 255, 255, 0.3);
  --cast: rgba(38, 42, 110, 0.14);
  --scrim: rgba(24, 22, 62, 0.34);
  --danger: #B3131F;
  --toast: #15132F;
  --on-toast: #FFFFFF;
}

[data-theme="dark"] {
  color-scheme: dark;
  --ground: #0C0D1E;
  --ground-end: #170C1A;
  --ink: #F3F3FF;
  --soft: #B5B6D3;
  --owed: #A9BCFF;
  --owe: #FFA3C3;
  --owed-tint: rgba(110, 140, 255, 0.2);
  --owe-tint: rgba(255, 95, 152, 0.18);
  --clear-tint: rgba(255, 255, 255, 0.09);
  --orb-owed: radial-gradient(circle at 32% 26%, #7F9BFF 0%, #3757EC 36%, #1D36B8 74%, #13247F 100%);
  --orb-owe: radial-gradient(circle at 32% 26%, #FF8DB5 0%, #E32F74 38%, #A5124B 76%, #6E0A32 100%);
  --glass: rgba(24, 25, 52, 0.56);
  --glass-panel: rgba(24, 25, 52, 0.68);
  --glass-dock: rgba(34, 35, 66, 0.82);
  --glass-sheet: rgba(25, 26, 52, 0.86);
  --glass-solid: #1A1B36;
  --inset: rgba(255, 255, 255, 0.08);
  --well: rgba(255, 255, 255, 0.07);
  --well-line: rgba(255, 255, 255, 0.13);
  --lift: rgba(255, 255, 255, 0.17);
  --line: rgba(255, 255, 255, 0.1);
  --rim: rgba(255, 255, 255, 0.34);
  --rim-low: rgba(255, 255, 255, 0.07);
  --cast: rgba(0, 0, 0, 0.4);
  --scrim: rgba(4, 4, 14, 0.58);
  --danger: #FF9C9C;
  --toast: #F3F3FF;
  --on-toast: #15132F;
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html { -webkit-text-size-adjust: 100%; background: var(--ground); }

body {
  margin: 0;
  color: var(--ink);
  font-family: "Google Sans Flex", "Noto Sans Ethiopic", Kefa, Nyala, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 15px;
  line-height: 1.4;
}

button, input { font: inherit; color: inherit; }
button { border: 0; background: none; padding: 0; cursor: pointer; touch-action: manipulation; }
button:disabled { cursor: default; opacity: 0.55; }
h1, h2, h3, p { margin: 0; }
:focus-visible { outline: 2px solid var(--owed); outline-offset: 2px; }
[hidden] { display: none !important; }

.ico {
  width: 20px; height: 20px; flex: none; display: block;
  fill: none; stroke: currentColor; stroke-width: 2.1; stroke-linecap: round; stroke-linejoin: round;
}

/* Backdrop: one orb per side of the ledger. It stays put while glass scrolls over it. */
.sky {
  position: fixed; inset: 0; z-index: -1; overflow: hidden;
  background: linear-gradient(180deg, var(--ground) 30%, var(--ground-end));
}
.sky-in { position: relative; max-width: 520px; height: 100%; margin: 0 auto; }
.orb { position: absolute; width: 270px; height: 270px; border-radius: 50%; transition: transform 0.9s cubic-bezier(0.3, 1.25, 0.4, 1), translate 1.5s cubic-bezier(0.25, 1.15, 0.35, 1); }
.orb.owed { background: var(--orb-owed); right: -58px; top: 6px; transform: scale(var(--owed-size, 0.8)); }
.orb.owe { background: var(--orb-owe); left: -84px; top: 196px; transform: scale(var(--owe-size, 0.8)); }
.orb.low { width: 210px; height: 210px; background: var(--orb-owed); right: -70px; bottom: -40px; opacity: 0.55; }

/* Each screen has its own resting place, so the orbs drift between them and then stop.
   Nothing loops: a moving backdrop makes every glass surface redraw its blur. */
.sky[data-at="activity"] .owed { translate: 16px 74px; }
.sky[data-at="activity"] .owe { translate: 26px 150px; }
.sky[data-at="activity"] .low { translate: -60px 40px; }
.sky[data-at="friend"] .owed { translate: -34px 22px; }
.sky[data-at="friend"] .owe { translate: -10px 84px; }
.sky[data-at="friend"] .low { translate: 24px -50px; }
.orb { animation: drift-in 1.8s cubic-bezier(0.2, 1.1, 0.3, 1) backwards; }
.orb.owed { --from: 90px -120px; }
.orb.owe { --from: -130px 110px; }
.orb.low { --from: 60px 130px; }
@keyframes drift-in { from { translate: var(--from); } }

/* Glass: blur what is behind, then catch light along the top edge. */
.glass {
  background: var(--glass);
  -webkit-backdrop-filter: blur(22px) saturate(1.6);
  backdrop-filter: blur(22px) saturate(1.6);
  box-shadow: inset 0 1px 0 var(--rim), inset 1px 0 0 var(--rim-low), inset -1px 0 0 var(--rim-low), inset 0 -1px 0 var(--rim-low), 0 14px 34px var(--cast);
}
.page { max-width: 520px; margin: 0 auto; min-height: 100vh; padding: calc(10px + env(safe-area-inset-top, 0px)) 14px calc(118px + env(safe-area-inset-bottom, 0px)); }

.bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 46px; padding-left: 8px; }
.brand { font-weight: 700; font-size: 18px; letter-spacing: -0.02em; white-space: nowrap; }
.bar-actions { display: flex; gap: 8px; }
.pill {
  min-width: 44px; height: 44px; padding: 0 14px; border-radius: 22px; flex: none;
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; font-weight: 600; font-size: 14px;
}
.pill.round { padding: 0; }
.pill:active, .side:active, .act:active { transform: scale(0.96); }
.pill, .side, .act, .btn, .add { transition: transform 0.18s ease-out; }

/* Balance card */
.hero { border-radius: 32px; padding: 20px 12px 12px; margin-top: 12px; }
.hero-label { padding: 0 10px; font-weight: 500; overflow-wrap: anywhere; }
.hero-amount {
  padding: 0 10px; font-size: clamp(44px, 15vw, 64px); font-weight: 700; line-height: 1.1;
  letter-spacing: -0.045em; overflow-wrap: anywhere;
}
.hero-amount small { font-size: 0.32em; font-weight: 600; letter-spacing: 0; margin-left: 0.35em; color: var(--soft); }

.sides { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
.side { text-align: left; border-radius: 22px; padding: 11px 14px 12px; min-width: 0; background: var(--inset); box-shadow: inset 0 1px 0 var(--rim-low); }
.side-top { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-size: 13px; color: var(--soft); white-space: nowrap; }
.side b { display: block; font-size: 21px; font-weight: 700; letter-spacing: -0.025em; }
.side.owed b { color: var(--owed); }
.side.owe b { color: var(--owe); }
.side[aria-pressed="true"] { color: #FFFFFF; }
.side.owed[aria-pressed="true"] { background: var(--fill-owed); }
.side.owe[aria-pressed="true"] { background: var(--fill-owe); }
.side[aria-pressed="true"] b, .side[aria-pressed="true"] .side-top { color: #FFFFFF; }

.title { font-size: 36px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.15; padding: 14px 8px 2px; }

/* Friend page */
.who { display: flex; align-items: center; gap: 10px; min-width: 0; margin-left: -8px; }
.who-name { min-width: 0; height: 44px; line-height: 44px; padding: 0 18px; border-radius: 22px; font-weight: 700; font-size: 18px; letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tg-back .back { display: none; }
.acts { display: flex; gap: 8px; margin-top: 18px; }
.act {
  flex: 1 1 0; min-width: 0; min-height: 50px; border-radius: 25px; padding: 0 8px;
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  font-weight: 600; white-space: nowrap; background: var(--inset); box-shadow: inset 0 1px 0 var(--rim-low);
}
.act.main { flex-grow: 1.25; }

/* Glossy fills, for the one main action on a screen */
.act.main, .btn { background: var(--fill-owed); color: #FFFFFF; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 6px 16px var(--cast); }
.btn.owe { background: var(--fill-owe); }

/* Lists */
.panel { border-radius: 32px; padding: 6px 18px 8px; margin-top: 14px; }
.panel.glass { background: var(--glass-panel); }
.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding-top: 6px; }
.head h2 { font-size: 19px; font-weight: 700; letter-spacing: -0.025em; }
.link { color: var(--owed); font-weight: 600; font-size: 14px; padding: 10px 0; }
.day { font-size: 13px; font-weight: 600; color: var(--soft); padding: 14px 0 0; }

.row { width: 100%; display: flex; align-items: center; gap: 13px; text-align: left; padding: 11px 0; min-height: 68px; position: relative; }
.row + .row::before, .entry + .entry::before { content: ""; position: absolute; top: 0; right: 0; left: 59px; height: 1px; background: var(--line); }
.row:active { opacity: 0.6; }
.row-main { flex: 1; min-width: 0; }
.row-name { font-weight: 600; font-size: 16px; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-sub { color: var(--soft); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-end { flex: none; text-align: right; }
.row-amt { font-weight: 700; font-size: 18px; letter-spacing: -0.02em; }
.is-owed .row-amt { color: var(--owed); }
.is-owe .row-amt { color: var(--owe); }
.is-clear .row-amt { color: var(--soft); }

.face {
  width: 46px; height: 46px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center;
  background: var(--clear-tint); color: var(--soft); font-weight: 700; font-size: 15px;
}
.is-owed .face { background: var(--owed-tint); color: var(--owed); }
.is-owe .face { background: var(--owe-tint); color: var(--owe); }

.entry { position: relative; }
.entry-more { padding: 0 0 14px 59px; display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--soft); font-size: 13px; }
.remove { flex: none; min-height: 42px; padding: 0 16px; border-radius: 21px; background: var(--clear-tint); color: var(--danger); font-weight: 600; font-size: 14px; }
.remove.armed { background: #B3131F; color: #FFFFFF; }

.note { padding: 30px 8px 28px; text-align: center; color: var(--soft); }
.note h3 { color: var(--ink); font-size: 20px; letter-spacing: -0.025em; margin-bottom: 4px; }
.note .btn { margin: 18px auto 0; width: auto; padding: 0 24px; }
.note.bad h3 { color: var(--danger); }

.bone { border-radius: 8px; background: var(--clear-tint); animation: breathe 1.3s ease-in-out infinite alternate; }
.bone.face { border-radius: 50%; }
@keyframes breathe { to { opacity: 0.4; } }

/* Floating bottom bar: the lit pill slides to the current tab, the pink orb adds */
.dock {
  position: fixed; z-index: 10; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%);
  width: min(348px, calc(100% - 28px)); height: 66px; border-radius: 33px; padding: 5px;
  display: grid; grid-template-columns: 1fr 76px 1fr;
}
.dock.glass { background: var(--glass-dock); -webkit-backdrop-filter: blur(22px); backdrop-filter: blur(22px); }
.dock::before {
  content: ""; position: absolute; top: 5px; bottom: 5px; left: 5px; width: calc((100% - 86px) / 2); border-radius: 28px;
  background: var(--lift); box-shadow: inset 0 1px 0 var(--rim), 0 2px 8px var(--cast);
  transition: transform 0.42s cubic-bezier(0.3, 1.3, 0.45, 1);
}
.dock[data-at="activity"]::before { transform: translateX(calc(100% + 76px)); }
.tab { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border-radius: 28px; color: var(--soft); font-size: 12px; font-weight: 600; }
.tab .ico { width: 22px; height: 22px; }
.tab[aria-current="page"] { color: var(--ink); }
.add {
  position: relative; width: 64px; height: 64px; margin: -13px auto 0; border-radius: 50%; color: #FFFFFF;
  display: flex; align-items: center; justify-content: center; background: var(--fill-owe);
  box-shadow: inset 0 2px 1px rgba(255, 255, 255, 0.5), inset 0 -8px 14px rgba(120, 0, 50, 0.28), 0 10px 22px rgba(196, 18, 89, 0.38);
}
.add .ico { width: 28px; height: 28px; stroke-width: 2.4; }
.add:active, .btn:active { transform: scale(0.96); }

/* Sheets float clear of the screen edge */
.scrim {
  position: fixed; inset: 0; z-index: 30; background: var(--scrim); padding: 8px 8px calc(8px + env(safe-area-inset-bottom, 0px));
  display: flex; align-items: flex-end; justify-content: center; animation: dim 0.2s ease-out;
}
.sheet {
  width: 100%; max-width: 504px; max-height: 100%; display: flex; flex-direction: column;
  border-radius: 34px; overflow: hidden; outline: none; animation: rise 0.34s cubic-bezier(0.2, 1.1, 0.3, 1);
}
.sheet.glass { background: var(--glass-sheet); -webkit-backdrop-filter: blur(30px) saturate(1.8); backdrop-filter: blur(30px) saturate(1.8); }
/* Fade the colour, not the opacity: opacity would switch the sheet's blur off mid-animation. */
@keyframes dim { from { background: transparent; } }
@keyframes rise { from { transform: translateY(70px); } }
.sheet-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 14px 8px 22px; }
.sheet-top h3 { font-size: 23px; font-weight: 700; letter-spacing: -0.035em; overflow-wrap: anywhere; }
.x { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--soft); background: var(--clear-tint); flex: none; }
.sheet-body { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 4px 22px 16px; }
.sheet-foot { padding: 12px 14px 14px; border-top: 1px solid var(--line); }
.lead { color: var(--soft); }

.btn {
  width: 100%; min-height: 54px; border-radius: 27px; padding: 8px 20px;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  font-weight: 700; font-size: 16px; line-height: 1.25; overflow-wrap: anywhere;
}
.btn.quiet { background: var(--owed-tint); color: var(--owed); box-shadow: none; }

.lab { display: block; font-weight: 600; font-size: 14px; margin: 20px 0 8px; }
.lab i { font-style: normal; font-weight: 400; color: var(--soft); }
.field {
  width: 100%; min-height: 52px; border-radius: 18px; border: 1px solid var(--well-line); background: var(--well);
  padding: 0 16px; font-size: 16px; outline: none;
}
.field:focus, .mini:focus-within { border-color: var(--owed); box-shadow: 0 0 0 3px var(--owed-tint); }
.field::placeholder, .money input::placeholder { color: var(--soft); opacity: 0.8; }
.panel > .field { margin-bottom: 6px; }
input[type="number"] { -moz-appearance: textfield; appearance: textfield; }
input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }

.money { display: flex; align-items: baseline; gap: 10px; border-radius: 24px; border: 1px solid var(--well-line); background: var(--well); padding: 6px 18px 8px; }
.money:focus-within { border-color: var(--owed); box-shadow: 0 0 0 3px var(--owed-tint); }
.money input {
  flex: 1; min-width: 0; width: 100%; border: 0; background: none; outline: none; padding: 0; border-radius: 0;
  font-size: 48px; font-weight: 700; letter-spacing: -0.045em; line-height: 1.2;
}
.money span { color: var(--soft); font-weight: 600; }

.seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: var(--clear-tint); border-radius: 24px; padding: 4px; }
.seg button { min-height: 42px; padding: 0 14px; border-radius: 21px; font-weight: 600; font-size: 14px; color: var(--soft); }
.seg button[aria-pressed="true"] { background: var(--lift); color: var(--ink); box-shadow: inset 0 1px 0 var(--rim), 0 2px 8px var(--cast); }
.seg.small button { min-height: 36px; font-size: 13px; }

.dirs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.dir { display: flex; flex-direction: column; text-align: left; border-radius: 22px; padding: 12px 16px 13px; border: 1px solid var(--well-line); background: var(--well); min-width: 0; }
.dir strong { font-size: 17px; letter-spacing: -0.015em; }
.dir > span { color: var(--soft); font-size: 13px; }
.dir[aria-pressed="true"] { color: #FFFFFF; border-color: transparent; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 6px 16px var(--cast); }
.dir[aria-pressed="true"] > span { color: #FFFFFF; }
.dir.owed[aria-pressed="true"] { background: var(--fill-owed); }
.dir.owe[aria-pressed="true"] { background: var(--fill-owe); }

.faces { display: flex; gap: 4px; overflow-x: auto; margin: 0 -22px; padding: 4px 14px; scrollbar-width: none; }
.faces::-webkit-scrollbar { display: none; }
.pick { flex: none; width: 72px; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 13px; color: var(--soft); border-radius: 16px; }
.pick > span:last-child { width: 100%; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pick .face { width: 54px; height: 54px; }
.pick[aria-pressed="true"] { color: var(--ink); font-weight: 600; }
.pick[aria-pressed="true"] .face:not(.new) { background: var(--fill-owed); color: #FFFFFF; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 5px 12px var(--cast); }
.pick .new { background: none; border: 2px dashed var(--soft); }
.new-name { display: flex; gap: 8px; margin-top: 10px; }
.new-name .btn { width: auto; min-height: 52px; }

.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.chip { min-height: 42px; max-width: 100%; padding: 0 16px; border-radius: 21px; background: var(--well); border: 1px solid var(--well-line); font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chip[aria-pressed="true"] { background: var(--ink); color: var(--glass-solid); border-color: transparent; }

.share-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 20px 0 6px; }
.share-head .lab { margin: 0; }
.share { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 50px; }
.share + .share { border-top: 1px solid var(--line); }
.share > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mini { display: flex; align-items: center; width: 116px; flex: none; border: 1px solid var(--well-line); background: var(--well); border-radius: 14px; padding: 0 12px; }
.mini input { width: 100%; height: 40px; border: 0; background: none; outline: none; padding: 0; text-align: right; font-size: 16px; font-weight: 700; }
.left { margin-top: 10px; border-radius: 16px; padding: 12px 16px; background: var(--owe-tint); color: var(--owe); font-weight: 600; font-size: 14px; }
.left.even { background: var(--owed-tint); color: var(--owed); }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-top: 6px; font-size: 14px; }
.check input { width: 20px; height: 20px; accent-color: #2B50F0; margin: 0; }

.say { font-size: 14px; margin: 0 8px 10px; color: var(--soft); overflow-wrap: anywhere; }
.say:empty { display: none; }
.say.error { color: var(--danger); font-weight: 600; }

.linkbox { display: flex; align-items: center; gap: 8px; background: var(--well); border: 1px solid var(--well-line); border-radius: 27px; padding: 5px 5px 5px 18px; margin: 16px 0 10px; }
.linkbox span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; }
.linkbox .btn { width: auto; min-height: 42px; font-size: 14px; }
.home-tip { margin-top: 24px; }
.home-tip p { color: var(--soft); font-size: 14px; margin: 2px 0 12px; }

.toast {
  position: fixed; z-index: 50; left: 50%; bottom: calc(104px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%);
  width: max-content; max-width: calc(100vw - 40px); padding: 13px 20px; border-radius: 24px;
  background: var(--toast); color: var(--on-toast); font-weight: 600; font-size: 14px; animation: pop 0.3s cubic-bezier(0.2, 1.2, 0.3, 1);
}
@keyframes pop { from { opacity: 0; transform: translate(-50%, 14px) scale(0.94); } }

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass, .sheet.glass, .dock.glass, .panel.glass { background: var(--glass-solid); }
}

@media (max-width: 350px) {
  .brand { font-size: 16px; }
  .side { padding-left: 11px; padding-right: 11px; }
  .side-top { font-size: 12px; }
  .act { font-size: 14px; }
  .act .ico { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
`;
