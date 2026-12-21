export function renderMiniAppHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>Be Ene / Be Ante</title>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    :root {
      --bg: var(--tg-theme-secondary-bg-color, #F2F6FA);
      --card: var(--tg-theme-bg-color, #FFFFFF);
      --surface-soft: #E9EFF5;
      --text: var(--tg-theme-text-color, #0D1B2A);
      --hint: var(--tg-theme-hint-color, #64748B);
      --border: #DCE4EE;
      --navy: #08264F;
      --navy-text: #FFFFFF;
      --mint-bg: #DDF3EA;
      --mint-text: #12744C;
      --blue-bg: #E5EFFA;
      --blue-text: #1E4E8C;
      --settled-bg: #EEF2F6;
      --settled-text: #64748B;
      --warn-bg: #FEF3C7;
      --warn-text: #92400E;
      --danger: #DC2626;
      --shadow: 0 2px 10px rgba(8, 38, 79, 0.05);
    }

    [data-theme="dark"] {
      --bg: #0E1621;
      --card: #17212B;
      --surface-soft: #1E2C3A;
      --text: #F1F5F9;
      --hint: #94A3B8;
      --border: #263445;
      --navy: #1E4E8C;
      --navy-text: #FFFFFF;
      --mint-bg: rgba(22, 163, 74, 0.18);
      --mint-text: #4ADE80;
      --blue-bg: rgba(59, 130, 246, 0.18);
      --blue-text: #93C5FD;
      --settled-bg: #233040;
      --settled-text: #94A3B8;
      --warn-bg: rgba(217, 119, 6, 0.2);
      --warn-text: #FBBF24;
      --shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
    }

    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.35;
      min-height: 100vh;
    }

    .app-shell {
      max-width: 480px;
      margin: 0 auto;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(92px + env(safe-area-inset-bottom, 0px));
    }

    .hidden { display: none !important; }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .brand-icon {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: var(--navy);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .brand-title {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .brand-sub {
      font-size: 12px;
      color: var(--hint);
      margin-top: 1px;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .invite-pill {
      border: none;
      background: var(--mint-bg);
      color: var(--mint-text);
      border-radius: 999px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .icon-circle {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 15px;
      padding: 0;
    }

    .hero-card {
      background: #08264F;
      color: #FFFFFF;
      border-radius: 20px;
      padding: 18px 20px;
      box-shadow: 0 10px 24px rgba(8, 38, 79, 0.18);
      margin-bottom: 18px;
    }

    .hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }

    .hero-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.78);
    }

    .etb-chip {
      background: rgba(255, 255, 255, 0.14);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
    }

    .hero-amount {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      margin: 4px 0 16px;
    }

    .hero-sub {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.85);
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      padding-top: 10px;
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 4px 2px 10px;
    }

    .section-title {
      font-size: 17px;
      font-weight: 700;
      margin: 0;
    }

    .section-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .count-label {
      font-size: 12px;
      color: var(--hint);
      font-weight: 600;
    }

    .quick-pill {
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--text);
      border-radius: 999px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .card-item {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 13px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: var(--shadow);
      cursor: pointer;
      transition: transform 0.08s ease;
    }

    .card-item:active { transform: scale(0.99); }
    .card-item.static { cursor: default; }
    .card-item.static:active { transform: none; }

    .item-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      flex: 1;
    }

    .avatar {
      width: 42px;
      height: 42px;
      border-radius: 999px;
      background: var(--mint-bg);
      color: var(--mint-text);
      font-size: 14px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .avatar.blue { background: var(--blue-bg); color: var(--blue-text); }
    .avatar.muted { background: var(--settled-bg); color: var(--settled-text); }

    .item-info { min-width: 0; flex: 1; }

    .item-name {
      font-size: 15px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-sub {
      font-size: 12px;
      color: var(--hint);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-right {
      text-align: right;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }

    .amt {
      font-size: 14px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .amt.owed { color: var(--mint-text); }
    .amt.owe { color: var(--blue-text); }
    .amt.settled { color: var(--settled-text); }

    .status-pill {
      font-size: 11px;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
      display: inline-block;
    }

    .status-pill.owed { background: var(--mint-bg); color: var(--mint-text); }
    .status-pill.owe { background: var(--blue-bg); color: var(--blue-text); }
    .status-pill.settled { background: var(--settled-bg); color: var(--settled-text); }

    .fab {
      position: fixed;
      right: max(18px, calc(50% - 222px));
      bottom: calc(74px + env(safe-area-inset-bottom, 0px));
      width: 54px;
      height: 54px;
      border-radius: 999px;
      border: none;
      background: var(--navy);
      color: #FFFFFF;
      font-size: 28px;
      font-weight: 400;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 20px rgba(8, 38, 79, 0.28);
      cursor: pointer;
      z-index: 20;
    }

    .bottom-nav {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--card);
      border-top: 1px solid var(--border);
      padding: 8px 16px calc(10px + env(safe-area-inset-bottom, 0px));
      display: flex;
      justify-content: space-around;
      max-width: 480px;
      margin: 0 auto;
      z-index: 15;
    }

    .nav-btn {
      border: none;
      background: transparent;
      color: var(--hint);
      font-size: 12px;
      font-weight: 600;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      padding: 4px 16px;
      min-width: 72px;
    }

    .nav-btn.active { color: var(--navy); font-weight: 700; }
    [data-theme="dark"] .nav-btn.active { color: #93C5FD; }

    /* Friend Detail Screen */
    .detail-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 18px;
      margin-bottom: 18px;
      box-shadow: var(--shadow);
    }

    .detail-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }

    .detail-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--hint);
      text-transform: uppercase;
    }

    .detail-amount {
      font-size: 32px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      margin: 4px 0 14px;
    }

    .detail-amount.owed { color: var(--mint-text); }
    .detail-amount.owe { color: var(--blue-text); }
    .detail-amount.settled { color: var(--settled-text); }

    .detail-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 12px;
    }

    .btn-primary {
      border: none;
      background: var(--navy);
      color: var(--navy-text);
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .btn-primary:disabled { opacity: 0.55; cursor: default; }

    .btn-secondary {
      border: 1px solid var(--border);
      background: var(--blue-bg);
      color: var(--blue-text);
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .detail-hint {
      font-size: 12px;
      color: var(--hint);
      line-height: 1.4;
    }

    /* Sheets & Modals */
    .overlay {
      position: fixed;
      inset: 0;
      background: rgba(8, 22, 43, 0.45);
      display: flex;
      align-items: flex-end;
      justify-content: center;
      z-index: 50;
      padding: 12px 0 0;
    }

    .overlay.centered {
      align-items: center;
      padding: 16px;
    }

    .sheet {
      width: 100%;
      max-width: 480px;
      max-height: 92vh;
      overflow-y: auto;
      background: var(--card);
      border-radius: 24px 24px 0 0;
      padding: 10px 18px calc(22px + env(safe-area-inset-bottom, 0px));
      box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.2);
    }

    .modal-card {
      width: 100%;
      max-width: 420px;
      max-height: 90vh;
      overflow-y: auto;
      background: var(--card);
      border-radius: 22px;
      padding: 18px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.24);
    }

    .sheet-handle {
      width: 42px;
      height: 4px;
      border-radius: 999px;
      background: var(--border);
      margin: 2px auto 12px;
    }

    .sheet-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .sheet-title { font-size: 20px; font-weight: 800; margin: 0; }
    .sheet-sub { font-size: 12px; color: var(--hint); margin-top: 2px; }

    .field-label {
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: var(--hint);
      margin: 10px 0 6px;
    }

    .input-box {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid var(--border);
      background: var(--surface-soft);
      border-radius: 12px;
      padding: 10px 12px;
    }

    .input-box input {
      border: none;
      background: transparent;
      color: var(--text);
      font-size: 15px;
      font-weight: 600;
      width: 100%;
      outline: none;
      padding: 0;
    }

    .input-box.lg input {
      font-size: 22px;
      font-weight: 800;
    }

    .unit-tag {
      font-size: 12px;
      font-weight: 700;
      color: var(--hint);
      flex-shrink: 0;
    }

    .chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .chip {
      border: 1px solid var(--border);
      background: var(--surface-soft);
      color: var(--text);
      border-radius: 999px;
      padding: 7px 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .chip.active {
      background: var(--navy);
      color: #FFFFFF;
      border-color: var(--navy);
    }

    .chip.mint {
      background: var(--mint-bg);
      color: var(--mint-text);
      border-color: transparent;
    }

    .split-head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 12px 0 8px;
    }

    .seg-control {
      display: inline-flex;
      background: var(--surface-soft);
      padding: 3px;
      border-radius: 999px;
      border: 1px solid var(--border);
    }

    .seg-btn {
      border: none;
      background: transparent;
      color: var(--hint);
      font-size: 12px;
      font-weight: 700;
      padding: 5px 12px;
      border-radius: 999px;
      cursor: pointer;
    }

    .seg-btn.active {
      background: var(--navy);
      color: #FFFFFF;
    }

    .split-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 12px;
      border: 1px solid var(--border);
      border-radius: 12px;
      margin-bottom: 8px;
      background: var(--card);
    }

    .split-row-name { font-size: 14px; font-weight: 600; }

    .split-amt-box {
      display: flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--border);
      background: var(--surface-soft);
      border-radius: 8px;
      padding: 5px 8px;
      width: 112px;
    }

    .split-amt-box input {
      border: none;
      background: transparent;
      color: var(--text);
      width: 100%;
      text-align: right;
      font-size: 14px;
      font-weight: 700;
      outline: none;
    }

    .assigned-box {
      border-radius: 12px;
      padding: 10px 12px;
      background: var(--mint-bg);
      color: var(--mint-text);
      margin: 10px 0 12px;
      font-size: 12px;
      font-weight: 700;
    }

    .assigned-box.warn {
      background: var(--warn-bg);
      color: var(--warn-text);
    }

    .assigned-top {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
    }

    .progress-track {
      height: 5px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: currentColor;
      border-radius: 999px;
      transition: width 0.15s ease;
    }

    .remainder-opt {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--hint);
      margin-bottom: 12px;
    }

    .full-btn { width: 100%; padding: 13px; font-size: 15px; }

    .link-box {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid var(--border);
      background: var(--surface-soft);
      border-radius: 12px;
      padding: 6px 6px 6px 12px;
      margin-bottom: 8px;
    }

    .link-text {
      font-size: 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      color: var(--text);
    }

    .copy-btn {
      border: none;
      background: var(--navy);
      color: #FFFFFF;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
    }

    .guide-card {
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px;
      margin: 14px 0;
    }

    .guide-step {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13px;
      margin-top: 10px;
    }

    .step-num {
      width: 22px;
      height: 22px;
      border-radius: 999px;
      background: var(--mint-bg);
      color: var(--mint-text);
      font-size: 11px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .msg-status {
      font-size: 13px;
      margin-top: 8px;
      min-height: 18px;
      color: var(--hint);
    }

    .msg-status:empty { display: none; }
    .msg-status.error { color: var(--danger); }
    .ico { display: block; flex-shrink: 0; }
    .seg-am { font-weight: 500; opacity: 0.75; margin-left: 4px; }
    .quick-pill, .btn-primary, .btn-secondary { gap: 6px; }
    .quick-pill { display: inline-flex; align-items: center; }
    .empty-box.error { color: var(--danger); border-color: var(--danger); }
    .empty-box .retry-btn { margin-top: 12px; padding: 8px 16px; }
    .msg-status.ok { color: var(--mint-text); }

    .empty-box {
      background: var(--card);
      border: 1px dashed var(--border);
      border-radius: 14px;
      padding: 18px;
      text-align: center;
      color: var(--hint);
      font-size: 13px;
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <!-- SCREEN 1: BALANCES HOME / ACTIVITY / FRIENDS -->
    <div id="homeView">
      <div class="topbar">
        <div class="brand">
          <div class="brand-icon" aria-hidden="true"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3.5c0 1 1 1.5 1 2.5M12 3.5c0 1 1 1.5 1 2.5"/></svg></div>
          <div>
            <div class="brand-title">Be Ene / Be Ante</div>
            <div class="brand-sub">Addis Ababa · ETB</div>
          </div>
        </div>
        <div class="topbar-actions">
          <button id="openInviteBtn" class="invite-pill" type="button"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/></svg>Invite</button>
          <button id="themeToggleBtn" class="icon-circle" type="button" title="Switch light or dark" aria-label="Switch light or dark"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button>
        </div>
      </div>

      <div id="balancesTab">
        <div class="hero-card">
          <div class="hero-top">
            <span id="heroLabel" class="hero-label">Overall balance</span>
            <span class="etb-chip">ETB</span>
          </div>
          <div id="heroNetAmount" class="hero-amount">0 ETB</div>
          <div class="hero-sub">
            <span id="heroOwedToYou">Owed to you: 0 ETB</span>
            <span id="heroYouOwe">You owe: 0 ETB</span>
          </div>
        </div>

        <div class="section-head">
          <h2 class="section-title">Friends</h2>
          <div class="section-right">
            <button id="quickOffsetHomeBtn" class="quick-pill" type="button"><svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add entry</button>
            <span id="friendsCountLabel" class="count-label">0 active</span>
          </div>
        </div>

        <div id="homeStatus" class="msg-status"></div>
        <div id="friendsList" class="stack"></div>
      </div>

      <div id="activityTab" class="hidden">
        <div class="section-head">
          <h2 class="section-title">Recent Activity</h2>
          <button id="quickOffsetActivityBtn" class="quick-pill" type="button"><svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add entry</button>
        </div>
        <div id="activityList" class="stack"></div>
      </div>

      <div id="friendsOnlyTab" class="hidden">
        <div class="section-head">
          <h2 class="section-title">All Friends</h2>
          <button id="inviteFromFriendsBtn" class="invite-pill" type="button"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/></svg>Invite</button>
        </div>
        <div id="friendsDirectoryList" class="stack"></div>
      </div>

      <button id="openSplitFab" class="fab" type="button" title="Split a bill" aria-label="Split a bill"><svg class="ico" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>

      <nav class="bottom-nav">
        <button class="nav-btn active" data-tab="balances" type="button"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 14.5h2"/></svg><span>Balances</span></button>
        <button class="nav-btn" data-tab="activity" type="button"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg><span>Activity</span></button>
        <button class="nav-btn" data-tab="friends" type="button"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/></svg><span>Friends</span></button>
      </nav>
    </div>

    <!-- SCREEN 3: FRIEND DETAIL & SETTLE -->
    <div id="detailView" class="hidden">
      <div class="topbar">
        <div class="brand">
          <button id="detailBackBtn" class="icon-circle" type="button" aria-label="Back"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
          <div id="detailAvatar" class="avatar">AB</div>
          <div>
            <div id="detailName" class="brand-title">Friend</div>
            <div id="detailSubtitle" class="brand-sub">Shared ETB ledger</div>
          </div>
        </div>
      </div>

      <div class="detail-card">
        <div class="detail-top">
          <span id="detailLabel" class="detail-label">Balance</span>
          <span id="detailStatusPill" class="status-pill settled">Settled</span>
        </div>
        <div id="detailNetAmount" class="detail-amount settled">0 ETB</div>
        <div class="detail-actions">
          <button id="detailSettleBtn" class="btn-primary" type="button"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Settle up</button>
          <button id="detailOffsetBtn" class="btn-secondary" type="button"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add entry</button>
        </div>
        <button id="detailRemindBtn" class="btn-secondary full-btn hidden" type="button" style="margin-bottom:12px;"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><span id="detailRemindLabel">Remind friend</span></button>
        <div id="detailHint" class="detail-hint">
          Use Add entry whenever one of you pays for the other.
        </div>
      </div>

      <div class="section-head">
        <h2 class="section-title">History</h2>
        <span id="detailCountLabel" class="count-label">0 entries</span>
      </div>
      <div id="detailHistoryList" class="stack"></div>
    </div>
  </div>

  <!-- SCREEN 2: SPLIT BILL SHEET -->
  <div id="splitOverlay" class="overlay hidden">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div>
          <h3 class="sheet-title">Split a Bill</h3>
          <div class="sheet-sub">Share one bill between friends</div>
        </div>
        <div class="topbar-actions">
          <button id="closeSplitBtn" class="icon-circle" type="button" aria-label="Close"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
        </div>
      </div>

      <label class="field-label" for="splitTotalInput">Total amount (ETB)</label>
      <div class="input-box lg">
        <input id="splitTotalInput" type="number" step="0.01" min="0.01" inputmode="decimal" placeholder="0" />
        <span class="unit-tag">ETB</span>
      </div>

      <label class="field-label" for="splitNoteInput">Note</label>
      <div class="input-box">
        <input id="splitNoteInput" type="text" placeholder="Yod Abyssinia dinner & bunna" />
      </div>

      <span class="field-label">Paid by</span>
      <div id="paidByRow" class="chip-row"></div>

      <span class="field-label">Split with</span>
      <div id="splitWithRow" class="chip-row"></div>
      <div id="addSplitFriendPanel" class="hidden" style="margin-top:8px;">
        <div class="input-box">
          <input id="newSplitFriendInput" type="text" list="allFriendsDatalist" placeholder="Type or pick friend name" />
          <button id="confirmAddSplitFriendBtn" class="copy-btn" type="button">Add</button>
        </div>
      </div>

      <div class="split-head-row">
        <span class="field-label" style="margin:0;">Split mode</span>
        <div class="seg-control">
          <button id="modeEqualBtn" class="seg-btn active" type="button">Equal</button>
          <button id="modeCustomBtn" class="seg-btn" type="button">Custom split</button>
        </div>
      </div>

      <div id="splitParticipantsList"></div>

      <div id="assignedBox" class="assigned-box">
        <div class="assigned-top">
          <span id="assignedLabel">Assigned 0 / 0 ETB</span>
          <span id="remainingLabel">0 ETB left</span>
        </div>
        <div class="progress-track">
          <div id="assignedProgress" class="progress-fill" style="width:0%"></div>
        </div>
      </div>

      <label id="remainderOptionRow" class="remainder-opt hidden">
        <input id="allowRemainderChk" type="checkbox" />
        <span>Save anyway (the unassigned part is left out)</span>
      </label>

      <div id="splitStatus" class="msg-status"></div>
      <button id="submitSplitBtn" class="btn-primary full-btn" type="button">Split 0 ETB</button>
    </div>
  </div>

  <!-- QUICK + / - OFFSET SHEET -->
  <div id="offsetOverlay" class="overlay hidden">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div>
          <h3 class="sheet-title">Add an entry</h3>
          <div class="sheet-sub">Who paid this time?</div>
        </div>
        <button id="closeOffsetBtn" class="icon-circle" type="button" aria-label="Close"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div>

      <div class="seg-control" style="width:100%; margin-bottom:10px;">
        <button id="offsetPlusBtn" class="seg-btn active" style="flex:1;" type="button">I owe them <span class="seg-am">በእኔ</span></button>
        <button id="offsetMinusBtn" class="seg-btn" style="flex:1;" type="button">They owe me <span class="seg-am">በአንተ</span></button>
      </div>

      <label class="field-label" for="offsetFriendInput">Friend</label>
      <div class="input-box">
        <input id="offsetFriendInput" type="text" list="allFriendsDatalist" placeholder="Friend name" />
      </div>

      <label class="field-label" for="offsetAmountInput">Amount (ETB)</label>
      <div class="input-box lg">
        <input id="offsetAmountInput" type="number" step="0.01" min="0.01" inputmode="decimal" placeholder="250" />
        <span class="unit-tag">ETB</span>
      </div>
      <div id="offsetAmountChips" class="chip-row" style="margin-top:8px;">
        <button class="chip" type="button" data-amount="50">50</button>
        <button class="chip" type="button" data-amount="100">100</button>
        <button class="chip" type="button" data-amount="200">200</button>
        <button class="chip" type="button" data-amount="500">500</button>
      </div>

      <label class="field-label" for="offsetNoteInput">Note</label>
      <div class="input-box">
        <input id="offsetNoteInput" type="text" placeholder="Coffee, lunch, taxi..." />
      </div>
      <div id="offsetTagChips" class="chip-row" style="margin-top:8px;">
        <button class="chip" type="button" data-tag="Cafe" data-note="Coffee">Coffee</button>
        <button class="chip" type="button" data-tag="Snack" data-note="Lunch">Lunch</button>
        <button class="chip" type="button" data-tag="Ride" data-note="Ride">Ride</button>
        <button class="chip" type="button" data-tag="Loan" data-note="Loan">Loan</button>
      </div>

      <div id="offsetStatus" class="msg-status"></div>
      <button id="submitOffsetBtn" class="btn-primary full-btn" type="button" style="margin-top:8px;">Save</button>
    </div>
  </div>

  <!-- REMIND FRIEND SHEET -->
  <div id="remindOverlay" class="overlay hidden">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div>
          <h3 id="remindTitle" class="sheet-title">Remind friend</h3>
          <div id="remindSub" class="sheet-sub">They get a polite message with how to pay you.</div>
        </div>
        <button id="closeRemindBtn" class="icon-circle" type="button" aria-label="Close"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div>

      <div class="seg-control" style="width:100%; margin-bottom:10px;">
        <button id="remindTelebirrBtn" class="seg-btn active" style="flex:1;" type="button">Telebirr</button>
        <button id="remindCbeBtn" class="seg-btn" style="flex:1;" type="button">CBE</button>
      </div>

      <label id="remindAccountLabel" class="field-label" for="remindAccountInput">Telebirr phone number</label>
      <div class="input-box">
        <input id="remindAccountInput" type="tel" inputmode="tel" placeholder="09XXXXXXXX" />
      </div>

      <label class="field-label" for="remindNameInput">Account name (optional)</label>
      <div class="input-box">
        <input id="remindNameInput" type="text" maxlength="60" placeholder="Name on the account" />
      </div>

      <div class="detail-hint" style="margin-top:8px;">Saved once and reused for every reminder.</div>
      <div id="remindStatus" class="msg-status"></div>
      <button id="sendRemindBtn" class="btn-primary full-btn" type="button" style="margin-top:8px;">Send reminder</button>
    </div>
  </div>

  <!-- SETTLE UP SHEET -->
  <div id="settleOverlay" class="overlay hidden">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div>
          <h3 class="sheet-title">Settle Up</h3>
          <div id="settleSub" class="sheet-sub">Record a payment that clears the balance</div>
        </div>
        <button id="closeSettleBtn" class="icon-circle" type="button" aria-label="Close"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div>

      <label class="field-label" for="settleAmountInput">Settlement amount (ETB)</label>
      <div class="input-box lg">
        <input id="settleAmountInput" type="number" step="0.01" min="0.01" inputmode="decimal" />
        <span class="unit-tag">ETB</span>
      </div>

      <label class="field-label" for="settleNoteInput">Note</label>
      <div class="input-box">
        <input id="settleNoteInput" type="text" placeholder="Settled via Telebirr" />
      </div>

      <div id="settleStatus" class="msg-status"></div>
      <button id="submitSettleBtn" class="btn-primary full-btn" type="button" style="margin-top:8px;">Confirm settlement</button>
    </div>
  </div>

  <!-- SCREEN 4: INVITE & SHORTCUT MODAL -->
  <div id="inviteOverlay" class="overlay centered hidden">
    <div class="modal-card">
      <div class="sheet-head">
        <div class="brand">
          <div class="avatar"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div>
          <div>
            <h3 class="sheet-title" style="font-size:18px;">Invite a friend</h3>
            <div class="sheet-sub">Share your link to start a shared ledger</div>
          </div>
        </div>
        <div class="topbar-actions">
          <button id="closeInviteBtn" class="icon-circle" type="button" aria-label="Close"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
        </div>
      </div>

      <span class="field-label">Your invite link</span>
      <div class="link-box">
        <span id="inviteLinkText" class="link-text">https://t.me/...</span>
        <button id="copyInviteBtn" class="copy-btn" type="button">Copy</button>
      </div>
      <div class="sheet-sub" style="margin-bottom:8px;">
        Anyone who opens this link joins your shared ETB ledger automatically.
      </div>

      <div class="guide-card">
        <div style="font-size:14px; font-weight:700;">Add to Home Screen</div>
        <div class="sheet-sub">Open Be Ene / Be Ante in one tap</div>
        <div class="guide-step"><span class="step-num">1</span><span>Tap the three-dot Telegram menu in the top-right corner.</span></div>
        <div class="guide-step"><span class="step-num">2</span><span>Select <strong>Add to Home Screen</strong>.</span></div>
        <div class="guide-step"><span class="step-num">3</span><span>Confirm, and the app appears beside your other apps.</span></div>
        <button id="nativePinBtn" class="btn-secondary full-btn hidden" type="button" style="margin-top:12px;">Pin Shortcut Now</button>
      </div>

      <button id="shareTelegramBtn" class="btn-primary full-btn" type="button"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>Send via Telegram</button>
    </div>
  </div>

  <datalist id="allFriendsDatalist"></datalist>

  <script>
    (function () {
      const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
      if (tg) {
        tg.ready();
        tg.expand();
        if (tg.colorScheme === 'dark') {
          document.documentElement.setAttribute('data-theme', 'dark');
        }
      }

      const initData = tg && tg.initData ? tg.initData : '';
      const urlParams = new URLSearchParams(window.location.search);
      const urlStartApp = urlParams.get('startapp') || (tg && tg.initDataUnsafe ? tg.initDataUnsafe.start_param : '') || '';

      let state = {
        userId: null,
        botUsername: 'be_ene_bot',
        balances: [],
        recentEntries: [],
        activeFriend: null,
        split: {
          total: 0,
          note: '',
          payer: { target: 'self' },
          participants: [{ target: 'self', name: 'You (Payer)', amount: 0 }],
          mode: 'equal',
          allowRemainder: false,
          groupTxId: makeUuid(),
          clientRequestId: makeUuid(),
        },
        offset: {
          sign: 1,
          friendId: undefined,
          clientRequestId: makeUuid(),
        },
        settle: {
          friendId: undefined,
          friendName: '',
          maxAmount: 0,
          clientRequestId: makeUuid(),
        },
      };

      function makeUuid() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
          return window.crypto.randomUUID();
        }
        return 'req-' + Date.now() + '-' + Math.random().toString(16).slice(2);
      }

      function haptic(kind, val) {
        if (!tg || !tg.HapticFeedback) return;
        if (kind === 'impact') tg.HapticFeedback.impactOccurred(val || 'light');
        if (kind === 'notice') tg.HapticFeedback.notificationOccurred(val || 'success');
      }

      function fmtNum(n) {
        const r = Math.round(n * 100) / 100;
        const abs = Math.abs(r);
        const s = Number.isInteger(abs) ? abs.toLocaleString('en-US') : abs.toFixed(2).replace(/\\.?0+$/, '');
        return (r > 0 ? '+' : r < 0 ? '-' : '') + s;
      }

      function fmtAbs(n) {
        const abs = Math.round(Math.abs(n) * 100) / 100;
        return Number.isInteger(abs) ? abs.toLocaleString('en-US') : abs.toFixed(2).replace(/\\.?0+$/, '');
      }

      function initials(name) {
        const parts = (name || 'F').trim().split(/\\s+/);
        return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'F';
      }

      function shortTime(ts) {
        if (!ts) return '';
        const d = new Date(ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z');
        if (Number.isNaN(d.getTime())) return ts.slice(0, 10);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }

      function toggleTheme() {
        const cur = document.documentElement.getAttribute('data-theme');
        document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark');
        haptic('impact', 'light');
      }

      ['themeToggleBtn'].forEach((id) => {
        document.getElementById(id).addEventListener('click', toggleTheme);
      });

      async function apiFetch(path, opts) {
        const headers = Object.assign({}, (opts && opts.headers) || {}, {
          'X-Telegram-Init-Data': initData,
        });
        let res;
        try {
          res = await fetch(path, Object.assign({}, opts || {}, { headers }));
        } catch (_) {
          throw new Error('Network error. Check your connection and try again.');
        }
        const raw = await res.text();
        let data = null;
        try {
          data = raw ? JSON.parse(raw) : {};
        } catch (_) {
          data = null;
        }
        if (!res.ok) {
          if (res.status === 401) {
            throw new Error('Session expired or not signed in. Close and reopen the app from the bot.');
          }
          const detail = data && (data.detail || data.error);
          throw new Error('Server error (' + res.status + ')' + (detail ? ': ' + detail : ''));
        }
        if (!data) throw new Error('Server sent an unexpected response.');
        return data;
      }

      // Shows the same loading or error state in every list, so a failed
      // request never looks like an empty tab.
      function renderListState(kind, message) {
        ['friendsList', 'friendsDirectoryList', 'activityList'].forEach((id) => {
          const container = document.getElementById(id);
          container.textContent = '';
          const box = document.createElement('div');
          box.className = 'empty-box' + (kind === 'error' ? ' error' : '');
          const text = document.createElement('div');
          text.textContent = message;
          box.appendChild(text);
          if (kind === 'error') {
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'btn-secondary retry-btn';
            retry.textContent = 'Try again';
            retry.addEventListener('click', () => loadSummary());
            box.appendChild(retry);
          }
          container.appendChild(box);
        });
      }

      function showView(viewName) {
        document.getElementById('homeView').classList.toggle('hidden', viewName !== 'home');
        document.getElementById('detailView').classList.toggle('hidden', viewName !== 'detail');
      }

      // Bottom Nav Tabs
      document.querySelectorAll('.nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tab = btn.getAttribute('data-tab');
          document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
          document.getElementById('balancesTab').classList.toggle('hidden', tab !== 'balances');
          document.getElementById('activityTab').classList.toggle('hidden', tab !== 'activity');
          document.getElementById('friendsOnlyTab').classList.toggle('hidden', tab !== 'friends');
          haptic('impact', 'light');
        });
      });

      function renderHome() {
        let youOwe = 0;
        let owedToYou = 0;
        state.balances.forEach((b) => {
          if (b.net_balance > 0) youOwe += b.net_balance;
          else if (b.net_balance < 0) owedToYou += Math.abs(b.net_balance);
        });
        const net = youOwe - owedToYou;

        document.getElementById('heroNetAmount').textContent = fmtAbs(net) + ' ETB';
        document.getElementById('heroLabel').textContent =
          net < 0 ? 'Overall, you are owed' : net > 0 ? 'Overall, you owe' : 'All settled up';
        document.getElementById('heroOwedToYou').textContent = 'Owed to you: ' + fmtAbs(owedToYou) + ' ETB';
        document.getElementById('heroYouOwe').textContent = 'You owe: ' + fmtAbs(youOwe) + ' ETB';
        document.getElementById('friendsCountLabel').textContent = state.balances.length + ' active';

        const datalist = document.getElementById('allFriendsDatalist');
        datalist.textContent = '';
        state.balances.forEach((b) => {
          const opt = document.createElement('option');
          opt.value = b.friend_name;
          datalist.appendChild(opt);
        });

        renderFriendCards(document.getElementById('friendsList'));
        renderFriendCards(document.getElementById('friendsDirectoryList'));
        renderActivityList();
      }

      function renderFriendCards(container) {
        container.textContent = '';
        if (state.balances.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-box';
          empty.textContent = 'No friends yet. Tap Invite to share your link with a friend.';
          container.appendChild(empty);
          return;
        }

        state.balances.forEach((b) => {
          const card = document.createElement('div');
          card.className = 'card-item';
          card.addEventListener('click', () => openFriendDetail(b.friend_id));

          const left = document.createElement('div');
          left.className = 'item-left';

          const av = document.createElement('div');
          av.className = 'avatar ' + (b.net_balance < 0 ? '' : b.net_balance > 0 ? 'blue' : 'muted');
          av.textContent = initials(b.friend_name);

          const info = document.createElement('div');
          info.className = 'item-info';
          const nameEl = document.createElement('div');
          nameEl.className = 'item-name';
          nameEl.textContent = b.friend_name;
          const subEl = document.createElement('div');
          subEl.className = 'item-sub';
          const parts = [];
          if (b.last_note) parts.push(b.last_note);
          if (b.last_created_at) parts.push(shortTime(b.last_created_at));
          subEl.textContent = parts.join(' · ') || 'Tap to view history or settle';
          info.appendChild(nameEl);
          info.appendChild(subEl);

          left.appendChild(av);
          left.appendChild(info);

          const right = document.createElement('div');
          right.className = 'item-right';

          const cls = b.net_balance < 0 ? 'owed' : b.net_balance > 0 ? 'owe' : 'settled';
          const amtEl = document.createElement('div');
          amtEl.className = 'amt ' + cls;
          amtEl.textContent = fmtAbs(b.net_balance) + ' ETB';

          const pill = document.createElement('span');
          pill.className = 'status-pill ' + cls;
          pill.textContent = b.net_balance < 0 ? 'Owes you' : b.net_balance > 0 ? 'You owe' : 'Settled';

          right.appendChild(amtEl);
          right.appendChild(pill);

          card.appendChild(left);
          card.appendChild(right);
          container.appendChild(card);
        });
      }

      function renderActivityList() {
        const container = document.getElementById('activityList');
        container.textContent = '';
        if (state.recentEntries.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-box';
          empty.textContent = 'No recent entries yet.';
          container.appendChild(empty);
          return;
        }
        state.recentEntries.forEach((e) => {
          const card = document.createElement('div');
          card.className = 'card-item static';

          const left = document.createElement('div');
          left.className = 'item-left';
          const av = document.createElement('div');
          av.className = 'avatar ' + (e.type === 'SETTLEMENT' ? 'muted' : e.signed_amount < 0 ? '' : 'blue');
          av.textContent = initials(e.friend_name);

          const info = document.createElement('div');
          info.className = 'item-info';
          const nameEl = document.createElement('div');
          nameEl.className = 'item-name';
          nameEl.textContent = e.friend_name;
          const subEl = document.createElement('div');
          subEl.className = 'item-sub';
          subEl.textContent =
            (e.type === 'SETTLEMENT' ? 'Settlement' : e.note || e.tag) + ' · ' + shortTime(e.created_at);
          info.appendChild(nameEl);
          info.appendChild(subEl);
          left.appendChild(av);
          left.appendChild(info);

          const right = document.createElement('div');
          right.className = 'item-right';
          const cls = e.type === 'SETTLEMENT' ? 'settled' : e.signed_amount < 0 ? 'owed' : 'owe';
          const amtEl = document.createElement('div');
          amtEl.className = 'amt ' + cls;
          amtEl.textContent = fmtAbs(e.signed_amount) + ' ETB';
          const pill = document.createElement('span');
          pill.className = 'status-pill ' + cls;
          pill.textContent = e.type === 'SETTLEMENT' ? 'Settled' : e.signed_amount > 0 ? 'You owe' : 'Owes you';
          right.appendChild(amtEl);
          right.appendChild(pill);

          card.appendChild(left);
          card.appendChild(right);
          container.appendChild(card);
        });
      }

      async function loadSummary() {
        const homeStatus = document.getElementById('homeStatus');
        if (!initData) {
          homeStatus.className = 'msg-status error';
          homeStatus.textContent = 'Open this Mini App inside Telegram to view and edit your live ledger.';
          renderListState('info', 'Open this app from the bot in Telegram to see your ledger.');
          return;
        }
        homeStatus.className = 'msg-status';
        homeStatus.textContent = '';
        renderListState('loading', 'Loading your ledger...');
        try {
          const qs = urlStartApp ? '?startapp=' + encodeURIComponent(urlStartApp) : '';
          const data = await apiFetch('/api/summary' + qs);
          state.userId = data.user_id;
          state.botUsername = data.bot_username || 'be_ene_bot';
          state.balances = data.balances || [];
          state.recentEntries = data.recent_entries || [];
          homeStatus.textContent = data.invite_linked && data.invite_linked.linked
            ? 'Connected with ' + (data.invite_linked.inviter_name || 'friend') + '!'
            : '';
          homeStatus.className = 'msg-status' + (homeStatus.textContent ? ' ok' : '');
          renderHome();
        } catch (err) {
          const msg = err.message || 'Unable to load your ledger.';
          homeStatus.className = 'msg-status error';
          homeStatus.textContent = msg;
          renderListState('error', msg);
        }
      }

      // --- Friend Detail & Settle (Screen 3) ---
      async function openFriendDetail(friendId) {
        haptic('impact', 'light');
        showView('detail');
        document.getElementById('detailName').textContent = 'Loading...';
        document.getElementById('detailHistoryList').textContent = '';

        try {
          const detail = await apiFetch('/api/friends/' + encodeURIComponent(String(friendId)));
          state.activeFriend = detail;

          document.getElementById('detailAvatar').textContent = initials(detail.friend_name);
          document.getElementById('detailName').textContent = detail.friend_name;
          document.getElementById('detailCountLabel').textContent = detail.entries.length + ' entries';

          const cls = detail.net_balance < 0 ? 'owed' : detail.net_balance > 0 ? 'owe' : 'settled';
          const amtEl = document.getElementById('detailNetAmount');
          amtEl.className = 'detail-amount ' + cls;
          amtEl.textContent = fmtAbs(detail.net_balance) + ' ETB';
          document.getElementById('detailLabel').textContent =
            detail.net_balance < 0
              ? detail.friend_name + ' owes you'
              : detail.net_balance > 0
              ? 'You owe ' + detail.friend_name
              : 'All settled up';

          const pill = document.getElementById('detailStatusPill');
          pill.className = 'status-pill ' + cls;
          pill.textContent = detail.net_balance < 0 ? 'Owes you' : detail.net_balance > 0 ? 'You owe' : 'Settled';

          document.getElementById('detailSettleBtn').disabled = detail.net_balance === 0;
          const remindBtn = document.getElementById('detailRemindBtn');
          remindBtn.classList.toggle('hidden', detail.net_balance >= 0);
          document.getElementById('detailRemindLabel').textContent = 'Remind ' + detail.friend_name;
          document.getElementById('detailHint').textContent =
            'Use Add entry whenever you or ' + detail.friend_name + ' pays for the other.';

          const list = document.getElementById('detailHistoryList');
          list.textContent = '';
          if (detail.entries.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'empty-box';
            empty.textContent = 'No entries with ' + detail.friend_name + ' yet.';
            list.appendChild(empty);
            return;
          }

          detail.entries.forEach((e) => {
            const card = document.createElement('div');
            card.className = 'card-item static';

            const left = document.createElement('div');
            left.className = 'item-left';
            const av = document.createElement('div');
            av.className = 'avatar ' + (e.type === 'SETTLEMENT' ? 'muted' : e.signed_amount < 0 ? '' : 'blue');
            av.textContent = e.type === 'SETTLEMENT' ? '✓' : e.signed_amount < 0 ? '↓' : '↑';

            const info = document.createElement('div');
            info.className = 'item-info';
            const title = document.createElement('div');
            title.className = 'item-name';
            title.textContent = e.note || (e.type === 'SETTLEMENT' ? 'Settled' : e.tag);
            const sub = document.createElement('div');
            sub.className = 'item-sub';
            const kindLabel = e.type === 'SETTLEMENT' ? 'Settlement' : e.signed_amount < 0 ? 'They owe you' : 'You owe';
            sub.textContent = shortTime(e.created_at) + ' · ' + kindLabel;
            info.appendChild(title);
            info.appendChild(sub);
            left.appendChild(av);
            left.appendChild(info);

            const right = document.createElement('div');
            right.className = 'item-right';
            const entryCls = e.type === 'SETTLEMENT' ? 'settled' : e.signed_amount < 0 ? 'owed' : 'owe';
            const eAmt = document.createElement('div');
            eAmt.className = 'amt ' + entryCls;
            eAmt.textContent = fmtAbs(e.signed_amount) + ' ETB';
            const bal = document.createElement('div');
            bal.className = 'item-sub';
            bal.textContent =
              e.running_balance === 0
                ? 'Settled after this'
                : 'Balance ' + fmtAbs(e.running_balance) + (e.running_balance > 0 ? ' you owe' : ' owed to you');
            right.appendChild(eAmt);
            right.appendChild(bal);

            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'chip';
            rm.style.marginTop = '6px';
            rm.textContent = 'Remove';
            let armTimer = null;
            rm.addEventListener('click', async () => {
              if (!rm.dataset.armed) {
                rm.dataset.armed = '1';
                rm.textContent = 'Tap again to remove';
                haptic('impact', 'light');
                armTimer = setTimeout(() => {
                  delete rm.dataset.armed;
                  rm.textContent = 'Remove';
                }, 3500);
                return;
              }
              clearTimeout(armTimer);
              rm.disabled = true;
              rm.textContent = 'Removing...';
              try {
                await apiFetch('/api/entries/' + e.id + '/cancel', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ friend_id: detail.friend_id }),
                });
                haptic('notice', 'success');
                await loadSummary();
                await openFriendDetail(detail.friend_id);
              } catch (err) {
                haptic('notice', 'error');
                delete rm.dataset.armed;
                rm.disabled = false;
                rm.textContent = err.message || 'Could not remove';
              }
            });
            right.appendChild(rm);

            card.appendChild(left);
            card.appendChild(right);
            list.appendChild(card);
          });
        } catch (err) {
          document.getElementById('detailName').textContent = 'Error';
          const list = document.getElementById('detailHistoryList');
          const box = document.createElement('div');
          box.className = 'empty-box';
          box.textContent = err.message || 'Unable to load history.';
          list.appendChild(box);
        }
      }

      document.getElementById('detailBackBtn').addEventListener('click', () => {
        haptic('impact', 'light');
        showView('home');
      });


      // --- Remind friend ---
      state.remind = { method: 'telebirr', loaded: false };

      function setRemindMethod(method) {
        state.remind.method = method;
        document.getElementById('remindTelebirrBtn').classList.toggle('active', method === 'telebirr');
        document.getElementById('remindCbeBtn').classList.toggle('active', method === 'cbe');
        document.getElementById('remindAccountLabel').textContent =
          method === 'telebirr' ? 'Telebirr phone number' : 'CBE account number';
        document.getElementById('remindAccountInput').placeholder =
          method === 'telebirr' ? '09XXXXXXXX' : '1000XXXXXXXXX';
      }

      document.getElementById('remindTelebirrBtn').addEventListener('click', () => setRemindMethod('telebirr'));
      document.getElementById('remindCbeBtn').addEventListener('click', () => setRemindMethod('cbe'));
      document.getElementById('closeRemindBtn').addEventListener('click', () => {
        document.getElementById('remindOverlay').classList.add('hidden');
      });

      document.getElementById('detailRemindBtn').addEventListener('click', async () => {
        if (!state.activeFriend || state.activeFriend.net_balance >= 0) return;
        const friend = state.activeFriend;
        const status = document.getElementById('remindStatus');
        status.className = 'msg-status';
        status.textContent = '';
        document.getElementById('remindTitle').textContent = 'Remind ' + friend.friend_name;
        document.getElementById('remindSub').textContent =
          friend.friend_name + ' owes you ' + fmtAbs(friend.net_balance) + ' ETB. They get a polite message with how to pay you.';
        document.getElementById('sendRemindBtn').textContent = 'Send reminder';
        document.getElementById('sendRemindBtn').disabled = false;
        document.getElementById('remindOverlay').classList.remove('hidden');
        haptic('impact', 'light');
        try {
          const res = await apiFetch('/api/payment-details');
          const d = res.payment_details;
          if (d) {
            setRemindMethod(d.method);
            document.getElementById('remindAccountInput').value = d.account;
            document.getElementById('remindNameInput').value = d.account_name || '';
          }
        } catch (err) {
          status.className = 'msg-status error';
          status.textContent = err.message;
        }
      });

      document.getElementById('sendRemindBtn').addEventListener('click', async () => {
        if (!state.activeFriend) return;
        const friend = state.activeFriend;
        const status = document.getElementById('remindStatus');
        const btn = document.getElementById('sendRemindBtn');
        const account = document.getElementById('remindAccountInput').value.trim();
        if (!account) {
          status.className = 'msg-status error';
          status.textContent = 'Enter the number or account you want to be paid on.';
          return;
        }
        btn.disabled = true;
        status.className = 'msg-status';
        status.textContent = 'Sending...';
        try {
          await apiFetch('/api/payment-details', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              method: state.remind.method,
              account: account,
              account_name: document.getElementById('remindNameInput').value.trim(),
            }),
          });
          await apiFetch('/api/friends/' + encodeURIComponent(String(friend.friend_id)) + '/remind', {
            method: 'POST',
          });
          haptic('notice', 'success');
          status.className = 'msg-status ok';
          status.textContent = 'Reminder sent to ' + friend.friend_name + '.';
          setTimeout(() => document.getElementById('remindOverlay').classList.add('hidden'), 1200);
        } catch (err) {
          haptic('notice', 'error');
          status.className = 'msg-status error';
          status.textContent = err.message;
        }
        btn.disabled = false;
      });

      document.getElementById('detailSettleBtn').addEventListener('click', () => {
        if (!state.activeFriend || state.activeFriend.net_balance === 0) return;
        const abs = Math.abs(state.activeFriend.net_balance);
        state.settle = {
          friendId: state.activeFriend.friend_id,
          friendName: state.activeFriend.friend_name,
          maxAmount: abs,
          clientRequestId: makeUuid(),
        };
        document.getElementById('settleSub').textContent =
          (state.activeFriend.net_balance > 0
            ? 'You owe ' + state.activeFriend.friend_name + ' '
            : state.activeFriend.friend_name + ' owes you ') +
          fmtAbs(state.activeFriend.net_balance) + ' ETB';
        document.getElementById('settleAmountInput').value = String(abs);
        document.getElementById('settleNoteInput').value = 'Settled via Telebirr';
        document.getElementById('settleStatus').textContent = '';
        document.getElementById('settleOverlay').classList.remove('hidden');
        haptic('impact', 'medium');
      });

      document.getElementById('closeSettleBtn').addEventListener('click', () => {
        document.getElementById('settleOverlay').classList.add('hidden');
      });

      document.getElementById('submitSettleBtn').addEventListener('click', async () => {
        const amt = Number(document.getElementById('settleAmountInput').value);
        const note = document.getElementById('settleNoteInput').value.trim();
        const status = document.getElementById('settleStatus');
        const btn = document.getElementById('submitSettleBtn');

        if (!Number.isFinite(amt) || amt <= 0 || amt > state.settle.maxAmount + 0.001) {
          status.className = 'msg-status error';
          status.textContent = 'Enter an amount between 0.01 and ' + state.settle.maxAmount + ' ETB.';
          haptic('notice', 'error');
          return;
        }

        btn.disabled = true;
        status.className = 'msg-status';
        status.textContent = 'Recording settlement...';
        try {
          await apiFetch('/api/settle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              friend_id: state.settle.friendId,
              friend_name: state.settle.friendName,
              amount: amt,
              note: note || 'Settlement',
              client_request_id: state.settle.clientRequestId,
            }),
          });
          haptic('notice', 'success');
          document.getElementById('settleOverlay').classList.add('hidden');
          await loadSummary();
          if (state.settle.friendId !== undefined) {
            await openFriendDetail(state.settle.friendId);
          }
        } catch (err) {
          haptic('notice', 'error');
          status.className = 'msg-status error';
          status.textContent = err.message || 'Settlement failed.';
        } finally {
          btn.disabled = false;
        }
      });

      // --- Quick + / - Offset Sheet ---
      function openOffsetSheet(presetFriendName, presetFriendId, sign) {
        state.offset = {
          sign: sign || 1,
          friendId: presetFriendId,
          tag: undefined,
          clientRequestId: makeUuid(),
        };
        document.querySelectorAll('#offsetAmountChips .chip, #offsetTagChips .chip').forEach((c) => c.classList.remove('active'));
        document.getElementById('offsetFriendInput').value = presetFriendName || '';
        document.getElementById('offsetAmountInput').value = '';
        document.getElementById('offsetNoteInput').value = '';
        document.getElementById('offsetStatus').textContent = '';
        updateOffsetButtons();
        document.getElementById('offsetOverlay').classList.remove('hidden');
        haptic('impact', 'light');
      }

      function updateOffsetButtons() {
        const isPlus = state.offset.sign > 0;
        document.getElementById('offsetPlusBtn').classList.toggle('active', isPlus);
        document.getElementById('offsetMinusBtn').classList.toggle('active', !isPlus);
        document.getElementById('submitOffsetBtn').textContent = isPlus ? 'Save: I owe them' : 'Save: they owe me';
      }

      document.getElementById('quickOffsetHomeBtn').addEventListener('click', () => openOffsetSheet('', undefined, 1));
      document.getElementById('quickOffsetActivityBtn').addEventListener('click', () => openOffsetSheet('', undefined, 1));
      document.getElementById('detailOffsetBtn').addEventListener('click', () => {
        if (!state.activeFriend) return;
        openOffsetSheet(state.activeFriend.friend_name, state.activeFriend.friend_id, -1);
      });
      document.getElementById('closeOffsetBtn').addEventListener('click', () => {
        document.getElementById('offsetOverlay').classList.add('hidden');
      });
      document.getElementById('offsetPlusBtn').addEventListener('click', () => {
        state.offset.sign = 1;
        state.offset.clientRequestId = makeUuid();
        updateOffsetButtons();
        haptic('impact', 'light');
      });
      document.getElementById('offsetMinusBtn').addEventListener('click', () => {
        state.offset.sign = -1;
        state.offset.clientRequestId = makeUuid();
        updateOffsetButtons();
        haptic('impact', 'light');
      });

      document.querySelectorAll('#offsetAmountChips .chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          document.getElementById('offsetAmountInput').value = chip.dataset.amount;
          document.querySelectorAll('#offsetAmountChips .chip').forEach((c) => c.classList.toggle('active', c === chip));
          haptic('impact', 'light');
        });
      });
      document.getElementById('offsetAmountInput').addEventListener('input', () => {
        const v = document.getElementById('offsetAmountInput').value;
        document.querySelectorAll('#offsetAmountChips .chip').forEach((c) => c.classList.toggle('active', c.dataset.amount === v));
      });
      document.querySelectorAll('#offsetTagChips .chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const noteInput = document.getElementById('offsetNoteInput');
          const wasActive = chip.classList.contains('active');
          const prev = document.querySelector('#offsetTagChips .chip.active');
          // Only overwrite the note if it is empty or was filled by a previous chip.
          const noteIsChipText = !noteInput.value.trim() || (prev && noteInput.value === prev.dataset.note);
          document.querySelectorAll('#offsetTagChips .chip').forEach((c) => c.classList.remove('active'));
          if (wasActive) {
            state.offset.tag = undefined;
            if (noteIsChipText) noteInput.value = '';
          } else {
            chip.classList.add('active');
            state.offset.tag = chip.dataset.tag;
            if (noteIsChipText) noteInput.value = chip.dataset.note;
          }
          haptic('impact', 'light');
        });
      });

      document.getElementById('submitOffsetBtn').addEventListener('click', async () => {
        const friendName = document.getElementById('offsetFriendInput').value.trim();
        const rawAmt = Number(document.getElementById('offsetAmountInput').value);
        const note = document.getElementById('offsetNoteInput').value.trim();
        const status = document.getElementById('offsetStatus');
        const btn = document.getElementById('submitOffsetBtn');

        if (!friendName || !Number.isFinite(rawAmt) || rawAmt <= 0) {
          status.className = 'msg-status error';
          status.textContent = 'Enter a friend name and an amount > 0.';
          haptic('notice', 'error');
          return;
        }

        btn.disabled = true;
        status.className = 'msg-status';
        status.textContent = 'Saving...';
        try {
          const res = await apiFetch('/api/entries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              friend_id: state.offset.friendId,
              friend_name: friendName,
              signed_amount: state.offset.sign * rawAmt,
              note,
              tag: state.offset.tag,
              client_request_id: state.offset.clientRequestId,
            }),
          });
          haptic('notice', 'success');
          document.getElementById('offsetOverlay').classList.add('hidden');
          await loadSummary();
          if (!document.getElementById('detailView').classList.contains('hidden')) {
            await openFriendDetail(res.friend_id);
          }
        } catch (err) {
          haptic('notice', 'error');
          status.className = 'msg-status error';
          status.textContent = err.message || 'Failed to save entry.';
        } finally {
          btn.disabled = false;
        }
      });

      // --- Split Bill Sheet (Screen 2) ---
      function recomputeEqualShares() {
        const total = Number(document.getElementById('splitTotalInput').value) || 0;
        const count = state.split.participants.length;
        if (count === 0) return;
        const base = Math.floor((total / count) * 100) / 100;
        let running = 0;
        state.split.participants.forEach((p, idx) => {
          if (idx === count - 1) {
            p.amount = Math.max(0, Math.round((total - running) * 100) / 100);
          } else {
            p.amount = base;
            running = Math.round((running + base) * 100) / 100;
          }
        });
      }

      function openSplitSheet() {
        const defaultFriends = state.balances.slice(0, 2).map((b) => ({
          target: 'friend',
          friend_id: b.friend_id,
          name: b.friend_name,
          amount: 0,
        }));
        state.split = {
          total: 0,
          note: '',
          payer: { target: 'self' },
          participants: [{ target: 'self', name: 'You (Payer)', amount: 0 }, ...defaultFriends],
          mode: 'equal',
          allowRemainder: false,
          groupTxId: makeUuid(),
          clientRequestId: makeUuid(),
        };
        document.getElementById('splitTotalInput').value = '';
        document.getElementById('splitNoteInput').value = '';
        document.getElementById('allowRemainderChk').checked = false;
        document.getElementById('splitStatus').textContent = '';
        document.getElementById('addSplitFriendPanel').classList.add('hidden');
        recomputeEqualShares();
        renderSplitSheet();
        document.getElementById('splitOverlay').classList.remove('hidden');
        haptic('impact', 'medium');
      }

      function renderSplitSheet() {
        const total = Number(document.getElementById('splitTotalInput').value) || 0;

        // Paid by pills
        const paidRow = document.getElementById('paidByRow');
        paidRow.textContent = '';
        const payerChoices = [{ target: 'self', name: 'You' }].concat(
          state.split.participants
            .filter((p) => p.target === 'friend')
            .map((p) => ({ target: 'friend', friend_id: p.friend_id, name: p.name }))
        );
        payerChoices.forEach((choice) => {
          const isActive =
            choice.target === 'self'
              ? state.split.payer.target === 'self'
              : state.split.payer.target === 'friend' && state.split.payer.name === choice.name;
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'chip' + (isActive ? ' active' : '');
          chip.textContent = choice.name;
          chip.addEventListener('click', () => {
            state.split.payer = choice;
            state.split.clientRequestId = makeUuid();
            renderSplitSheet();
            haptic('impact', 'light');
          });
          paidRow.appendChild(chip);
        });

        // Split with chips
        const withRow = document.getElementById('splitWithRow');
        withRow.textContent = '';
        state.split.participants.forEach((p, idx) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'chip ' + (p.target === 'self' ? 'active' : 'mint');
          chip.textContent = (p.target === 'self' ? 'You' : p.name) + (state.split.participants.length > 1 ? '  ✕' : '');
          chip.addEventListener('click', () => {
            if (state.split.participants.length <= 1) return;
            state.split.participants.splice(idx, 1);
            if (p.target === 'friend' && state.split.payer.target === 'friend' && state.split.payer.name === p.name) {
              state.split.payer = { target: 'self' };
            }
            if (state.split.mode === 'equal') recomputeEqualShares();
            state.split.clientRequestId = makeUuid();
            renderSplitSheet();
            haptic('impact', 'light');
          });
          withRow.appendChild(chip);
        });

        if (!state.split.participants.some((p) => p.target === 'self')) {
          const addYou = document.createElement('button');
          addYou.type = 'button';
          addYou.className = 'chip';
          addYou.textContent = '+ You';
          addYou.addEventListener('click', () => {
            state.split.participants.unshift({ target: 'self', name: 'You', amount: 0 });
            if (state.split.mode === 'equal') recomputeEqualShares();
            renderSplitSheet();
          });
          withRow.appendChild(addYou);
        }

        const addChip = document.createElement('button');
        addChip.type = 'button';
        addChip.className = 'chip';
        addChip.textContent = '+ Add';
        addChip.addEventListener('click', () => {
          const panel = document.getElementById('addSplitFriendPanel');
          panel.classList.toggle('hidden');
          if (!panel.classList.contains('hidden')) {
            document.getElementById('newSplitFriendInput').focus();
          }
        });
        withRow.appendChild(addChip);

        // Mode toggles
        document.getElementById('modeEqualBtn').classList.toggle('active', state.split.mode === 'equal');
        document.getElementById('modeCustomBtn').classList.toggle('active', state.split.mode === 'custom');

        // Participant breakdown rows
        const pList = document.getElementById('splitParticipantsList');
        pList.textContent = '';
        state.split.participants.forEach((p, idx) => {
          const row = document.createElement('div');
          row.className = 'split-row';
          const label = document.createElement('div');
          label.className = 'split-row-name';
          const isPayer =
            (p.target === 'self' && state.split.payer.target === 'self') ||
            (p.target === 'friend' && state.split.payer.target === 'friend' && state.split.payer.name === p.name);
          label.textContent = (p.target === 'self' ? 'You' : p.name) + (isPayer ? ' (Payer)' : '');

          const box = document.createElement('div');
          box.className = 'split-amt-box';
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.01';
          inp.min = '0';
          inp.inputMode = 'decimal';
          inp.value = String(p.amount);
          inp.readOnly = state.split.mode === 'equal';
          inp.addEventListener('input', () => {
            state.split.participants[idx].amount = Math.max(0, Number(inp.value) || 0);
            state.split.clientRequestId = makeUuid();
            updateSplitTotals();
          });
          const unit = document.createElement('span');
          unit.className = 'unit-tag';
          unit.textContent = 'ETB';
          box.appendChild(inp);
          box.appendChild(unit);

          row.appendChild(label);
          row.appendChild(box);
          pList.appendChild(row);
        });

        updateSplitTotals();
      }

      function updateSplitTotals() {
        const total = Math.max(0, Number(document.getElementById('splitTotalInput').value) || 0);
        const assigned = Math.round(
          state.split.participants.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100
        ) / 100;
        const left = Math.round((total - assigned) * 100) / 100;

        document.getElementById('assignedLabel').textContent =
          'Assigned ' + fmtNum(assigned).replace(/^[+-]/, '') + ' / ' + fmtNum(total).replace(/^[+-]/, '') + ' ETB';
        document.getElementById('remainingLabel').textContent =
          (left >= 0 ? fmtNum(left).replace(/^[+-]/, '') + ' ETB left' : fmtNum(Math.abs(left)).replace(/^[+-]/, '') + ' ETB over');

        const pct = total > 0 ? Math.min(100, Math.round((assigned / total) * 100)) : 0;
        document.getElementById('assignedProgress').style.width = pct + '%';

        const box = document.getElementById('assignedBox');
        const hasDiff = Math.abs(left) > 0.01;
        box.className = 'assigned-box' + (hasDiff ? ' warn' : '');

        document.getElementById('remainderOptionRow').classList.toggle('hidden', !(left > 0.01));
        document.getElementById('submitSplitBtn').textContent =
          'Split ' + fmtNum(total).replace(/^[+-]/, '') + ' ETB';
      }

      document.getElementById('openSplitFab').addEventListener('click', openSplitSheet);
      document.getElementById('closeSplitBtn').addEventListener('click', () => {
        document.getElementById('splitOverlay').classList.add('hidden');
      });
      document.getElementById('splitTotalInput').addEventListener('input', () => {
        state.split.clientRequestId = makeUuid();
        if (state.split.mode === 'equal') {
          recomputeEqualShares();
          renderSplitSheet();
        } else {
          updateSplitTotals();
        }
      });
      document.getElementById('modeEqualBtn').addEventListener('click', () => {
        state.split.mode = 'equal';
        recomputeEqualShares();
        renderSplitSheet();
        haptic('impact', 'light');
      });
      document.getElementById('modeCustomBtn').addEventListener('click', () => {
        state.split.mode = 'custom';
        renderSplitSheet();
        haptic('impact', 'light');
      });

      document.getElementById('confirmAddSplitFriendBtn').addEventListener('click', () => {
        const input = document.getElementById('newSplitFriendInput');
        const name = input.value.trim();
        if (!name) return;
        const known = state.balances.find((b) => b.friend_name.toLowerCase() === name.toLowerCase());
        const already = state.split.participants.some(
          (p) => p.target === 'friend' && p.name.toLowerCase() === name.toLowerCase()
        );
        if (!already) {
          state.split.participants.push({
            target: 'friend',
            friend_id: known ? known.friend_id : undefined,
            name: known ? known.friend_name : name,
            amount: 0,
          });
          if (state.split.mode === 'equal') recomputeEqualShares();
          state.split.clientRequestId = makeUuid();
          renderSplitSheet();
        }
        input.value = '';
        document.getElementById('addSplitFriendPanel').classList.add('hidden');
        haptic('impact', 'light');
      });

      document.getElementById('submitSplitBtn').addEventListener('click', async () => {
        const total = Number(document.getElementById('splitTotalInput').value);
        const note = document.getElementById('splitNoteInput').value.trim();
        const allowRemainder = document.getElementById('allowRemainderChk').checked;
        const status = document.getElementById('splitStatus');
        const btn = document.getElementById('submitSplitBtn');

        if (!Number.isFinite(total) || total <= 0) {
          status.className = 'msg-status error';
          status.textContent = 'Enter a valid total bill amount.';
          haptic('notice', 'error');
          return;
        }

        btn.disabled = true;
        status.className = 'msg-status';
        status.textContent = 'Logging split...';

        try {
          await apiFetch('/api/splits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              total_amount: total,
              note,
              payer:
                state.split.payer.target === 'self'
                  ? 'self'
                  : { friend_id: state.split.payer.friend_id, friend_name: state.split.payer.name },
              participants: state.split.participants.map((p) =>
                p.target === 'self'
                  ? { target: 'self', amount: p.amount }
                  : { target: 'friend', friend_id: p.friend_id, friend_name: p.name, amount: p.amount }
              ),
              allow_remainder: allowRemainder,
              group_tx_id: state.split.groupTxId,
              client_request_id: state.split.clientRequestId,
            }),
          });
          haptic('notice', 'success');
          document.getElementById('splitOverlay').classList.add('hidden');
          await loadSummary();
        } catch (err) {
          haptic('notice', 'error');
          status.className = 'msg-status error';
          status.textContent = err.message || 'Unable to save split.';
        } finally {
          btn.disabled = false;
        }
      });

      // --- Invite & Shortcut Modal (Screen 4) ---
      function getInviteUrl() {
        const bot = state.botUsername || 'be_ene_bot';
        const token = state.userId ? 'inv_' + state.userId : '';
        return token ? 'https://t.me/' + bot + '?startapp=' + token : 'https://t.me/' + bot;
      }

      function openInviteModal() {
        document.getElementById('inviteLinkText').textContent = getInviteUrl();
        const pinBtn = document.getElementById('nativePinBtn');
        pinBtn.classList.toggle('hidden', !(tg && typeof tg.addToHomeScreen === 'function'));
        document.getElementById('inviteOverlay').classList.remove('hidden');
        haptic('impact', 'light');
      }

      document.getElementById('openInviteBtn').addEventListener('click', openInviteModal);
      document.getElementById('inviteFromFriendsBtn').addEventListener('click', openInviteModal);
      document.getElementById('closeInviteBtn').addEventListener('click', () => {
        document.getElementById('inviteOverlay').classList.add('hidden');
      });

      document.getElementById('copyInviteBtn').addEventListener('click', async () => {
        const url = getInviteUrl();
        const btn = document.getElementById('copyInviteBtn');
        try {
          await navigator.clipboard.writeText(url);
          btn.textContent = 'Copied!';
          haptic('notice', 'success');
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        } catch {
          btn.textContent = 'Ready';
        }
      });

      document.getElementById('nativePinBtn').addEventListener('click', () => {
        if (tg && typeof tg.addToHomeScreen === 'function') {
          tg.addToHomeScreen();
          haptic('impact', 'medium');
        }
      });

      document.getElementById('shareTelegramBtn').addEventListener('click', () => {
        const url = getInviteUrl();
        const text = 'Join my Be Ene / Be Ante shared ETB ledger!';
        const shareUrl = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text);
        haptic('impact', 'medium');
        if (tg && typeof tg.openTelegramLink === 'function') {
          tg.openTelegramLink(shareUrl);
        } else if (navigator.share) {
          navigator.share({ title: 'Be Ene / Be Ante', text, url });
        } else {
          window.open(shareUrl, '_blank');
        }
      });

      document.querySelectorAll('.overlay').forEach((overlay) => {
        overlay.addEventListener('click', (ev) => {
          if (ev.target === overlay) {
            overlay.classList.add('hidden');
          }
        });
      });

      loadSummary();
    })();
  </script>
</body>
</html>`;
}
