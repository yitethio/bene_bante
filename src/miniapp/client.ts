// Browser code for the Mini App, served inline. String.raw keeps regex backslashes intact;
// avoid backticks and dollar-brace inside it.
export const MINI_APP_SCRIPT = String.raw`
(function () {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  const initData = tg && tg.initData ? tg.initData : '';
  const startApp =
    new URLSearchParams(window.location.search).get('startapp') ||
    (tg && tg.initDataUnsafe ? tg.initDataUnsafe.start_param : '') || '';
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  const state = {
    userId: null,
    botUsername: 'be_ene_bot',
    loaded: false,
    balances: [],
    recent: [],
    filter: null,
    friend: null,
    friendRequest: 0,
  };
  let entry = {};
  let split = { people: [], payer: null, mode: 'equal' };
  let settle = {};
  let remindMethod = 'telebirr';

  // --- Helpers ---

  function supports(version) {
    return Boolean(tg && initData && tg.isVersionAtLeast && tg.isVersionAtLeast(version));
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'req-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  function tap(style) {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(style || 'light');
  }

  function buzz(kind) {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred(kind);
  }

  function round(n) {
    return Math.round(n * 100) / 100;
  }

  function money(n) {
    const abs = Math.abs(round(n));
    return abs.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(abs) ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }

  // Positive net_balance means the user owes the friend.
  function side(n) {
    return n < 0 ? 'owed' : n > 0 ? 'owe' : 'clear';
  }

  function initials(name) {
    const parts = (name || '?').trim().split(/\s+/).slice(0, 2);
    return parts.map((p) => Array.from(p)[0] || '').join('').toUpperCase() || '?';
  }

  function firstName(name) {
    return (name || '').trim().split(/\s+/)[0] || 'Friend';
  }

  function parseDate(ts) {
    if (!ts) return null;
    const d = new Date(ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z');
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function dayLabel(ts) {
    const d = parseDate(ts);
    if (!d) return '';
    const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const now = new Date();
    const days = Math.round((start(now) - start(d)) / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    const opts = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString('en-US', opts);
  }

  function el(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (tag === 'button') node.type = 'button';
    (Array.isArray(content) ? content : content === undefined ? [] : [content]).forEach((c) => {
      if (c !== null) node.append(c);
    });
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    return svg;
  }

  function press(node, on) {
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function setAmount(node, n) {
    node.replaceChildren(money(n), el('small', '', 'ETB'));
  }

  function say(id, message, isError) {
    const node = $(id);
    node.className = 'say' + (isError ? ' error' : '');
    node.textContent = message || '';
    if (isError) buzz('error');
  }

  let toastTimer = null;
  function toast(message) {
    clearTimeout(toastTimer);
    $('toastHost').replaceChildren(el('div', 'toast', message));
    toastTimer = setTimeout(() => $('toastHost').replaceChildren(), 3200);
  }

  // The band shows how much of the total sits on each side.
  function weave(id, owed, owe) {
    const host = $(id);
    if (!host.children.length) {
      host.append(el('div', 'thread owed'), el('div', 'thread owe'));
      host.getBoundingClientRect();
    }
    const total = owed + owe;
    const share = total ? owed / total : 0.5;
    const shown = share === 0 || share === 1 ? share : Math.min(0.92, Math.max(0.08, share));
    const [left, right] = host.children;
    left.className = 'thread' + (total ? ' owed' : '');
    right.className = 'thread' + (total ? ' owe' : '');
    left.style.flexGrow = String(shown);
    right.style.flexGrow = String(1 - shown);
    left.hidden = shown === 0;
    right.hidden = shown === 1;
  }

  async function api(path, method, body) {
    const opts = { method: method || 'GET', headers: { 'X-Telegram-Init-Data': initData } };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(path, opts);
    } catch (_) {
      throw new Error('No connection. Check your internet and try again.');
    }
    let data = null;
    try {
      data = JSON.parse(await res.text());
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      if (res.status === 401) throw new Error('Your session expired. Close the app and open it again from the bot.');
      const detail = data && (data.detail || data.error);
      if (res.status < 500 && detail) throw new Error(detail);
      throw new Error('Server error (' + res.status + ')' + (detail ? ': ' + detail : ''));
    }
    if (!data) throw new Error('The server sent an unexpected response.');
    return data;
  }

  // Runs a save button: blocks double taps and shows failures beside the button.
  async function submit(btnId, sayId, work) {
    const btn = $(btnId);
    btn.disabled = true;
    say(sayId, 'Saving...');
    try {
      await work();
      buzz('success');
      say(sayId, '');
    } catch (err) {
      say(sayId, err.message || 'Something went wrong. Try again.', true);
    } finally {
      btn.disabled = false;
    }
  }

  // --- Theme ---

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (!tg) return;
    const css = getComputedStyle(root);
    const bg = css.getPropertyValue('--bg').trim();
    if (supports('6.9')) tg.setHeaderColor(css.getPropertyValue('--hem').trim());
    if (supports('6.1')) tg.setBackgroundColor(bg);
    if (supports('7.10')) tg.setBottomBarColor(bg);
  }

  function savedTheme() {
    try { return localStorage.getItem('theme'); } catch (_) { return null; }
  }

  $('themeBtn').addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', next); } catch (_) {}
    applyTheme(next);
    tap();
  });

  // --- Navigation: tabs, friend page, sheets ---

  let openSheetId = null;
  let returnFocus = null;

  function syncBack() {
    if (!supports('6.1')) return;
    if (openSheetId || !$('friendView').hidden) tg.BackButton.show();
    else tg.BackButton.hide();
  }

  function openSheet(id) {
    if (openSheetId) $(openSheetId).hidden = true;
    else returnFocus = document.activeElement;
    openSheetId = id;
    $('toastHost').replaceChildren();
    $(id).hidden = false;
    $(id).querySelector('.sheet-body').scrollTop = 0;
    $(id).querySelector('.sheet').focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    // Otherwise scrolling a sheet down can close the whole app.
    if (supports('7.7')) tg.disableVerticalSwipes();
    syncBack();
    tap();
  }

  function closeSheet() {
    if (!openSheetId) return;
    $(openSheetId).hidden = true;
    openSheetId = null;
    document.body.style.overflow = '';
    if (supports('7.7')) tg.enableVerticalSwipes();
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    syncBack();
  }

  function goBack() {
    if (openSheetId) {
      closeSheet();
      return;
    }
    if ($('friendView').hidden) return;
    state.friendRequest++;
    state.friend = null;
    $('friendView').hidden = true;
    $('homeView').hidden = false;
    window.scrollTo(0, homeScroll);
    syncBack();
  }

  document.querySelectorAll('.scrim').forEach((scrim) => {
    scrim.addEventListener('click', (ev) => {
      if (ev.target === scrim || ev.target.closest('[data-close]')) closeSheet();
    });
    scrim.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Tab') return;
      const items = Array.from(scrim.querySelectorAll('button, input')).filter((n) => !n.disabled && n.offsetParent);
      const first = items[0];
      const last = items[items.length - 1];
      if (ev.shiftKey && (document.activeElement === first || document.activeElement === scrim.firstElementChild)) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    });
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') closeSheet();
  });
  $('backBtn').addEventListener('click', () => { tap(); goBack(); });

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const activity = btn.dataset.tab === 'activity';
      document.querySelectorAll('.tab').forEach((b) => {
        if (b === btn) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      $('friendsTab').hidden = activity;
      $('activityTab').hidden = !activity;
      $('summary').hidden = activity;
      $('activityTitle').hidden = !activity;
      window.scrollTo(0, 0);
      tap();
    });
  });

  // --- Shared list pieces ---

  function skeleton() {
    return [150, 110, 135].map((w) => {
      const face = el('div', 'bone face');
      const line = el('div', 'bone');
      line.style.cssText = 'height:14px;width:' + w + 'px';
      return el('div', 'row', [face, line]);
    });
  }

  function notice(title, text, action, isBad) {
    const box = el('div', 'note' + (isBad ? ' bad' : ''), [el('h3', '', title), el('p', '', text)]);
    if (action) {
      const btn = el('button', 'btn quiet', action.label);
      btn.addEventListener('click', action.run);
      box.append(btn);
    }
    return box;
  }

  function rowParts(face, name, sub, amount, caption) {
    return [
      face,
      el('span', 'row-main', [el('div', 'row-name', name), el('div', 'row-sub', sub)]),
      el('span', 'row-end', [el('div', 'row-amt', amount), el('div', 'row-sub', caption)]),
    ];
  }

  function entrySide(e) {
    return e.type === 'SETTLEMENT' ? 'clear' : side(e.signed_amount);
  }

  function entryMark(e) {
    const kind = entrySide(e);
    return el('span', 'face mark', icon(kind === 'clear' ? 'check' : kind === 'owed' ? 'out' : 'in'));
  }

  function byDay(entries, makeRow) {
    const nodes = [];
    let last = null;
    let group = null;
    entries.forEach((e) => {
      const day = dayLabel(e.created_at);
      if (day !== last || !group) {
        last = day;
        group = el('div');
        nodes.push(el('h2', 'day', day), group);
      }
      group.append(makeRow(e));
    });
    return nodes;
  }

  // --- Home ---

  function renderSummary() {
    let owed = 0;
    let owe = 0;
    state.balances.forEach((b) => {
      if (b.net_balance < 0) owed = round(owed - b.net_balance);
      else owe = round(owe + b.net_balance);
    });
    const net = round(owe - owed);
    $('netLabel').textContent = net < 0 ? 'Overall, friends owe you' : net > 0 ? 'Overall, you owe' : 'All square';
    setAmount($('netAmount'), net);
    $('owedTotal').textContent = money(owed);
    $('oweTotal').textContent = money(owe);
    weave('homeWeave', owed, owe);
  }

  function friendRow(b) {
    const kind = side(b.net_balance);
    const sub = [b.last_note, dayLabel(b.last_created_at)].filter(Boolean).join(' · ') || 'Nothing logged yet';
    const row = el('button', 'row is-' + kind, rowParts(
      el('span', 'face', initials(b.friend_name)),
      b.friend_name,
      sub,
      kind === 'clear' ? '0' : money(b.net_balance),
      kind === 'owed' ? 'owes you' : kind === 'owe' ? 'you owe' : 'settled'
    ));
    row.addEventListener('click', () => { tap(); openFriend(b.friend_id); });
    return row;
  }

  function renderFriends() {
    const list = $('friendsList');
    const search = $('friendSearch');
    press($('owedBtn'), state.filter === 'owed');
    press($('oweBtn'), state.filter === 'owe');
    $('clearFilterBtn').hidden = !state.filter;
    $('friendsHead').textContent =
      state.filter === 'owed' ? 'Friends who owe you' : state.filter === 'owe' ? 'Friends you owe' : 'Friends';
    search.hidden = state.balances.length < 9;

    if (!state.balances.length) {
      list.replaceChildren(notice(
        'Start with one friend',
        'Send a friend your link, or add an entry with just their name.',
        { label: 'Invite a friend', run: openInvite }
      ));
      return;
    }

    const query = search.hidden ? '' : search.value.trim().toLowerCase();
    const shown = state.balances
      .filter((b) => !state.filter || side(b.net_balance) === state.filter)
      .filter((b) => b.friend_name.toLowerCase().includes(query))
      .sort((a, b) => Math.abs(b.net_balance) - Math.abs(a.net_balance));
    if (!shown.length) {
      list.replaceChildren(query
        ? notice('No match', 'No friend here is called "' + search.value.trim() + '".')
        : notice('All clear', state.filter === 'owed' ? 'Nobody owes you right now.' : "You don't owe anyone right now."));
      return;
    }
    list.replaceChildren(...shown.map(friendRow));
  }

  function renderActivity() {
    const list = $('activityList');
    if (!state.recent.length) {
      list.replaceChildren(notice('Nothing here yet', 'Entries you and your friends add show up here.'));
      return;
    }
    list.replaceChildren(...byDay(state.recent, (e) => {
      const kind = entrySide(e);
      const row = el('button', 'row is-' + kind, rowParts(
        entryMark(e),
        e.friend_name,
        e.note || (kind === 'clear' ? 'Settled' : e.tag),
        money(e.signed_amount),
        kind === 'owed' ? 'you paid' : kind === 'owe' ? 'they paid' : 'settled'
      ));
      const known = e.friend_id !== undefined ? e.friend_id
        : (state.balances.find((b) => b.friend_name === e.friend_name) || {}).friend_id;
      if (known !== undefined) row.addEventListener('click', () => { tap(); openFriend(known); });
      return row;
    }));
  }

  function setFilter(kind) {
    state.filter = state.filter === kind ? null : kind;
    tap();
    if (state.loaded) renderFriends();
  }
  $('owedBtn').addEventListener('click', () => setFilter('owed'));
  $('oweBtn').addEventListener('click', () => setFilter('owe'));
  $('clearFilterBtn').addEventListener('click', () => setFilter(state.filter));
  $('friendSearch').addEventListener('input', renderFriends);

  function fillLists(make) {
    $('friendsList').replaceChildren(...make());
    $('activityList').replaceChildren(...make());
  }

  async function loadSummary() {
    if (!initData) {
      $('netLabel').textContent = 'Your balance';
      setAmount($('netAmount'), 0);
      weave('homeWeave', 0, 0);
      fillLists(() => [notice('Open this in Telegram', 'Start the app from the bot to see your balances.')]);
      return;
    }
    // After the first load, refresh in place instead of flashing placeholders.
    if (!state.loaded) fillLists(skeleton);
    try {
      const data = await api('/api/summary' + (startApp ? '?startapp=' + encodeURIComponent(startApp) : ''));
      const first = !state.loaded;
      state.loaded = true;
      state.userId = data.user_id;
      state.botUsername = data.bot_username || 'be_ene_bot';
      state.balances = data.balances || [];
      state.recent = data.recent_entries || [];
      renderSummary();
      renderFriends();
      renderActivity();
      if (first && data.invite_linked && data.invite_linked.linked) {
        toast("You're connected with " + (data.invite_linked.inviter_name || 'your friend'));
      }
    } catch (err) {
      if (state.loaded) {
        toast(err.message);
        return;
      }
      fillLists(() => [notice("Couldn't load your balances", err.message, { label: 'Try again', run: loadSummary }, true)]);
    }
  }

  // --- Friend page ---

  let homeScroll = 0;

  function renderFriendHead(name, net, friendId) {
    const kind = side(net);
    $('friendName').textContent = name;
    $('friendLabel').textContent =
      kind === 'owed' ? firstName(name) + ' owes you' : kind === 'owe' ? 'You owe ' + firstName(name) : 'All square';
    setAmount($('friendAmount'), net);
    $('settleBtn').hidden = kind === 'clear';
    // Friends added by name only (negative ids) have no Telegram chat to message.
    $('remindBtn').hidden = kind !== 'owed' || friendId < 0;
    weave('friendWeave', kind === 'owed' ? 1 : 0, kind === 'owe' ? 1 : 0);
  }

  function historyEntry(e, detail) {
    const kind = entrySide(e);
    const who = firstName(detail.friend_name);
    const row = el('button', 'row is-' + kind, rowParts(
      entryMark(e),
      e.note || (kind === 'clear' ? 'Settled' : e.tag),
      kind === 'owed' ? 'You paid' : kind === 'owe' ? who + ' paid' : 'Payment',
      money(e.signed_amount),
      ''
    ));
    const after = side(e.running_balance);
    const removeBtn = el('button', 'remove', 'Remove');
    const more = el('div', 'entry-more', [
      el('span', '', [
        el('div', '', 'Added by ' + (e.logged_by_self ? 'you' : who)),
        el('div', '', after === 'clear' ? 'All square after this'
          : (after === 'owed' ? who + ' owed you ' : 'You owed ') + money(e.running_balance) + ' ETB after this'),
      ]),
      removeBtn,
    ]);
    more.hidden = true;
    row.setAttribute('aria-expanded', 'false');
    row.addEventListener('click', () => {
      more.hidden = !more.hidden;
      row.setAttribute('aria-expanded', String(!more.hidden));
      tap();
    });

    let armed = null;
    const disarm = () => {
      clearTimeout(armed);
      armed = null;
      removeBtn.classList.remove('armed');
      removeBtn.textContent = 'Remove';
    };
    removeBtn.addEventListener('click', async () => {
      if (!armed) {
        removeBtn.classList.add('armed');
        removeBtn.textContent = 'Tap again to remove';
        armed = setTimeout(disarm, 3500);
        tap();
        return;
      }
      disarm();
      removeBtn.disabled = true;
      removeBtn.textContent = 'Removing...';
      try {
        await api('/api/entries/' + e.id + '/cancel', 'POST', { friend_id: detail.friend_id });
        buzz('success');
        toast('Entry removed');
        await refresh(detail.friend_id);
      } catch (err) {
        buzz('error');
        toast(err.message);
        removeBtn.disabled = false;
        disarm();
      }
    });
    return el('div', 'entry', [row, more]);
  }

  async function openFriend(friendId) {
    const request = ++state.friendRequest;
    const known = state.balances.find((b) => b.friend_id === friendId);
    const refreshing = state.friend && state.friend.friend_id === friendId;
    if ($('friendView').hidden) {
      homeScroll = window.scrollY;
      $('homeView').hidden = true;
      $('friendView').hidden = false;
      window.scrollTo(0, 0);
      syncBack();
    }
    if (!refreshing) {
      state.friend = null;
      renderFriendHead(known ? known.friend_name : 'Friend', known ? known.net_balance : 0, friendId);
      $('historyList').replaceChildren(...skeleton());
    }
    try {
      const detail = await api('/api/friends/' + encodeURIComponent(String(friendId)));
      if (request !== state.friendRequest) return;
      state.friend = detail;
      renderFriendHead(detail.friend_name, detail.net_balance, detail.friend_id);
      $('historyList').replaceChildren(...(detail.entries.length
        ? byDay(detail.entries, (e) => historyEntry(e, detail))
        : [notice('Nothing logged yet', 'Add an entry the next time one of you pays.')]));
    } catch (err) {
      if (request !== state.friendRequest) return;
      $('historyList').replaceChildren(
        notice("Couldn't load the history", err.message, { label: 'Try again', run: () => openFriend(friendId) }, true)
      );
    }
  }

  async function refresh(friendId) {
    const jobs = [loadSummary()];
    if (!$('friendView').hidden && friendId !== undefined) jobs.push(openFriend(friendId));
    await Promise.all(jobs);
  }

  // --- Friend picker, shared by both add forms ---

  function recentFriends() {
    return state.balances.slice().sort((a, b) =>
      String(b.last_created_at || '').localeCompare(String(a.last_created_at || '')));
  }

  function pickButton(label, face, on, run) {
    const btn = el('button', 'pick', [face, el('span', '', label)]);
    press(btn, on);
    btn.addEventListener('click', () => { tap(); run(); });
    return btn;
  }

  // options: { people, isOn, toggle, addName, adding, setAdding }
  function renderPicker(host, options) {
    const oldStrip = host.querySelector('.faces');
    const scroll = oldStrip ? oldStrip.scrollLeft : 0;
    const strip = el('div', 'faces', options.people.map((p) =>
      pickButton(p.self ? 'You' : firstName(p.name), el('span', 'face', p.self ? 'You' : initials(p.name)),
        options.isOn(p), () => options.toggle(p))));
    const plus = pickButton('New', el('span', 'face new', icon('plus')), options.adding, () => options.setAdding(!options.adding));
    strip.append(plus);
    host.replaceChildren(strip);
    strip.scrollLeft = scroll;
    if (!options.adding) return;

    const input = el('input', 'field');
    input.type = 'text';
    input.placeholder = "Friend's name";
    input.setAttribute('aria-label', "New friend's name");
    const ok = el('button', 'btn quiet', 'Add');
    const commit = () => {
      const name = input.value.trim();
      if (name) options.addName(name);
      else input.focus();
    };
    ok.addEventListener('click', commit);
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') commit(); });
    host.append(el('div', 'new-name', [input, ok]));
    if (options.focusNew) input.focus({ preventScroll: true });
  }

  function samePerson(a, b) {
    if (!a || !b) return false;
    if (a.self || b.self) return Boolean(a.self && b.self);
    return a.name.toLowerCase() === b.name.toLowerCase() && a.id === b.id;
  }

  // Reuses an existing friend when the typed name matches one.
  function personNamed(name, people) {
    return people.find((p) => !p.self && p.name.toLowerCase() === name.toLowerCase()) || { name };
  }

  function knownPeople() {
    return recentFriends().map((b) => ({ id: b.friend_id, name: b.friend_name }));
  }

  function withExtras(people, extras) {
    return people.concat(extras.filter((x) => !x.self && !people.some((p) => samePerson(p, x))));
  }

  function setKind(kind) {
    document.querySelectorAll('[data-kind]').forEach((b) => press(b, b.dataset.kind === kind));
  }

  document.querySelectorAll('[data-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      if (btn.dataset.kind === 'split') openSplit(entry.friend, $('entryAmount').value);
      else openEntry(split.people.find((p) => !p.self) || null, $('splitTotal').value);
    });
  });

  // --- Add: one friend ---

  function openEntry(friend, amount) {
    entry = {
      friend: friend || null,
      sign: -1,
      tag: undefined,
      adding: !friend && !state.balances.length,
      requestId: uuid(),
    };
    setKind('entry');
    $('entryAmount').value = amount || '';
    $('entryNote').value = '';
    say('entrySay', '');
    renderEntry();
    openSheet('entrySheet');
    // With the friend already chosen, the amount is the next thing to type.
    if (friend && !amount) $('entryAmount').focus({ preventScroll: true });
  }

  function renderEntryFriends(focusNew) {
    const people = withExtras(knownPeople(), entry.friend ? [entry.friend] : []);
    const choose = (p) => {
      entry.friend = p;
      entry.adding = false;
      entry.requestId = uuid();
      say('entrySay', '');
      renderEntry();
    };
    renderPicker($('entryFriends'), {
      people,
      isOn: (p) => samePerson(p, entry.friend),
      toggle: choose,
      addName: (name) => choose(personNamed(name, people)),
      adding: entry.adding,
      setAdding: (on) => { entry.adding = on; renderEntryFriends(on); },
      focusNew,
    });
  }

  function renderEntry() {
    renderEntryFriends(false);
    renderEntryForm();
  }

  function renderEntryForm() {
    const amount = Number($('entryAmount').value);
    const who = entry.friend ? firstName(entry.friend.name) : '';
    press($('iPaidBtn'), entry.sign < 0);
    press($('theyPaidBtn'), entry.sign > 0);
    document.querySelectorAll('#entryAmounts .chip').forEach((c) => press(c, c.dataset.amount === $('entryAmount').value));
    document.querySelectorAll('#entryTags .chip').forEach((c) => press(c, c.dataset.tag === entry.tag));
    $('entrySave').textContent = !who || !(amount > 0) ? 'Save'
      : entry.sign < 0 ? 'Save: ' + who + ' owes you ' + money(amount)
      : 'Save: you owe ' + who + ' ' + money(amount);
  }

  function setSign(sign) {
    entry.sign = sign;
    entry.requestId = uuid();
    renderEntryForm();
    tap();
  }
  $('iPaidBtn').addEventListener('click', () => setSign(-1));
  $('theyPaidBtn').addEventListener('click', () => setSign(1));
  $('entryAmount').addEventListener('input', renderEntryForm);
  document.querySelectorAll('#entryAmounts .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      $('entryAmount').value = chip.dataset.amount;
      renderEntryForm();
      tap();
    });
  });
  document.querySelectorAll('#entryTags .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const note = $('entryNote');
      const previous = document.querySelector('#entryTags .chip[aria-pressed="true"]');
      // Only touch the note if it is empty or came from a chip.
      const fromChip = !note.value.trim() || (previous && note.value === previous.dataset.note);
      const turnOff = entry.tag === chip.dataset.tag;
      entry.tag = turnOff ? undefined : chip.dataset.tag;
      if (fromChip) note.value = turnOff ? '' : chip.dataset.note;
      renderEntryForm();
      tap();
    });
  });

  $('entrySave').addEventListener('click', () => {
    const amount = Number($('entryAmount').value);
    // A name typed but not confirmed still counts.
    const typed = $('entryFriends').querySelector('.new-name input');
    if (typed && typed.value.trim()) {
      entry.friend = personNamed(typed.value.trim(), knownPeople());
      entry.adding = false;
      renderEntry();
    }
    if (!entry.friend) return say('entrySay', 'Choose a friend first.', true);
    if (!(amount > 0)) return say('entrySay', 'Enter an amount above 0.', true);
    const friend = entry.friend;
    submit('entrySave', 'entrySay', async () => {
      const res = await api('/api/entries', 'POST', {
        friend_id: friend.id,
        friend_name: friend.name,
        signed_amount: entry.sign * amount,
        note: $('entryNote').value.trim(),
        tag: entry.tag,
        client_request_id: entry.requestId,
      });
      closeSheet();
      toast('Saved ' + money(amount) + ' ETB with ' + firstName(friend.name));
      await refresh(res.friend_id);
    });
  });

  $('addBtn').addEventListener('click', () => openEntry(null, ''));
  $('friendAddBtn').addEventListener('click', () => {
    if (state.friend) openEntry({ id: state.friend.friend_id, name: state.friend.friend_name }, '');
  });

  // --- Add: split a bill ---

  const ME = { self: true, name: 'You' };

  function openSplit(friend, total) {
    split = {
      people: [Object.assign({ amount: 0 }, ME)].concat(friend ? [{ id: friend.id, name: friend.name, amount: 0 }] : []),
      extras: friend ? [friend] : [],
      payer: ME,
      mode: 'equal',
      adding: !friend && !state.balances.length,
      groupId: uuid(),
      requestId: uuid(),
    };
    setKind('split');
    $('splitTotal').value = total || '';
    $('splitNote').value = '';
    $('splitRest').checked = false;
    say('splitSay', '');
    renderSplit();
    openSheet('splitSheet');
  }

  function splitTotal() {
    return Math.max(0, Number($('splitTotal').value) || 0);
  }

  function shareEqually() {
    const total = splitTotal();
    const count = split.people.length;
    const base = Math.floor((total / count) * 100 + 1e-6) / 100;
    split.people.forEach((p, i) => {
      p.amount = i === count - 1 ? round(total - base * (count - 1)) : base;
    });
  }

  function splitChanged() {
    split.requestId = uuid();
    say('splitSay', '');
    renderSplit();
  }

  function togglePerson(person) {
    const at = split.people.findIndex((p) => samePerson(p, person));
    if (at === -1) {
      const added = Object.assign({ amount: 0 }, person);
      if (person.self) split.people.unshift(added);
      else split.people.push(added);
    } else if (split.people.length > 1) {
      split.people.splice(at, 1);
      if (!person.self && samePerson(split.payer, person)) split.payer = ME;
    }
    splitChanged();
  }

  function renderSplitPicker(focusNew) {
    const people = [ME].concat(withExtras(knownPeople(), split.extras));
    renderPicker($('splitFriends'), {
      people,
      isOn: (p) => split.people.some((x) => samePerson(x, p)),
      toggle: togglePerson,
      addName: (name) => {
        const person = personNamed(name, people);
        if (!people.includes(person)) split.extras.push(person);
        split.adding = false;
        if (split.people.some((x) => samePerson(x, person))) renderSplitPicker(false);
        else togglePerson(person);
      },
      adding: split.adding,
      setAdding: (on) => { split.adding = on; renderSplitPicker(on); },
      focusNew,
    });
  }

  function renderSplit() {
    renderSplitPicker(false);
    $('splitPayer').replaceChildren(...[ME].concat(split.people.filter((p) => !p.self)).map((p) => {
      const chip = el('button', 'chip', p.self ? 'You' : firstName(p.name));
      press(chip, samePerson(p, split.payer));
      chip.addEventListener('click', () => { split.payer = p; tap(); splitChanged(); });
      return chip;
    }));
    renderShares();
  }

  function renderShares() {
    const custom = split.mode === 'custom';
    press($('equalBtn'), !custom);
    press($('customBtn'), custom);
    if (!custom) shareEqually();
    $('splitShares').replaceChildren(...split.people.map((p) => {
      const name = el('span', '', p.self ? 'You' : p.name);
      if (!custom) return el('div', 'share', [name, el('b', '', money(p.amount))]);
      const input = el('input');
      input.type = 'number';
      input.step = '0.01';
      input.min = '0';
      input.inputMode = 'decimal';
      input.placeholder = '0';
      input.value = p.amount ? String(p.amount) : '';
      input.setAttribute('aria-label', (p.self ? 'Your' : p.name + "'s") + ' share in ETB');
      input.addEventListener('input', () => {
        p.amount = Math.max(0, round(Number(input.value) || 0));
        split.requestId = uuid();
        renderOutcome();
      });
      return el('div', 'share', [name, el('span', 'mini', input)]);
    }));
    renderOutcome();
  }

  function unassigned() {
    return round(splitTotal() - split.people.reduce((sum, p) => sum + p.amount, 0));
  }

  // Who ends up owing whom, or null when the split would change nothing.
  function outcome() {
    if (!split.payer.self) {
      const me = split.people.find((p) => p.self);
      return me && me.amount > 0 ? { text: 'You owe ' + firstName(split.payer.name) + ' ' + money(me.amount) + ' ETB' } : null;
    }
    const others = split.people.filter((p) => !p.self && p.amount > 0);
    if (!others.length) return null;
    const total = others.reduce((sum, p) => sum + p.amount, 0);
    const names = others.map((p) => firstName(p.name));
    const who = names.length === 1 ? names[0]
      : names.length === 2 ? names.join(' and ')
      : names.length + ' friends';
    return { text: who + (names.length === 1 ? ' owes you ' : ' owe you ') + money(total) + ' ETB' + (names.length > 1 ? ' in total' : '') };
  }

  function renderOutcome() {
    const custom = split.mode === 'custom';
    const left = unassigned();
    const box = $('splitLeft');
    box.hidden = !custom || !splitTotal();
    box.className = 'left' + (Math.abs(left) < 0.005 ? ' even' : '');
    box.textContent = Math.abs(left) < 0.005 ? 'Adds up to the full bill'
      : money(left) + (left > 0 ? ' ETB still to share out' : ' ETB more than the bill');
    $('splitRestRow').hidden = !custom || !(left > 0);
    const result = outcome();
    if (!$('splitSay').classList.contains('error')) say('splitSay', result ? result.text : '');
  }

  $('splitTotal').addEventListener('input', () => {
    split.requestId = uuid();
    say('splitSay', '');
    if (split.mode === 'equal') renderShares();
    else renderOutcome();
  });
  $('equalBtn').addEventListener('click', () => { split.mode = 'equal'; tap(); splitChanged(); });
  $('customBtn').addEventListener('click', () => { split.mode = 'custom'; tap(); splitChanged(); });

  $('splitSave').addEventListener('click', () => {
    const total = splitTotal();
    const left = unassigned();
    const typed = $('splitFriends').querySelector('.new-name input');
    if (typed && typed.value.trim()) return say('splitSay', 'Tap Add to include ' + typed.value.trim() + ', or clear the name.', true);
    if (!(total > 0)) return say('splitSay', 'Enter the total bill.', true);
    if (split.people.every((p) => p.self)) return say('splitSay', 'Choose who shared the bill with you.', true);
    if (left < -0.005) return say('splitSay', 'The shares add up to more than the bill.', true);
    const allowRest = left > 0.005 && $('splitRest').checked;
    if (left > 0.005 && !allowRest) return say('splitSay', 'Share out the last ' + money(left) + ' ETB, or tick the box to leave it out.', true);
    if (!outcome()) {
      return say('splitSay', split.payer.self
        ? 'Give at least one friend a share.'
        : 'Add yourself with a share. Only bills you are part of can be saved.', true);
    }
    submit('splitSave', 'splitSay', async () => {
      await api('/api/splits', 'POST', {
        total_amount: total,
        note: $('splitNote').value.trim(),
        payer: split.payer.self ? 'self' : { friend_id: split.payer.id, friend_name: split.payer.name },
        participants: split.people.map((p) => p.self
          ? { target: 'self', amount: p.amount }
          : { target: 'friend', friend_id: p.id, friend_name: p.name, amount: p.amount }),
        allow_remainder: allowRest,
        group_tx_id: split.groupId,
        client_request_id: split.requestId,
      });
      closeSheet();
      toast('Split ' + money(total) + ' ETB');
      await refresh(state.friend ? state.friend.friend_id : undefined);
    });
  });

  // --- Settle up ---

  $('settleBtn').addEventListener('click', () => {
    if (!state.friend || state.friend.net_balance === 0) return;
    const { friend_id, friend_name, net_balance } = state.friend;
    const max = Math.abs(net_balance);
    settle = { id: friend_id, name: friend_name, max, requestId: uuid() };
    const who = firstName(friend_name);
    $('settleLead').textContent = net_balance > 0
      ? 'You owe ' + who + ' ' + money(max) + ' ETB. Record what you paid.'
      : who + ' owes you ' + money(max) + ' ETB. Record what they paid.';
    $('settleAmounts').replaceChildren(...[['All of it', max], ['Half', round(max / 2)]].map(([label, value]) => {
      const chip = el('button', 'chip', label);
      chip.dataset.amount = String(value);
      chip.addEventListener('click', () => { $('settleAmount').value = String(value); renderSettle(); tap(); });
      return chip;
    }));
    $('settleAmount').value = String(max);
    $('settleNote').value = 'Settled via Telebirr';
    say('settleSay', '');
    renderSettle();
    openSheet('settleSheet');
  });

  function renderSettle() {
    const amount = Number($('settleAmount').value);
    const rest = round(settle.max - amount);
    document.querySelectorAll('#settleAmounts .chip').forEach((c) => press(c, Number(c.dataset.amount) === amount));
    document.querySelectorAll('#settleMethods .chip').forEach((c) => press(c, c.dataset.note === $('settleNote').value));
    $('settleSave').textContent = amount > 0 ? 'Record ' + money(amount) + ' ETB' : 'Record payment';
    say('settleSay', amount > 0 && rest > 0 ? money(rest) + ' ETB will still be open.' : '');
  }
  $('settleAmount').addEventListener('input', renderSettle);
  $('settleNote').addEventListener('input', renderSettle);
  document.querySelectorAll('#settleMethods .chip').forEach((chip) => {
    chip.addEventListener('click', () => { $('settleNote').value = chip.dataset.note; renderSettle(); tap(); });
  });

  $('settleSave').addEventListener('click', () => {
    const amount = Number($('settleAmount').value);
    if (!(amount > 0) || amount > settle.max + 0.001) {
      return say('settleSay', 'Enter an amount up to ' + money(settle.max) + ' ETB.', true);
    }
    submit('settleSave', 'settleSay', async () => {
      await api('/api/settle', 'POST', {
        friend_id: settle.id,
        friend_name: settle.name,
        amount,
        note: $('settleNote').value.trim() || 'Settlement',
        client_request_id: settle.requestId,
      });
      closeSheet();
      toast(amount >= settle.max ? "You're all square with " + firstName(settle.name) : 'Recorded ' + money(amount) + ' ETB');
      await refresh(settle.id);
    });
  });

  // --- Remind ---

  function setRemindMethod(method) {
    remindMethod = method;
    const telebirr = method === 'telebirr';
    press($('telebirrBtn'), telebirr);
    press($('cbeBtn'), !telebirr);
    $('accountLabel').textContent = telebirr ? 'Telebirr phone number' : 'CBE account number';
    $('accountInput').placeholder = telebirr ? '09XXXXXXXX' : '1000XXXXXXXXX';
  }
  $('telebirrBtn').addEventListener('click', () => { setRemindMethod('telebirr'); tap(); });
  $('cbeBtn').addEventListener('click', () => { setRemindMethod('cbe'); tap(); });

  $('remindBtn').addEventListener('click', async () => {
    const friend = state.friend;
    if (!friend || friend.net_balance >= 0) return;
    const who = firstName(friend.friend_name);
    $('remindSheetTitle').textContent = 'Remind ' + who;
    $('remindLead').textContent = who + ' gets a polite Telegram message about the ' + money(friend.net_balance) + ' ETB, with how to pay you.';
    say('remindSay', '');
    setRemindMethod(remindMethod);
    openSheet('remindSheet');
    try {
      const saved = (await api('/api/payment-details')).payment_details;
      if (saved && !$('accountInput').value) {
        setRemindMethod(saved.method);
        $('accountInput').value = saved.account;
        $('accountName').value = saved.account_name || '';
      }
    } catch (err) {
      say('remindSay', err.message, true);
    }
  });

  $('remindSend').addEventListener('click', () => {
    const friend = state.friend;
    const account = $('accountInput').value.trim();
    if (!friend) return;
    if (!account) return say('remindSay', 'Enter the number you want to be paid on.', true);
    submit('remindSend', 'remindSay', async () => {
      await api('/api/payment-details', 'PUT', {
        method: remindMethod,
        account,
        account_name: $('accountName').value.trim(),
      });
      await api('/api/friends/' + encodeURIComponent(String(friend.friend_id)) + '/remind', 'POST');
      closeSheet();
      toast('Reminder sent to ' + firstName(friend.friend_name));
    });
  });

  // --- Invite ---

  function inviteUrl() {
    return 'https://t.me/' + state.botUsername + (state.userId ? '?startapp=inv_' + state.userId : '');
  }

  function openInvite() {
    $('inviteLink').textContent = inviteUrl();
    $('copyBtn').textContent = 'Copy';
    $('homeTip').hidden = !(supports('8.0') && typeof tg.addToHomeScreen === 'function');
    openSheet('inviteSheet');
  }
  $('inviteBtn').addEventListener('click', openInvite);
  $('pinBtn').addEventListener('click', () => { tap('medium'); tg.addToHomeScreen(); });

  $('copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl());
      $('copyBtn').textContent = 'Copied';
      buzz('success');
    } catch (_) {
      // Clipboard can be blocked inside Telegram: select the link so it can be copied by hand.
      const range = document.createRange();
      range.selectNodeContents($('inviteLink'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast('Press and hold the link to copy it');
    }
  });

  $('shareBtn').addEventListener('click', () => {
    const text = 'Join me on Be Ene / Be Ante, so we both see who owes what.';
    const url = 'https://t.me/share/url?url=' + encodeURIComponent(inviteUrl()) + '&text=' + encodeURIComponent(text);
    tap('medium');
    if (tg && typeof tg.openTelegramLink === 'function') tg.openTelegramLink(url);
    else window.open(url, '_blank');
  });

  // --- Start ---

  if (tg) {
    tg.ready();
    tg.expand();
    if (tg.onEvent) {
      tg.onEvent('themeChanged', () => {
        if (!savedTheme()) applyTheme(tg.colorScheme === 'dark' ? 'dark' : 'light');
      });
    }
    if (supports('6.1')) {
      root.classList.add('tg-back');
      tg.BackButton.onClick(goBack);
    }
  }
  applyTheme(root.getAttribute('data-theme') || 'light');
  loadSummary();
})();
`;
