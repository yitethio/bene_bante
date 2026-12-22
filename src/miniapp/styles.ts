// Woven tibeb motif used as a CSS mask, so each half of the band takes its colour from the theme.
const WEAVE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 10' shape-rendering='crispEdges'%3E%3Cpath d='M0 0h2v1h-2zM4 0h1v1h-1zM9 0h1v1h-1zM12 0h2v1h-2zM0 1h1v1h-1zM3 1h1v1h-1zM6 1h2v1h-2zM10 1h1v1h-1zM13 1h1v1h-1zM2 2h1v1h-1zM5 2h4v1h-4zM11 2h1v1h-1zM1 3h1v1h-1zM4 3h2v1h-2zM8 3h2v1h-2zM12 3h1v1h-1zM0 4h1v1h-1zM3 4h2v1h-2zM6 4h2v1h-2zM9 4h2v1h-2zM13 4h1v1h-1zM0 5h1v1h-1zM3 5h2v1h-2zM6 5h2v1h-2zM9 5h2v1h-2zM13 5h1v1h-1zM1 6h1v1h-1zM4 6h2v1h-2zM8 6h2v1h-2zM12 6h1v1h-1zM2 7h1v1h-1zM5 7h4v1h-4zM11 7h1v1h-1zM0 8h1v1h-1zM3 8h1v1h-1zM6 8h2v1h-2zM10 8h1v1h-1zM13 8h1v1h-1zM0 9h2v1h-2zM4 9h1v1h-1zM9 9h1v1h-1zM12 9h2v1h-2z'/%3E%3C/svg%3E\")";

