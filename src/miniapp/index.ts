import { MINI_APP_SCRIPT } from './client';
import { MINI_APP_CSS } from './styles';

const ICONS: Record<string, string> = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  invite: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 8-2.5 8h17S18 15 18 9M13.7 20.5a2 2 0 0 1-3.4 0"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  // Out: money you put in for them. In: money they put in for you.
  out: '<path d="M7 17L17 7M9 7h8v8"/>',
  in: '<path d="M17 7L7 17M15 17H7V9"/>',
};

function icon(name: string): string {
  return `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

function sheet(id: string, title: string, body: string, foot: string): string {
  return `
  <div id="${id}" class="scrim" hidden>
    <section class="sheet glass" role="dialog" aria-modal="true" aria-labelledby="${id}Title" tabindex="-1">
      <div class="sheet-top">
        <h3 id="${id}Title">${title}</h3>
        <button class="x" type="button" data-close aria-label="Close">${icon('close')}</button>
      </div>
      <div class="sheet-body">${body}</div>
      <div class="sheet-foot">${foot}</div>
    </section>
  </div>`;
}

function moneyField(id: string, label: string): string {
  return `<div class="money"><input id="${id}" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0" aria-label="${label}" /><span>ETB</span></div>`;
}

const ADD_KIND = `
  <div class="seg" role="group" aria-label="What to add">
    <button type="button" data-kind="entry">One friend</button>
    <button type="button" data-kind="split">Split a bill</button>
  </div>`;