export const MINI_APP_CSS = `
:root {
  color-scheme: light;
  --hem: #134A9C;
  --hem-press: #0E3B7F;
  --on-hem-soft: #C6D8F5;
  --hem-line: rgba(255, 255, 255, 0.2);
  --bg: #FFFFFF;
  --sheet: #FFFFFF;
  --raise: #EFF3F9;
  --line: #DFE6F0;
  --text: #10203A;
  --soft: #55647D;
  --accent: #134A9C;
  --on-accent: #FFFFFF;
  --tint: #E4EDFB;
  --owed: #0A7345;
  --owed-tint: #DDF4E7;
  --owe: #AD4300;
  --owe-tint: #FFEBDA;
  --danger: #C02626;
  --thread-owed: #7FE0AC;
  --thread-owe: #FFB566;
  --scrim: rgba(9, 21, 43, 0.5);
}

[data-theme="dark"] {
  color-scheme: dark;
  --hem: #12356C;
  --hem-press: #0D2853;
  --on-hem-soft: #B4C9EC;
  --bg: #0F1623;
  --sheet: #182132;
  --raise: #232F44;
  --line: #324059;
  --text: #EDF2FA;
  --soft: #9BABC4;
  --accent: #8DB8FF;
  --on-accent: #0B1B36;
  --tint: #1D3052;
  --owed: #6FDCA1;
  --owed-tint: #143828;
  --owe: #FFB068;
  --owe-tint: #42290F;
  --danger: #FF8D8D;
  --scrim: rgba(0, 0, 0, 0.62);
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: Onest, "Noto Sans Ethiopic", Kefa, Nyala, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 15px;
  line-height: 1.4;
}

button, input { font: inherit; color: inherit; }
button { border: 0; background: none; padding: 0; cursor: pointer; touch-action: manipulation; }
button:disabled { cursor: default; opacity: 0.55; }
h1, h2, h3, p { margin: 0; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.hem :focus-visible { outline-color: #FFFFFF; }
[hidden] { display: none !important; }

.ico {
  width: 20px; height: 20px; flex: none; display: block;
  fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
}

.page { max-width: 520px; margin: 0 auto; min-height: 100vh; padding-bottom: calc(104px + env(safe-area-inset-bottom, 0px)); }

/* Blue header with the woven hem */
.hem { background: var(--hem); color: #FFFFFF; }
.hem-in { padding: calc(12px + env(safe-area-inset-top, 0px)) 20px 20px; }

.bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; }
.brand { font-weight: 700; font-size: 16px; letter-spacing: -0.01em; }
.bar-actions { display: flex; gap: 4px; margin-right: -10px; }
.hem-btn {
  min-width: 44px; height: 44px; padding: 0 10px; border-radius: 12px;
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  font-weight: 600; font-size: 14px;
}
.hem-btn:active { background: var(--hem-press); }

.hem-label { margin-top: 14px; color: var(--on-hem-soft); font-size: 15px; overflow-wrap: anywhere; }
.hem-amount {
  font-size: clamp(40px, 13.5vw, 56px); font-weight: 800; line-height: 1.08;
  letter-spacing: -0.045em; overflow-wrap: anywhere;
}
.hem-amount small { font-size: 0.34em; font-weight: 600; letter-spacing: 0; margin-left: 0.35em; color: var(--on-hem-soft); }

.sides { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 18px; }
.side {
  text-align: left; border-radius: 14px; padding: 10px 14px 11px; min-width: 0;
  box-shadow: inset 0 0 0 1px var(--hem-line);
}
.side:active { background: var(--hem-press); }
.side[aria-pressed="true"] { background: #FFFFFF; color: #10203A; box-shadow: none; }
.side-top { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-size: 13px; color: var(--on-hem-soft); }
.side[aria-pressed="true"] .side-top { color: #55647D; }
.side b { display: block; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.side.owed b { color: var(--thread-owed); }
.side.owe b { color: var(--thread-owe); }
.side.owed[aria-pressed="true"] b { color: #0A7345; }
.side.owe[aria-pressed="true"] b { color: #AD4300; }

.weave { display: flex; gap: 3px; height: 20px; background: var(--hem-press); overflow: hidden; }
.thread { position: relative; flex: 1 1 0; min-width: 0; color: var(--on-hem-soft); transition: flex-grow 0.7s cubic-bezier(0.2, 0.8, 0.2, 1); }
.thread::before { content: ""; position: absolute; inset: 0; background: currentColor; opacity: 0.2; }
.thread::after {
  content: ""; position: absolute; inset: 0; background: currentColor;
  -webkit-mask: ${WEAVE} left center / 28px 20px repeat-x;
  mask: ${WEAVE} left center / 28px 20px repeat-x;
}
.thread.owed { color: var(--thread-owed); }
.thread.owe { color: var(--thread-owe); }
.thread.owe::after { -webkit-mask-position: right center; mask-position: right center; }

.title { font-size: 30px; font-weight: 800; letter-spacing: -0.035em; line-height: 1.15; margin-top: 10px; }

/* Friend page header */
.who { display: flex; align-items: center; gap: 12px; min-width: 0; }
.who-name { font-weight: 700; font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.back { margin-left: -12px; }
.tg-back .back { display: none; }
.acts { display: flex; gap: 8px; margin-top: 18px; }
.act {
  flex: 1 1 0; min-width: 0; min-height: 48px; border-radius: 14px; padding: 0 8px;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  font-weight: 600; white-space: nowrap; box-shadow: inset 0 0 0 1px var(--hem-line);
}
.act:active { background: var(--hem-press); }
.act.main { flex-grow: 1.25; background: #FFFFFF; color: #134A9C; box-shadow: none; }
.act.main:active { background: #E4EDFB; }

/* Lists */
.body { padding: 0 20px; }
.head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 22px 0 6px; }
.head h2 { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
.link { color: var(--accent); font-weight: 600; font-size: 14px; padding: 8px 0; }
.day { font-size: 13px; font-weight: 600; color: var(--soft); padding: 20px 0 4px; }

.row {
  width: 100%; display: flex; align-items: center; gap: 13px; text-align: left;
  padding: 12px 0; min-height: 68px; position: relative;
}
.row + .row::before, .entry + .entry::before {
  content: ""; position: absolute; top: 0; right: 0; left: 57px; height: 1px; background: var(--line);
}
.row:active { opacity: 0.65; }
.row-main { flex: 1; min-width: 0; }
.row-name { font-weight: 600; font-size: 16px; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-sub { color: var(--soft); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-end { flex: none; text-align: right; }
.row-amt { font-weight: 700; font-size: 17px; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.is-owed .row-amt { color: var(--owed); }
.is-owe .row-amt { color: var(--owe); }
.is-clear .row-amt { color: var(--soft); }

.face {
  width: 44px; height: 44px; border-radius: 50%; flex: none;
  display: flex; align-items: center; justify-content: center;
  background: var(--tint); color: var(--accent); font-weight: 700; font-size: 15px;
}
.is-owed .mark { background: var(--owed-tint); color: var(--owed); }
.is-owe .mark { background: var(--owe-tint); color: var(--owe); }
.is-clear .mark { background: var(--raise); color: var(--soft); }

.entry { position: relative; }
.entry-more { padding: 0 0 14px 57px; display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--soft); font-size: 13px; }
.remove { flex: none; min-height: 40px; padding: 0 14px; border-radius: 12px; background: var(--raise); color: var(--danger); font-weight: 600; font-size: 14px; }
.remove.armed { background: var(--danger); color: var(--bg); }

.note { padding: 34px 12px; text-align: center; color: var(--soft); }
.note h3 { color: var(--text); font-size: 18px; letter-spacing: -0.02em; margin-bottom: 4px; }
.note .btn { margin: 18px auto 0; width: auto; padding: 0 22px; }
.note.bad h3 { color: var(--danger); }

.bone { border-radius: 8px; background: var(--raise); animation: breathe 1.3s ease-in-out infinite alternate; }
.bone.face { border-radius: 50%; }
@keyframes breathe { to { opacity: 0.45; } }

/* Bottom bar */
.dock {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 10; margin: 0 auto; max-width: 520px;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px;
  padding: 9px 16px calc(9px + env(safe-area-inset-bottom, 0px));
  background: var(--bg); border-top: 1px solid var(--line);
}
.tab {
  min-height: 48px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  color: var(--soft); font-size: 12px; font-weight: 600;
}
.tab[aria-current="page"] { color: var(--accent); }
.add {
  min-height: 50px; padding: 0 24px 0 19px; border-radius: 25px; display: flex; align-items: center; gap: 7px;
  background: var(--accent); color: var(--on-accent); font-weight: 700; font-size: 16px;
}
.add:active, .btn:active { filter: brightness(0.9); }

/* Sheets */
.scrim {
  position: fixed; inset: 0; z-index: 30; background: var(--scrim);
  display: flex; align-items: flex-end; justify-content: center; animation: fade 0.18s ease-out;
}
.sheet {
  width: 100%; max-width: 520px; max-height: 94vh; max-height: 94dvh;
  display: flex; flex-direction: column; background: var(--sheet);
  border-radius: 22px 22px 0 0; overflow: hidden; outline: none;
  animation: rise 0.26s cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes fade { from { opacity: 0; } }
@keyframes rise { from { transform: translateY(48px); } }
.sheet-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 10px 8px 20px; }
.sheet-top h3 { font-size: 20px; font-weight: 700; letter-spacing: -0.025em; overflow-wrap: anywhere; }
.x { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: var(--soft); flex: none; }
.sheet-body { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 2px 20px 14px; }
.sheet-foot { padding: 10px 20px calc(16px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--line); }
.lead { color: var(--soft); }

.btn {
  width: 100%; min-height: 52px; border-radius: 16px; padding: 8px 18px;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--accent); color: var(--on-accent); font-weight: 700; font-size: 16px; line-height: 1.25;
  overflow-wrap: anywhere;
}
.btn.quiet { background: var(--tint); color: var(--accent); }

.lab { display: block; font-weight: 600; font-size: 14px; margin: 20px 0 8px; }
.lab i { font-style: normal; font-weight: 400; color: var(--soft); }
.field {
  width: 100%; min-height: 50px; border-radius: 14px; border: 1px solid var(--line); background: var(--raise);
  padding: 0 15px; font-size: 16px; outline: none;
}
.field:focus, .mini:focus-within { border-color: var(--accent); background: var(--sheet); }
.field::placeholder, .money input::placeholder { color: var(--soft); opacity: 0.75; }
input[type="number"] { -moz-appearance: textfield; appearance: textfield; }
input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }

.money { display: flex; align-items: baseline; gap: 10px; border-bottom: 2px solid var(--line); padding: 2px 0 4px; }
.money:focus-within { border-color: var(--accent); }
.money input {
  flex: 1; min-width: 0; width: 100%; border: 0; background: none; outline: none; padding: 0; border-radius: 0;
  font-size: 46px; font-weight: 800; letter-spacing: -0.045em; line-height: 1.2;
}
.money span { color: var(--soft); font-weight: 600; }

.seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: var(--raise); border-radius: 14px; padding: 4px; }
.seg button { min-height: 40px; padding: 0 12px; border-radius: 11px; font-weight: 600; font-size: 14px; color: var(--soft); }
.seg button[aria-pressed="true"] { background: var(--bg); color: var(--text); box-shadow: 0 1px 3px rgba(9, 21, 43, 0.16); }
[data-theme="dark"] .seg button[aria-pressed="true"] { background: var(--line); }
.seg.small button { min-height: 34px; font-size: 13px; }

.dirs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dir { display: flex; flex-direction: column; text-align: left; border-radius: 16px; padding: 12px 14px; border: 2px solid var(--line); min-width: 0; }
.dir strong { display: block; font-size: 16px; }
.dir span { display: block; color: var(--soft); font-size: 13px; }
.dir.owed[aria-pressed="true"] { border-color: var(--owed); background: var(--owed-tint); }
.dir.owe[aria-pressed="true"] { border-color: var(--owe); background: var(--owe-tint); }
.dir.owed[aria-pressed="true"] strong { color: var(--owed); }
.dir.owe[aria-pressed="true"] strong { color: var(--owe); }
.dir[aria-pressed="true"] span { color: var(--text); }

.faces { display: flex; gap: 4px; overflow-x: auto; margin: 0 -20px; padding: 3px 16px; scrollbar-width: none; }
.faces::-webkit-scrollbar { display: none; }
.pick { flex: none; width: 72px; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 13px; color: var(--soft); border-radius: 12px; }
.pick > span:last-child { width: 100%; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pick .face { width: 50px; height: 50px; position: relative; }
.pick[aria-pressed="true"] { color: var(--text); font-weight: 600; }
.pick[aria-pressed="true"] .face { background: var(--accent); color: var(--on-accent); }
.pick .new { background: none; border: 2px dashed var(--line); color: var(--soft); }
.new-name { display: flex; gap: 8px; margin-top: 10px; }
.new-name .btn { width: auto; min-height: 50px; border-radius: 14px; }

.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.chip { min-height: 40px; max-width: 100%; padding: 0 15px; border-radius: 20px; background: var(--raise); font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chip[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }

.share-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 20px 0 6px; }
.share-head .lab { margin: 0; }
.share { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; }
.share + .share { border-top: 1px solid var(--line); }
.share > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share b { font-variant-numeric: tabular-nums; }
.mini { display: flex; align-items: center; width: 116px; flex: none; border: 1px solid var(--line); background: var(--raise); border-radius: 11px; padding: 0 12px; }
.mini input { width: 100%; height: 40px; border: 0; background: none; outline: none; padding: 0; text-align: right; font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
.left { margin-top: 10px; border-radius: 12px; padding: 11px 14px; background: var(--owe-tint); color: var(--owe); font-weight: 600; font-size: 14px; }
.left.even { background: var(--owed-tint); color: var(--owed); }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-top: 6px; font-size: 14px; }
.check input { width: 20px; height: 20px; accent-color: var(--accent); margin: 0; }

.say { min-height: 0; font-size: 14px; margin-bottom: 10px; color: var(--soft); overflow-wrap: anywhere; }
.say:empty { display: none; }
.say.error { color: var(--danger); font-weight: 600; }

.linkbox { display: flex; align-items: center; gap: 8px; background: var(--raise); border-radius: 14px; padding: 5px 5px 5px 15px; margin: 16px 0 10px; }
.linkbox span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; }
.linkbox .btn { width: auto; min-height: 42px; border-radius: 11px; font-size: 14px; }
.home-tip { margin-top: 24px; }
.home-tip p { color: var(--soft); font-size: 14px; margin: 2px 0 12px; }

.toast {
  position: fixed; z-index: 50; left: 50%; bottom: calc(92px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%);
  width: max-content; max-width: calc(100vw - 40px); padding: 12px 18px; border-radius: 14px;
  background: var(--text); color: var(--bg); font-weight: 600; font-size: 14px; animation: rise-toast 0.22s ease-out;
}
@keyframes rise-toast { from { opacity: 0; transform: translate(-50%, 10px); } }

@media (max-width: 350px) {
  .side { padding-left: 10px; padding-right: 10px; }
  .side-top { font-size: 12px; white-space: nowrap; }
  .act { font-size: 14px; gap: 5px; padding: 0 6px; }
  .act .ico { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
`;