export function renderMiniAppHtml(): string {
  const sprite = Object.entries(ICONS)
    .map(([name, paths]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${paths}</symbol>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Be Ene / Be Ante</title>
  <link rel="icon" href="data:," />
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <script>
    // Pick the theme before first paint so dark mode never flashes white.
    (function () {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (_) {}
      var tg = window.Telegram && window.Telegram.WebApp;
      var theme = saved || (tg && tg.colorScheme) || 'light';
      document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    })();
  </script>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <!-- Loaded without blocking: on a slow connection the ledger shows in the system font first. -->
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght,ROND@400..700,100&display=swap" media="print" onload="this.media='all'" />
  <style>${MINI_APP_CSS}</style>
</head>
<body>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">${sprite}</svg>

  <div id="sky" class="sky" data-at="friends" aria-hidden="true"><div class="sky-in"><i class="orb owed"></i><i class="orb owe"></i><i class="orb low"></i></div></div>

  <main id="homeView" class="page">
    <header>
      <div class="bar">
        <span class="brand">Be Ene / Be Ante</span>
        <div class="bar-actions">
          <button id="inviteBtn" class="pill glass" type="button">${icon('invite')}Invite</button>
          <button id="themeBtn" class="pill round glass" type="button" aria-label="Switch light or dark">${icon('theme')}</button>
        </div>
      </div>
      <div id="summary" class="hero glass">
        <p id="netLabel" class="hero-label">Your balance</p>
        <div id="netAmount" class="hero-amount">&nbsp;</div>
        <div class="sides" role="group" aria-label="Filter friends">
          <button id="owedBtn" class="side owed" type="button" aria-pressed="false">
            <span class="side-top"><span>Owed to you</span><span lang="am">በአንተ</span></span><b id="owedTotal">0</b>
          </button>
          <button id="oweBtn" class="side owe" type="button" aria-pressed="false">
            <span class="side-top"><span>You owe</span><span lang="am">በእኔ</span></span><b id="oweTotal">0</b>
          </button>
        </div>
      </div>
      <h1 id="activityTitle" class="title" hidden>Activity</h1>
    </header>

    <div id="friendsTab" class="panel glass">
      <div class="head">
        <h2 id="friendsHead">Friends</h2>
        <button id="clearFilterBtn" class="link" type="button" hidden>Show all</button>
      </div>
      <input id="friendSearch" class="field" type="search" placeholder="Search friends" aria-label="Search friends" hidden />
      <div id="friendsList"></div>
    </div>
    <div id="activityTab" class="panel glass" hidden>
      <div id="activityList"></div>
    </div>

    <nav id="dock" class="dock glass" aria-label="Main" data-at="friends">
      <button class="tab" type="button" data-tab="friends" aria-current="page">${icon('home')}Home</button>
      <button id="addBtn" class="add" type="button" aria-label="Add an entry or split a bill">${icon('plus')}</button>
      <button class="tab" type="button" data-tab="activity">${icon('list')}Activity</button>
    </nav>
  </main>

  <main id="friendView" class="page" hidden>
    <header>
      <div class="bar">
        <div class="who">
          <button id="backBtn" class="pill round glass back" type="button" aria-label="Back">${icon('back')}</button>
          <h1 id="friendName" class="who-name glass"></h1>
        </div>
      </div>
      <div class="hero glass">
        <p id="friendLabel" class="hero-label"></p>
        <div id="friendAmount" class="hero-amount"></div>
        <div class="acts">
          <button id="settleBtn" class="act main" type="button">${icon('check')}Settle up</button>
          <button id="friendAddBtn" class="act" type="button">${icon('plus')}Add</button>
          <button id="remindBtn" class="act" type="button">${icon('bell')}Remind</button>
        </div>
      </div>
    </header>
    <div class="panel glass"><div id="historyList"></div></div>
  </main>

  ${sheet(
    'entrySheet',
    'Add',
    `${ADD_KIND}
      <span class="lab">Who with?</span>
      <div id="entryFriends"></div>
      <span class="lab">How much?</span>
      ${moneyField('entryAmount', 'Amount in ETB')}
      <div id="entryAmounts" class="chips">
        ${[50, 100, 200, 500].map((n) => `<button class="chip" type="button" data-amount="${n}">${n}</button>`).join('')}
      </div>
      <span class="lab">Who paid?</span>
      <div class="dirs">
        <button id="iPaidBtn" class="dir owed" type="button"><strong>I paid</strong><span>They owe me · <span lang="am">በአንተ</span></span></button>
        <button id="theyPaidBtn" class="dir owe" type="button"><strong>They paid</strong><span>I owe them · <span lang="am">በእኔ</span></span></button>
      </div>
      <label class="lab" for="entryNote">What for? <i>Optional</i></label>
      <input id="entryNote" class="field" type="text" placeholder="Coffee, lunch, taxi" />
      <div id="entryTags" class="chips">
        <button class="chip" type="button" data-tag="Cafe" data-note="Coffee">Coffee</button>
        <button class="chip" type="button" data-tag="Snack" data-note="Lunch">Lunch</button>
        <button class="chip" type="button" data-tag="Ride" data-note="Ride">Ride</button>
        <button class="chip" type="button" data-tag="Loan" data-note="Loan">Loan</button>
      </div>`,
    `<div id="entrySay" class="say" role="status"></div>
      <button id="entrySave" class="btn" type="button">Save</button>`
  )}

  ${sheet(
    'splitSheet',
    'Add',
    `${ADD_KIND}
      <span class="lab">Total bill</span>
      ${moneyField('splitTotal', 'Total bill in ETB')}
      <span class="lab">Who's in?</span>
      <div id="splitFriends"></div>
      <span class="lab">Who paid?</span>
      <div id="splitPayer" class="chips" style="margin-top:0"></div>
      <div class="share-head">
        <span class="lab">Shares</span>
        <div class="seg small" role="group" aria-label="How to split">
          <button id="equalBtn" type="button">Equal</button>
          <button id="customBtn" type="button">Custom</button>
        </div>
      </div>
      <div id="splitShares"></div>
      <div id="splitLeft" class="left"></div>
      <label id="splitRestRow" class="check"><input id="splitRest" type="checkbox" /><span>Save anyway and leave the rest out</span></label>
      <label class="lab" for="splitNote">What for? <i>Optional</i></label>
      <input id="splitNote" class="field" type="text" placeholder="Dinner, trip, groceries" />`,
    `<div id="splitSay" class="say" role="status"></div>
      <button id="splitSave" class="btn" type="button">Save split</button>`
  )}

  ${sheet(
    'settleSheet',
    'Settle up',
    `<p id="settleLead" class="lead"></p>
      <span class="lab">Amount paid</span>
      ${moneyField('settleAmount', 'Amount paid in ETB')}
      <div id="settleAmounts" class="chips"></div>
      <span class="lab">Paid with</span>
      <div id="settleMethods" class="chips" style="margin-top:0">
        <button class="chip" type="button" data-note="Settled via Telebirr">Telebirr</button>
        <button class="chip" type="button" data-note="Settled via CBE">CBE</button>
        <button class="chip" type="button" data-note="Settled in cash">Cash</button>
      </div>
      <label class="lab" for="settleNote">Note</label>
      <input id="settleNote" class="field" type="text" />`,
    `<div id="settleSay" class="say" role="status"></div>
      <button id="settleSave" class="btn" type="button">Record payment</button>`
  )}

  ${sheet(
    'remindSheet',
    'Remind',
    `<p id="remindLead" class="lead"></p>
      <span class="lab">Get paid with</span>
      <div class="seg" role="group" aria-label="Payment method">
        <button id="telebirrBtn" type="button">Telebirr</button>
        <button id="cbeBtn" type="button">CBE</button>
      </div>
      <label id="accountLabel" class="lab" for="accountInput">Telebirr phone number</label>
      <input id="accountInput" class="field" type="tel" inputmode="tel" />
      <label class="lab" for="accountName">Name on the account <i>Optional</i></label>
      <input id="accountName" class="field" type="text" maxlength="60" />
      <p class="lead" style="margin-top:12px;font-size:13px">Saved for your next reminder.</p>`,
    `<div id="remindSay" class="say" role="status"></div>
      <button id="remindSend" class="btn" type="button">${icon('send')}Send reminder</button>`
  )}

  ${sheet(
    'inviteSheet',
    'Invite a friend',
    `<p class="lead">When a friend opens your link, you both see the same balance.</p>
      <div class="linkbox"><span id="inviteLink"></span><button id="copyBtn" class="btn quiet" type="button">Copy</button></div>
      <div id="homeTip" class="home-tip" hidden>
        <strong>Open it like any other app</strong>
        <p>Put Be Ene / Be Ante on your phone's home screen.</p>
        <button id="pinBtn" class="btn quiet" type="button">Add to home screen</button>
      </div>`,
    `<button id="shareBtn" class="btn" type="button">${icon('send')}Send on Telegram</button>`
  )}

  <div id="toastHost" role="status" aria-live="polite"></div>
  <script>${MINI_APP_SCRIPT}</script>
</body>
</html>`;
}
