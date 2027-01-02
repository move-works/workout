'use strict';
/* workout — 筋トレ記録アプリ（試作・縦に一本通した版）
   流れ: 今日 → 記録 → 完了（体調） → カレンダーに反映
   データは、このスマホ（ブラウザ）の中だけに保存します。外部には送りません。 */
(function () {
  var KEY = 'workout.v1';
  var DOW = ['月', '火', '水', '木', '金', '土', '日'];
  var MOODS = { 1: 'つらい', 2: 'いまいち', 3: 'ふつう', 4: 'いい', 5: '絶好調' };
  var MOUTH = { 1: 'M10 24 Q16 18 22 24', 2: 'M11 23 Q16 20 21 23', 3: 'M11 22 H21', 4: 'M11 20 Q16 24 21 20', 5: 'M9 19 Q16 27 23 19' };
  var FIELDS = {
    weight: { label: '重さ', unit: 'kg', quick: [-5, -2.5, 2.5, 5], max: 500 },
    reps: { label: '回数', unit: '回', quick: [-2, -1, 1, 2], max: 200 },
    sets: { label: 'セット数', unit: 'セット', quick: [-1, 1], max: 30 },
    minutes: { label: '時間', unit: '分', quick: [-5, -1, 1, 5], max: 600 }
  };
  var IMAGES = {
    'ドローイン・プランク': 'images/draw-in-plank.jpg',
    'サイド・プランク': 'images/side-plank.jpg',
    'バードドッグ': 'images/bird-dog.jpg',
    'ヒップリフト': 'images/hip-lift.jpg',
    '立ったまま腰そらし（3秒キープ）': 'images/standing-back-extension.jpg',
    'ルーマニアンデッドリフト': 'images/romanian-deadlift.jpg',
    '立ったままお尻締め': 'images/standing-glute-squeeze.jpg',
    'サイドランジ': 'images/side-lunge.jpg',
    'ウォールエンジェル': 'images/wall-angel.jpg',
    '立ったままバックキック': 'images/standing-back-kick.jpg'
  };
  var ICONS = {
    today: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>',
    graph: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16h16"/><path d="M8 15l3-4 3 2 4-6"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7h11M9 12h11M9 17h11"/><circle cx="5" cy="7" r=".6"/><circle cx="5" cy="12" r=".6"/><circle cx="5" cy="17" r=".6"/></svg>',
    set: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 12h3M13 12h7M4 17h11"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5l-7 7 7 7"/></svg>',
    fwd: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5l7 7-7 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  /* ---------- データ ---------- */
  function seed() {
    return {
      version: 1,
      settings: { weeklyGoal: 3, textScale: 1, lastBackup: null },
      menus: [
        { id: 'm1', name: '全身・軽め', days: [2, 5], exercises: [
          { name: 'ベンチプレス', weight: 40, reps: 10, sets: 3 },
          { name: 'スクワット', weight: 50, reps: 10, sets: 3 },
          { name: 'ラットプルダウン', weight: 35, reps: 10, sets: 3 }] },
        { id: 'm2', name: '上半身', days: [0], exercises: [
          { name: 'ベンチプレス', weight: 40, reps: 10, sets: 3 },
          { name: 'ショルダープレス', weight: 20, reps: 10, sets: 3 },
          { name: 'ラットプルダウン', weight: 35, reps: 10, sets: 3 },
          { name: 'ダンベルカール', weight: 8, reps: 12, sets: 3 }] },
        { id: 'm3', name: '下半身', days: [4], exercises: [
          { name: 'スクワット', weight: 50, reps: 10, sets: 3 },
          { name: 'レッグプレス', weight: 80, reps: 10, sets: 3 },
          { name: '腹筋', weight: 0, reps: 15, sets: 3 }] }
      ],
      logs: {}
    };
  }
  var storageOk = true;
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOk = false; }
    if (raw) {
      try {
        var d = JSON.parse(raw);
        if (d && d.version === 1 && d.logs && d.menus && d.settings) return d;
      } catch (e) { /* 壊れていたら控えを残してから作り直す */ }
      try { localStorage.setItem(KEY + '.broken', raw); } catch (e2) { storageOk = false; }
    }
    return seed();
  }
  var data = load();
  /* 腰痛対策メニューを、1回だけ足す。消したあとは戻さない */
  (function () {
    if (data.settings.backMenuAdded) return;
    data.settings.backMenuAdded = true;
    if (!data.menus.some(function (m) { return m.name === '腰痛対策'; })) {
      var id = 'mback';
      while (data.menus.some(function (m) { return m.id === id; })) id += 'x';
      data.menus.push({ id: id, name: '腰痛対策', days: [5], exercises: [
        { name: 'ドローイン・プランク', weight: 0, reps: 2, sets: 1, useWeight: false, kind: 'time', minutes: 20 / 60 },
        { name: '前屈ストレッチ', weight: 0, reps: 1, sets: 1, useWeight: false, kind: 'time', minutes: 1 },
        { name: '膝つきプランク', weight: 0, reps: 1, sets: 1, useWeight: false, kind: 'time', minutes: 0.5 }] });
    }
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { storageOk = false; }
  })();
  /* 腰痛対策の「ドローイン（10秒キープ）」を、手を加えていなければ「ドローイン・プランク」（20秒 × 2回）に置き換える */
  (function () {
    var changed = false;
    data.menus.forEach(function (m) {
      if (m.name !== '腰痛対策') return;
      m.exercises.forEach(function (ex, i) {
        if (ex.name === 'ドローイン（10秒キープ）' && ex.reps === 4 && ex.sets === 1 && !ex.kind) {
          m.exercises[i] = { name: 'ドローイン・プランク', weight: 0, reps: 2, sets: 1, useWeight: false, kind: 'time', minutes: 20 / 60 };
          changed = true;
        }
      });
    });
    if (changed) save();
  })();
  /* あとから足す種目。flag ごとに1回だけ足し、消したあとは戻さない。
     種目を足すときは、この一覧の末尾に、新しい flag を付けて1行足す */
  var ADDITIONS = [
    { flag: 'backMenuMore', menu: '腰痛対策', exercise: { name: 'サイド・プランク', weight: 0, reps: 2, sets: 1, useWeight: false, kind: 'time', minutes: 20 / 60 } },
    { flag: 'backMenuMore', menu: '腰痛対策', exercise: { name: 'バードドッグ', weight: 0, reps: 5, sets: 1, useWeight: false } },
    { flag: 'backMenuMore', menu: '腰痛対策', exercise: { name: 'ヒップリフト', weight: 0, reps: 10, sets: 1, useWeight: false } },
    { flag: 'backMenuExtension', menu: '腰痛対策', exercise: { name: '立ったまま腰そらし（3秒キープ）', weight: 0, reps: 2, sets: 5, useWeight: false } },
    { flag: 'rdlAdded', menu: '下半身', exercise: { name: 'ルーマニアンデッドリフト', weight: 0, reps: 15, sets: 3, useWeight: false } },
    { flag: 'gluteSqueezeAdded', menu: '腰痛対策', exercise: { name: '立ったままお尻締め', weight: 0, reps: 20, sets: 1, useWeight: false, kind: 'time', minutes: 5 / 60 } },
    { flag: 'sideLungeAdded', menu: '下半身', exercise: { name: 'サイドランジ', weight: 0, reps: 20, sets: 1, useWeight: false } },
    { flag: 'wallAngelAdded', menu: '上半身', exercise: { name: 'ウォールエンジェル', weight: 0, reps: 15, sets: 1, useWeight: false } },
    { flag: 'backKickAdded', menu: '下半身', exercise: { name: '立ったままバックキック', weight: 0, reps: 20, sets: 1, useWeight: false } }
  ];
  (function () {
    var todo = ADDITIONS.filter(function (a) { return !data.settings[a.flag]; });
    if (!todo.length) return;
    todo.forEach(function (a) {
      data.settings[a.flag] = true;
      var m = data.menus.filter(function (x) { return x.name === a.menu; })[0];
      if (m && !m.exercises.some(function (e) { return e.name === a.exercise.name; })) m.exercises.push(a.exercise);
    });
    save();
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { storageOk = false; } }

  /* ---------- 日付 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dowIdx(d) { return (d.getDay() + 6) % 7; }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function weekStart(d) { return addDays(d, -dowIdx(d)); }
  function weekDoneCount(d) {
    var s = weekStart(d), c = 0, i;
    for (i = 0; i < 7; i++) { var l = data.logs[dkey(addDays(s, i))]; if (l && l.type === 'done') c++; }
    return c;
  }

  /* ---------- 小道具 ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return String(Math.round(n * 100) / 100); }
  function fmtMin(m) { /* 分の数を「30秒」「1分」「1分30秒」の形に */
    var s = Math.round(m * 60);
    if (s === 0) return '0分';
    if (s < 60) return s + '秒';
    return Math.floor(s / 60) + '分' + (s % 60 ? (s % 60) + '秒' : '');
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  /* 重さを使う種目か。記録に印がなければ、重さが0より大きいかで決める */
  function isTime(it) { return it.kind === 'time'; } /* 時間の種目（ランニングなど）: 時間 × 回数 */
  function usesWeight(it) { if (isTime(it)) return false; return typeof it.useWeight === 'boolean' ? it.useWeight : it.weight > 0; }
  function summary(it) { if (isTime(it)) return fmtMin(it.minutes) + ' × ' + it.reps + '回'; return (usesWeight(it) ? fmt(it.weight) + 'kg × ' : '') + it.reps + '回 × ' + it.sets + 'セット'; }
  function face(l, size) {
    return '<svg viewBox="0 0 32 32" width="' + size + '" height="' + size + '" role="img" aria-label="' + MOODS[l] + '"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="11" cy="13" r="1.7" fill="currentColor"/><circle cx="21" cy="13" r="1.7" fill="currentColor"/><path d="' + MOUTH[l] + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function faceRow(sel, size) {
    var h = '<div class="faces">';
    for (var l = 1; l <= 5; l++) {
      h += '<button class="face' + (sel === l ? ' on' : '') + '" data-act="mood" data-v="' + l + '" aria-pressed="' + (sel === l) + '">' + face(l, size) + '<span>' + MOODS[l] + '</span></button>';
    }
    return h + '</div>';
  }
  function lastValues(name, upto) { /* upto（日付）以前の記録から探す。省略時は全部 */
    var keys = Object.keys(data.logs).sort().reverse(), i, j, k;
    for (i = 0; i < keys.length; i++) {
      if (upto && keys[i] > upto) continue;
      var ss = data.logs[keys[i]].sessions || [];
      for (j = ss.length - 1; j >= 0; j--) {
        for (k = 0; k < ss[j].items.length; k++) {
          if (ss[j].items[k].name === name) { var it = ss[j].items[k]; return { weight: it.weight, reps: it.reps, sets: it.sets, useWeight: usesWeight(it), kind: it.kind, minutes: it.minutes }; }
        }
      }
    }
    return null;
  }
  function bestWeight(name, upto) { /* upto（日付）以前の最大の重さ。省略時は全部 */
    var best = 0;
    Object.keys(data.logs).forEach(function (k) {
      if (upto && k > upto) return;
      (data.logs[k].sessions || []).forEach(function (s) {
        s.items.forEach(function (it) { if (it.name === name && it.weight > best) best = it.weight; });
      });
    });
    return best;
  }
  /* その日、記録したメニューの種目を1つも外さずにやったか（過去の記録は判定できないので false） */
  function dayFull(log) {
    var ss = (log && log.sessions) || [];
    return ss.length > 0 && ss.every(function (s) { return typeof s.planned === 'number' && s.planned > 0 && s.got === s.planned; });
  }
  function getLog(k, create) {
    if (!data.logs[k] && create) data.logs[k] = { type: null, mood: null, memo: '', sessions: [] };
    return data.logs[k];
  }

  /* ---------- 画面の状態 ---------- */
  function newGraph() { return { tab: 'ex', name: null, metric: null, range: 'm3', table: false, sel: null }; }
  var ui = { view: 'home', pickedMenu: null, today: null, menuEdit: null, graph: newGraph(), record: null, sheet: null, img: null, add: null, finish: null, settings: false, cal: null, msg: '' };

  /* いま直している種目の一覧（記録画面なら記録、メニュー編集ならメニュー） */
  function curItems() { return ui.menuEdit ? ui.menuEdit.exercises : activeRec().items; }

  function todayMenus() {
    var di = dowIdx(new Date());
    var assigned = data.menus.filter(function (m) { return m.days.indexOf(di) >= 0; });
    return assigned.length ? assigned : data.menus;
  }
  function currentMenu() {
    var cands = todayMenus(), i;
    for (i = 0; i < data.menus.length; i++) if (data.menus[i].id === ui.pickedMenu) return data.menus[i];
    return cands[0] || null;
  }
  /* 記録の元になる形を作る（date は記録する日） */
  function buildRecord(menu, date) {
    return {
      date: date, menuId: menu.id, menuName: menu.name, dirty: false,
      planned: menu.exercises.map(function (ex) { return ex.name; }),
      items: menu.exercises.map(function (ex) {
        var p = lastValues(ex.name, date) || { weight: ex.weight, reps: ex.reps, sets: ex.sets, useWeight: usesWeight(ex), kind: ex.kind, minutes: ex.minutes };
        return { name: ex.name, weight: p.weight, reps: p.reps, sets: p.sets, useWeight: p.useWeight, kind: p.kind, minutes: p.minutes, prev: { weight: p.weight, reps: p.reps, sets: p.sets, useWeight: p.useWeight, minutes: p.minutes } };
      })
    };
  }
  /* 今日タブで、そのまま記録しながら直す記録。保存済みのメニューは変えない */
  function todayRec() {
    var k = dkey(new Date());
    if (!ui.today || ui.today.date !== k) ui.today = buildRecord(currentMenu() || { id: null, name: 'その日のメニュー', exercises: [] }, k);
    return ui.today;
  }
  /* いま画面で直している記録（今日タブなら今日の記録、記録画面ならその記録） */
  function activeRec() { return ui.view === 'home' ? todayRec() : ui.record; }
  /* 数字や種目を直したか（メニューを選び直すとき、消えてよいか聞くため） */
  function recDirty(r) {
    return !!r && (r.items.length !== r.planned.length || r.items.some(function (it) {
      return !it.prev || r.planned.indexOf(it.name) < 0 || it.prev.weight !== it.weight || it.prev.reps !== it.reps || it.prev.sets !== it.sets || it.prev.useWeight !== it.useWeight || it.prev.minutes !== it.minutes;
    }));
  }

  /* ---------- 画面 ---------- */
  function topbar(cap, title) {
    return '<div class="top"><div><div class="cap">' + cap + '</div><h1>' + title + '</h1></div><button class="ic" data-act="settings" aria-label="設定">' + ICONS.set + '</button></div>';
  }
  function topBack(title, sub, act) {
    return '<div class="top"><button class="ic" data-act="' + act + '" aria-label="もどる">' + ICONS.back + '</button><div class="mid"><h1>' + title + '</h1><div class="cap">' + sub + '</div></div><div class="sp48"></div></div>';
  }
  function tabs(active) {
    var items = [['home', '今日', ICONS.today], ['cal', 'カレンダー', ICONS.cal], ['graph', 'グラフ', ICONS.graph], ['menu', 'メニュー', ICONS.menu]];
    return '<nav class="tabs" aria-label="メインメニュー">' + items.map(function (t) {
      return '<button class="tab' + (t[0] === active ? ' on' : '') + '" data-act="tab" data-v="' + t[0] + '"' + (t[0] === active ? ' aria-current="page"' : '') + '>' + t[2] + '<span>' + t[1] + '</span></button>';
    }).join('') + '</nav>';
  }
  function warnBar() { return storageOk ? '' : '<div class="warn">このブラウザでは、記録を保存できません。プライベートブラウズを使っていませんか？</div>'; }

  /* サウナのオン・オフ。筋トレ・休養の日数には数えない */
  function saunaBtn(on) {
    return '<button class="btn q' + (on ? ' on' : '') + '" data-act="sauna" aria-pressed="' + (on ? 'true' : 'false') + '">サウナ' + (on ? ' ✓' : '') + '</button>';
  }
  function viewHome() {
    var now = new Date(), k = dkey(now), log = data.logs[k];
    var goal = data.settings.weeklyGoal, cnt = weekDoneCount(now);
    var h = topbar('今日', (now.getMonth() + 1) + '月' + now.getDate() + '日（' + DOW[dowIdx(now)] + '）') + warnBar();
    if (goal) {
      var C = 2 * Math.PI * 84, pr = Math.min(cnt / goal, 1);
      h += '<div class="ringwrap"><div class="ring"><svg viewBox="0 0 208 208" width="208" height="208" role="img" aria-label="今週の実施日数は' + goal + '日中' + cnt + '日"><circle cx="104" cy="104" r="84" fill="none" stroke="#E4DED0" stroke-width="16"/><circle cx="104" cy="104" r="84" fill="none" stroke="#1F6B57" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + (C * pr).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 104 104)"/></svg><div class="in n"><div class="cap">今週</div><div class="big">' + cnt + '</div><div style="font-size:1.125rem;font-weight:700">/ ' + goal + '日</div></div></div></div>';
      h += '<div class="center" style="margin-top:10px"><div style="font-size:1.125rem;font-weight:700">' + (cnt >= goal ? '目標に届きました' : 'あと' + (goal - cnt) + '日で目標です') + '</div><div class="sub" style="font-size:.875rem">休んだ日も、きちんと記録されます</div></div>';
    } else {
      h += '<div class="nogoal n"><div class="cap">今週の実施</div><div><span class="big">' + cnt + '</span><span style="font-size:1.125rem;font-weight:700"> 日</span></div><div class="sub" style="font-size:.875rem;margin-top:4px">休んだ日も、きちんと記録されます</div></div>';
    }
    var status = log && log.type;
    if (status === 'rest') {
      h += '<div class="card"><div class="cap">今日</div><div style="font-size:1.375rem;font-weight:700;margin-top:2px">今日は休む日にしました</div><div class="sub" style="margin-top:2px">ゆっくり休んでください</div><div class="row" style="margin-top:14px"><button class="btn q" data-act="undoRest">やっぱり記録する</button>' + saunaBtn(log && log.sauna) + '</div></div>';
    } else {
      if (status === 'done') {
        h += '<div class="card"><div class="cap">今日</div><div style="font-size:1.375rem;font-weight:700;margin-top:2px">今日は記録しました</div><div class="sub" style="margin-top:2px">' + log.sessions.map(function (s) { return esc(s.menuName); }).join('、') + '</div></div>';
      }
      var r = todayRec(), empty = r.items.length === 0;
      h += '<div class="card"><div class="cap">' + (status === 'done' ? 'もう1つ記録する' : '今日のメニュー') + ' ・ ' + esc(r.menuName) + '</div>';
      h += '<div class="cap" style="margin-top:8px">メニューを選び直す</div><div class="menus">' + data.menus.map(function (m) {
        return '<button class="chip' + (m.id === r.menuId ? ' chg' : '') + '" data-act="pickMenu" data-v="' + m.id + '">' + esc(m.name) + '</button>';
      }).join('') + '<button class="chip' + (r.menuId === null ? ' chg' : '') + '" data-act="blankMenu">1から作る</button></div>';
      h += '</div>';
      h += '<div class="hint">数字は前回の値が入っています。変えたい所だけタップ</div>';
      h += recCards(r);
      h += '<div class="row" style="margin:16px 20px 0"><button class="btn p big" data-act="finishRecord"' + (empty ? ' disabled style="opacity:.5"' : '') + '>記録を完了する</button></div>';
      h += '<div class="row" style="margin:10px 20px 0">' + (status === 'done' ? '' : '<button class="btn q" data-act="rest">休む</button>') + saunaBtn(log && log.sauna) + '</div>';
    }
    var mood = log && log.mood;
    h += '<div class="card" style="padding:14px 10px 10px"><div class="cap" style="padding:0 10px 6px">今日の体調（あとからでもOK）</div>' + faceRow(mood || 0, 36) + '</div>';
    return h + tabs('home');
  }

  function exName(name) {
    if (!IMAGES[name]) return '<b>' + esc(name) + '</b>';
    return '<button class="exname" data-act="imgOpen" data-n="' + esc(name) + '" aria-label="' + esc(name) + 'の画像を見る"><b>' + esc(name) + '</b><span class="pic">画像</span></button>';
  }
  function chipHtml(i, f, ex) {
    var v = ex[f], txt = f === 'weight' ? fmt(v) + 'kg' : f === 'reps' ? v + '回' : f === 'minutes' ? fmtMin(v) : v + 'セット';
    var chg = ex.prev && ex.prev[f] !== v;
    return '<button class="chip n' + (chg ? ' chg' : '') + '" data-act="chip" data-i="' + i + '" data-f="' + f + '" aria-label="' + FIELDS[f].label + ' ' + txt + '。タップして変更">' + txt + '</button>';
  }
  /* 種目のカード（数字ボタン・画像・はずす）と、追加ボタン。記録画面と今日タブで共通 */
  function recCards(r) {
    var h = '';
    r.items.forEach(function (ex, i) {
      var note = '';
      if (ex.prev) {
        if (ex.useWeight && ex.prev.weight !== ex.weight) note = '前回 ' + fmt(ex.prev.weight) + 'kg から変更';
        else if (ex.prev.reps !== ex.reps || ex.prev.sets !== ex.sets || ex.prev.minutes !== ex.minutes) note = '前回から変更あり';
      }
      h += '<div class="excard"><div class="exhead"><div>' + exName(ex.name) + (note ? '<div class="note">' + note + '</div>' : '') + '</div><button class="x" data-act="removeEx" data-i="' + i + '" aria-label="' + esc(ex.name) + 'をはずす">×</button></div><div class="chips">' + (isTime(ex) ? chipHtml(i, 'minutes', ex) + chipHtml(i, 'reps', ex) + '</div></div>' : (ex.useWeight ? chipHtml(i, 'weight', ex) : '') + chipHtml(i, 'reps', ex) + chipHtml(i, 'sets', ex) + '</div><div style="margin-top:6px"><button class="link" data-act="toggleWeight" data-i="' + i + '">' + (ex.useWeight ? '重さを使わない' : '重さも記録する') + '</button></div></div>');
    });
    h += '<button class="add" data-act="addEx">＋ 種目を追加</button>';
    h += '<button class="add" data-act="addRun">＋ ランニングを追加</button>';
    return h;
  }
  function viewRecord() {
    var r = ui.record;
    var rd = parseKey(r.date), isPast = r.date !== dkey(new Date());
    var h = topBack(esc(r.menuName), ((isPast || r.editing) ? (rd.getMonth() + 1) + '/' + rd.getDate() + '（' + DOW[dowIdx(rd)] + '）・' : '') + (r.editing ? '修正・' : '') + r.items.length + '種目', 'recordBack');
    h += '<div style="height:12px"></div><div class="hint">' + (r.editing ? '数字は保存されている値です。変えたい所だけタップ' : '数字は前回の値が入っています。変えたい所だけタップ') + '</div>';
    h += recCards(r);
    h += '<div class="bar"><button class="btn p big" data-act="finishRecord"' + (r.items.length ? '' : ' disabled style="opacity:.5"') + '>' + (r.editing ? '変更を保存' : '記録を完了する') + '</button></div>';
    return h;
  }

  function viewFinish() {
    var f = ui.finish, goal = data.settings.weeklyGoal, fd = parseKey(f.date), isToday = f.date === dkey(new Date()), cnt = weekDoneCount(fd);
    var h = '<div class="top" style="justify-content:flex-end"><button class="ic" data-act="finishClose" aria-label="とじる">' + ICONS.x + '</button></div>';
    h += '<div style="padding:0 20px"><h1 style="font-size:2rem;line-height:1.25">おつかれさまでした</h1><div class="sub" style="margin-top:4px">' + (isToday ? '' : (fd.getMonth() + 1) + '/' + fd.getDate() + '（' + DOW[dowIdx(fd)] + '） ・ ') + esc(f.menuName) + ' ・ ' + f.count + '種目を記録しました</div></div>';
    h += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><div class="cap">' + (isToday ? '今週の実施' : 'この週の実施') + '</div><div class="n"><span style="font-size:2.25rem;font-weight:700">' + cnt + '</span><span style="font-size:1.125rem;font-weight:700">' + (goal ? ' / ' + goal + '日' : ' 日') + '</span></div></div>' + (goal && cnt >= goal ? '<div class="note" style="font-size:.9375rem">目標に届きました</div>' : '') + '</div>';
    if (goal) { h += '<div class="segbar">'; for (var i = 0; i < goal; i++) h += '<i' + (i < cnt ? ' class="on"' : '') + '></i>'; h += '</div>'; }
    h += '</div>';
    f.pbs.forEach(function (p) { h += '<div class="pb">自己ベスト更新　' + esc(p.name) + ' ' + fmt(p.weight) + 'kg</div>'; });
    h += '<div class="card" style="padding:14px 10px"><div class="cap" style="padding:0 10px 6px">今日の体調</div>' + faceRow(f.mood || 0, 40) + '<div style="margin:8px 10px 0"><label class="cap" for="memo">メモ（任意）</label><textarea id="memo" class="field" maxlength="500" placeholder="例：肩が少し重かった">' + esc(f.memo) + '</textarea></div></div>';
    h += '<div class="center" style="margin-top:6px"><button class="link" data-act="finishSkip">体調は入れずに終わる</button></div>';
    h += '<div class="bar"><button class="btn p big" data-act="finishSave">保存して終わる</button></div>';
    return h;
  }

  function viewCal() {
    var now = new Date(), c = ui.cal;
    if (!c) { c = ui.cal = { y: now.getFullYear(), m: now.getMonth(), sel: dkey(now) }; }
    var goal = data.settings.weeklyGoal, todayK = dkey(now);
    var first = new Date(c.y, c.m, 1), lead = dowIdx(first), days = new Date(c.y, c.m + 1, 0).getDate();
    var done = 0, rest = 0, d;
    for (d = 1; d <= days; d++) { var lg = data.logs[dkey(new Date(c.y, c.m, d))]; if (lg) { if (lg.type === 'done') done++; else if (lg.type === 'rest') rest++; } }
    var isCurMonth = c.y === now.getFullYear() && c.m === now.getMonth();
    var h = topbar('カレンダー', '記録の振り返り');
    h += '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 20px 0"><button class="ic" data-act="calMove" data-v="-1" aria-label="前の月">' + ICONS.back + '</button><div style="font-size:1.375rem;font-weight:700">' + c.y + '年' + (c.m + 1) + '月</div><button class="ic" data-act="calMove" data-v="1" aria-label="次の月"' + (isCurMonth ? ' disabled style="opacity:.35"' : '') + '>' + ICONS.fwd + '</button></div>';
    h += '<div class="stat"><div class="card n"><span style="font-size:.875rem;font-weight:700;color:var(--g)">実施</span><span><b>' + done + '</b> 日</span></div><div class="card n"><span style="font-size:.875rem;font-weight:700;color:var(--bl)">休養</span><span><b>' + rest + '</b> 日</span></div></div>';
    h += '<div style="padding:12px 20px 0"><div class="grid">' + DOW.concat(['週']).map(function (x) { return '<div class="h">' + x + '</div>'; }).join('') + '</div>';
    var cells = lead + days, rows = Math.ceil(cells / 7), w, i;
    for (w = 0; w < rows; w++) {
      var wkStart = new Date(c.y, c.m, 1 - lead + w * 7), cur = dkey(weekStart(now)) === dkey(wkStart);
      h += '<div class="week' + (cur ? ' cur' : '') + '">';
      var wkDone = 0, anyPast = false;
      for (i = 0; i < 7; i++) {
        var dt = addDays(wkStart, i), k = dkey(dt), inMonth = dt.getMonth() === c.m, lg2 = data.logs[k];
        if (lg2 && lg2.type === 'done') wkDone++;
        if (k <= todayK) anyPast = true;
        if (!inMonth) { h += '<div></div>'; continue; }
        var cls = 'cell' + (lg2 && lg2.type === 'done' ? ' done' : lg2 && lg2.type === 'rest' ? ' rest' : '') + (dayFull(lg2) ? ' full' : '') + (lg2 && lg2.sauna ? ' sauna' : '') + (k > todayK ? ' future' : '') + (k === todayK ? ' today' : '') + (k === c.sel ? ' sel' : '');
        h += '<button class="' + cls + ' n" data-act="day" data-k="' + k + '" aria-label="' + (c.m + 1) + '月' + dt.getDate() + '日' + (lg2 && lg2.type === 'done' ? ' 実施' : lg2 && lg2.type === 'rest' ? ' 休養' : '') + (dayFull(lg2) ? '、全種目達成' : '') + (lg2 && lg2.sauna ? '、サウナ' : '') + '"><span>' + dt.getDate() + '</span></button>';
      }
      if (goal && anyPast) {
        var ok = wkDone >= goal;
        h += '<div class="badge n' + (ok ? ' ok' : '') + '">' + (ok ? ICONS.check : '<span style="height:16px"></span>') + wkDone + '/' + goal + '</div>';
      } else { h += '<div></div>'; }
      h += '</div>';
    }
    h += '<div class="legend" style="margin-top:10px;padding-left:4px;flex-wrap:wrap;row-gap:6px"><span><i style="background:var(--g)"></i>実施</span><span><i style="background:var(--bls);border:2.5px solid var(--bl)"></i>休養</span><span><i style="border:2px dashed var(--g)"></i>今日</span><span><i class="fl">✓</i>全種目</span><span><i style="background:var(--bl)"></i>サウナ</span></div></div>';
    var sl = data.logs[c.sel], sd = parseKey(c.sel);
    h += '<div class="card"><div style="font-size:1.0625rem;font-weight:700">' + (sd.getMonth() + 1) + '/' + sd.getDate() + '（' + DOW[dowIdx(sd)] + '）</div>';
    if (sl && (sl.type || sl.mood || sl.sauna)) {
      if (sl.type === 'rest') h += '<div class="sub" style="margin-top:2px">休養</div><div style="margin-top:6px"><button class="chip" data-act="undoRestDay" data-k="' + c.sel + '">休養を取り消す</button></div>';
      if (sl.sauna) h += '<div class="sub" style="margin-top:2px">サウナ</div>';
      (sl.sessions || []).forEach(function (s, si) {
        var ach = typeof s.planned === 'number' && s.planned > 0
          ? (s.got === s.planned ? '<div class="note">全種目できました（' + s.got + '/' + s.planned + '）</div>' : '<div class="sub" style="font-size:.8125rem">' + s.planned + '種目中' + s.got + '種目</div>') : '';
        h += '<div style="margin-top:8px"><b>' + esc(s.menuName) + '</b>' + ach + '<div class="sub n">' + s.items.map(function (it) { return esc(it.name) + ' ' + summary(it); }).join('<br>') + '</div><div class="row" style="margin-top:6px"><button class="chip" data-act="editSession" data-k="' + c.sel + '" data-i="' + si + '" aria-label="' + esc(s.menuName) + 'を直す">直す</button><button class="chip" data-act="deleteSession" data-k="' + c.sel + '" data-i="' + si + '" aria-label="' + esc(s.menuName) + 'を消す">消す</button></div></div>';
      });
      if (sl.mood) h += '<div style="display:flex;align-items:center;gap:10px;margin-top:10px">' + face(sl.mood, 32) + '<span class="sub">体調 ' + MOODS[sl.mood] + '</span></div>';
      if (sl.memo) h += '<div style="margin-top:8px;font-size:.9375rem;line-height:1.5">' + esc(sl.memo) + '</div>';
    } else {
      h += '<div class="sub" style="margin-top:2px">' + (c.sel > todayK ? 'まだ先の日です' : '記録はありません') + '</div>';
    }
    if (c.sel < todayK) { /* 過去の日は、メニューを選んで記録できる（今日は「今日」タブから） */
      var dw = dowIdx(sd), ms = data.menus.slice().sort(function (a, b) { return (b.days.indexOf(dw) >= 0) - (a.days.indexOf(dw) >= 0); });
      h += '<div class="cap" style="margin-top:14px">' + (sl && sl.type === 'done' ? 'もう1つ記録する' : 'この日を記録する') + '</div><div class="menus">' + ms.map(function (m) {
        return '<button class="chip' + (m.days.indexOf(dw) >= 0 ? ' chg' : '') + '" data-act="recordPast" data-v="' + m.id + '" data-k="' + c.sel + '">' + esc(m.name) + '</button>';
      }).join('') + '</div>';
    }
    return h + '</div>' + tabs('cal');
  }

  /* ---------- グラフ（種目の伸び） ---------- */
  var METRIC = { weight: { label: '重さ', unit: 'kg' }, reps: { label: '回数', unit: '回' }, minutes: { label: '時間', unit: '分' } };
  var RANGES = [['m1', '1か月', 30], ['m3', '3か月', 90], ['all', 'すべて', 0]];
  function fdate(k) { var d = parseKey(k); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + DOW[dowIdx(d)] + '）'; }
  function fmtVal(m, v) { return m === 'minutes' ? fmtMin(v) : fmt(v) + METRIC[m].unit; }
  /* その種目で見られる指標（時間・重さは、使った記録があるときだけ） */
  function metricsOf(name) {
    var w = false, t = false, m = [];
    Object.keys(data.logs).forEach(function (k) {
      (data.logs[k].sessions || []).forEach(function (s) {
        s.items.forEach(function (it) { if (it.name === name) { if (isTime(it)) t = true; else if (usesWeight(it)) w = true; } });
      });
    });
    if (t) m.push('minutes');
    if (w) m.push('weight');
    m.push('reps');
    return m;
  }
  /* 種目の値を日付順に取り出す。同じ日に複数あれば、その日の最大 */
  function seriesOf(name, metric) {
    var days = {};
    Object.keys(data.logs).sort().forEach(function (k) {
      (data.logs[k].sessions || []).forEach(function (s) {
        s.items.forEach(function (it) {
          if (it.name !== name) return;
          var v;
          if (metric === 'weight') { if (!usesWeight(it)) return; v = it.weight; }
          else if (metric === 'minutes') { if (!isTime(it)) return; v = it.minutes; }
          else v = it.reps;
          if (days[k] === undefined || v > days[k]) days[k] = v;
        });
      });
    });
    return Object.keys(days).sort().map(function (k) { return { k: k, v: days[k] }; });
  }
  /* 記録のある種目を、最後に記録した順に */
  function exerciseNames() {
    var seen = Object.create(null), out = [];
    Object.keys(data.logs).sort().reverse().forEach(function (k) {
      (data.logs[k].sessions || []).slice().reverse().forEach(function (s) {
        s.items.forEach(function (it) { if (!seen[it.name]) { seen[it.name] = true; out.push(it.name); } });
      });
    });
    return out;
  }
  function diffText(m, pts) {
    if (pts.length < 2) return '記録 1回';
    var d = Math.round((pts[pts.length - 1].v - pts[pts.length - 2].v) * 100) / 100;
    return d === 0 ? '前回と同じ' : '前回比 ' + (d > 0 ? '+' : '−') + (m === 'minutes' ? fmtMin(Math.abs(d)) : fmt(Math.abs(d)) + METRIC[m].unit);
  }
  function sparkSvg(pts) {
    var p = pts.slice(-8);
    if (p.length < 2) return '<span class="spk"></span>';
    var vs = p.map(function (x) { return x.v; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), d = '', x = 0, y = 0, i;
    for (i = 0; i < p.length; i++) {
      x = 6 + 76 * i / (p.length - 1);
      y = hi === lo ? 16 : 26 - 20 * (p[i].v - lo) / (hi - lo);
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return '<svg class="spk" viewBox="0 0 88 32" aria-hidden="true"><path d="' + d + '"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4"/></svg>';
  }
  function niceTicks(lo, hi) {
    var lo0 = lo;
    if (hi === lo) { lo -= 1; hi += 1; }
    var raw = (hi - lo) / 3, pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / pow;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
    var start = Math.floor(lo / step) * step, end = Math.ceil(hi / step) * step, t = [], i;
    if (lo0 >= 0 && start < 0) start = 0;
    for (i = 0; start + i * step <= end + 1e-9 && i < 10; i++) t.push(Math.round((start + i * step) * 100) / 100);
    return t;
  }
  function lineChartSvg(pts, m, sel) {
    var W = 340, H = 220, L = 44, R = 22, T = 28, B = 34, pw = W - L - R, ph = H - T - B;
    var ticks = niceTicks(Math.min.apply(null, pts.map(function (p) { return p.v; })), Math.max.apply(null, pts.map(function (p) { return p.v; })));
    var lo = ticks[0], hi = ticks[ticks.length - 1];
    var t0 = parseKey(pts[0].k).getTime(), t1 = parseKey(pts[pts.length - 1].k).getTime();
    function X(p) { return t1 === t0 ? L + pw / 2 : L + pw * (parseKey(p.k).getTime() - t0) / (t1 - t0); }
    function Y(v) { return T + ph - ph * (v - lo) / (hi - lo); }
    var last = pts[pts.length - 1];
    var s = '<svg class="gchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(METRIC[m].label) + 'の推移の折れ線グラフ。最新は' + esc(fmtVal(m, last.v)) + '。下に一覧表もあります">';
    ticks.forEach(function (t) {
      s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/><text class="n" x="' + (L - 8) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + fmt(t) + '</text>';
    });
    if (pts.length > 1) s += '<path class="ln" d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join('') + '"/>';
    if (sel !== null && pts[sel]) s += '<circle class="selring" cx="' + X(pts[sel]).toFixed(1) + '" cy="' + Y(pts[sel].v).toFixed(1) + '" r="10"/>';
    pts.forEach(function (p) { s += '<circle class="pt" cx="' + X(p).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="5"/>'; });
    s += '<text class="lbl n" x="' + X(last).toFixed(1) + '" y="' + (Y(last.v) - 12).toFixed(1) + '" text-anchor="' + (X(last) > W - 56 ? 'end' : 'middle') + '">' + esc(fmtVal(m, last.v)) + '</text>';
    s += '<text x="' + (pts.length > 1 ? L : L + pw / 2) + '" y="' + (H - 10) + '" text-anchor="' + (pts.length > 1 ? 'start' : 'middle') + '">' + esc((parseKey(pts[0].k).getMonth() + 1) + '/' + parseKey(pts[0].k).getDate()) + '</text>';
    if (pts.length > 1) s += '<text x="' + (W - R) + '" y="' + (H - 10) + '" text-anchor="end">' + esc((parseKey(last.k).getMonth() + 1) + '/' + parseKey(last.k).getDate()) + '</text>';
    pts.forEach(function (p, i) {
      s += '<circle class="hit" cx="' + X(p).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="22" data-act="graphPoint" data-v="' + i + '" role="button" tabindex="0" aria-label="' + esc(fdate(p.k) + ' ' + fmtVal(m, p.v)) + '"/>';
    });
    return s + '</svg>';
  }
  /* ---------- グラフ（週の実施日数） ---------- */
  function graphSwitch() {
    return '<div style="padding:12px 20px 0"><div class="seg">' + [['ex', '種目の伸び'], ['week', '週の実施日数']].map(function (x) {
      return '<button data-act="graphTab" data-v="' + x[0] + '" class="' + (ui.graph.tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div></div>';
  }
  /* 直近8週（今週を含む）の実施日数。月曜はじまり */
  function weeklyCounts() {
    var ws = weekStart(new Date()), out = [], i, st;
    for (i = 7; i >= 0; i--) { st = addDays(ws, -7 * i); out.push({ k: dkey(st), v: weekDoneCount(st) }); }
    return out;
  }
  function weekLabel(k) {
    var a = parseKey(k), b = addDays(a, 6);
    return (a.getMonth() + 1) + '/' + a.getDate() + '〜' + (b.getMonth() + 1) + '/' + b.getDate();
  }
  function barPath(x, y, w, h) {
    var r = Math.min(4, h), f = function (n) { return n.toFixed(1); };
    return 'M' + f(x) + ' ' + f(y + h) + 'V' + f(y + r) + 'Q' + f(x) + ' ' + f(y) + ' ' + f(x + r) + ' ' + f(y) + 'H' + f(x + w - r) + 'Q' + f(x + w) + ' ' + f(y) + ' ' + f(x + w) + ' ' + f(y + r) + 'V' + f(y + h) + 'Z';
  }
  function weekBarsSvg(ws, goal, sel) {
    var W = 340, H = 220, L = 36, R = goal ? 64 : 22, T = 28, B = 34, pw = W - L - R, ph = H - T - B, n = ws.length;
    var max = Math.max(goal || 0, 3, Math.max.apply(null, ws.map(function (x) { return x.v; })));
    var step = max <= 4 ? 1 : 2, top = Math.ceil(max / step) * step, slot = pw / n, bw = Math.min(24, Math.floor(slot - 8)), t, i;
    function Y(v) { return T + ph - ph * v / top; }
    var cur = ws[n - 1];
    var s = '<svg class="gchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="直近8週の実施日数の棒グラフ。今週は' + cur.v + '日' + (goal ? '、目標は' + goal + '日' : '') + '。下に一覧表もあります">';
    if (sel !== null && ws[sel]) s += '<rect class="selband" x="' + (L + slot * sel).toFixed(1) + '" y="' + T + '" width="' + slot.toFixed(1) + '" height="' + ph + '" rx="6"/>';
    for (t = 0; t <= top; t += step) s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/><text class="n" x="' + (L - 8) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + t + '</text>';
    ws.forEach(function (w, i) {
      if (w.v > 0) s += '<path class="wbar" d="' + barPath(L + slot * i + (slot - bw) / 2, Y(w.v), bw, Y(0) - Y(w.v)) + '"/>';
    });
    if (goal) s += '<line class="goal" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(goal).toFixed(1) + '" y2="' + Y(goal).toFixed(1) + '"/><text x="' + (W - R + 6) + '" y="' + (Y(goal) + 4).toFixed(1) + '" text-anchor="start">目標 ' + goal + '日</text>';
    if (cur.v > 0) s += '<text class="lbl n" x="' + (L + slot * (n - 1) + slot / 2).toFixed(1) + '" y="' + (Y(cur.v) - 6).toFixed(1) + '" text-anchor="middle">' + cur.v + '日</text>';
    ws.forEach(function (w, i) {
      if ((n - 1 - i) % 2) return;
      var d = parseKey(w.k);
      s += '<text x="' + (L + slot * i + slot / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + (i === n - 1 ? '今週' : (d.getMonth() + 1) + '/' + d.getDate()) + '</text>';
    });
    ws.forEach(function (w, i) {
      s += '<rect class="hit" x="' + (L + slot * i).toFixed(1) + '" y="' + T + '" width="' + slot.toFixed(1) + '" height="' + ph + '" data-act="graphPoint" data-v="' + i + '" role="button" tabindex="0" aria-label="' + esc(weekLabel(w.k) + ' ' + w.v + '日') + '"/>';
    });
    return s + '</svg>';
  }
  function viewGraphWeek(h) {
    var g = ui.graph, goal = data.settings.weeklyGoal, ws = weeklyCounts(), n = ws.length;
    var any = Object.keys(data.logs).some(function (k) { return data.logs[k].type === 'done'; });
    if (!any) return h + '<div class="card"><div style="font-size:1.125rem;font-weight:700">まだ実施の記録がありません</div><div class="sub" style="margin-top:6px">記録すると、週ごとの実施日数がここに出ます。</div></div>' + tabs('graph');
    var si = g.sel !== null && g.sel < n ? g.sel : null, cur = ws[si === null ? n - 1 : si];
    h += '<div class="card" style="padding:14px 12px">';
    if (goal) {
      var hit = ws.filter(function (w) { return w.v >= goal; }).length;
      h += '<div style="padding:0 8px 10px"><div class="cap">目標に届いた週</div><div class="n" style="font-size:1.5rem;font-weight:700">' + hit + ' / ' + n + '週</div></div>';
    }
    h += '<div style="padding:0 8px 6px"><div class="cap">' + (si === null ? '今週' : '選んだ週') + '</div><div class="n" style="font-size:1.25rem;font-weight:700">' + esc(weekLabel(cur.k)) + '　' + cur.v + '日</div></div>';
    h += weekBarsSvg(ws, goal, si);
    if (!goal) h += '<div class="sub" style="padding:0 8px;font-size:.875rem">週の目標を決めると、目標の線が出ます（右上の設定から）</div>';
    h += '</div><div class="center" style="margin-top:6px"><button class="link" data-act="graphTable">' + (g.table ? '表をとじる' : '一覧で見る') + '</button></div>';
    if (g.table) {
      h += '<div class="card" style="padding:6px 20px"><div class="list">' + ws.slice().reverse().map(function (w) {
        return '<div><span class="n">' + esc(weekLabel(w.k)) + (goal && w.v >= goal ? '<span class="sub">　目標に届きました</span>' : '') + '</span><b class="n">' + w.v + '日</b></div>';
      }).join('') + '</div></div>';
    }
    return h + tabs('graph');
  }

  function viewGraph() {
    var names = exerciseNames(), h = topbar('グラフ', '伸びを見る') + warnBar() + graphSwitch();
    if (ui.graph.tab === 'week') return viewGraphWeek(h);
    if (!names.length) {
      return h + '<div class="card"><div style="font-size:1.125rem;font-weight:700">まだ記録がありません</div><div class="sub" style="margin-top:6px">記録すると、種目ごとの推移がここに出ます。</div></div>' + tabs('graph');
    }
    h += '<div class="card" style="padding:6px 20px">';
    names.forEach(function (name) {
      var m = metricsOf(name)[0], pts = seriesOf(name, m), last = pts[pts.length - 1];
      h += '<button class="grow" data-act="graphOpen" data-n="' + esc(name) + '"><div class="nm"><b>' + esc(name) + '</b><div class="sub n" style="font-size:.875rem">' + diffText(m, pts) + '</div></div>' + sparkSvg(pts) + '<div class="val n">' + esc(fmtVal(m, last.v)) + '</div></button>';
    });
    return h + '</div><div class="sub center" style="margin-top:12px;font-size:.875rem">種目をタップすると、推移が見られます</div>' + tabs('graph');
  }
  function viewGraphDetail() {
    var g = ui.graph, name = g.name, ms = metricsOf(name);
    if (ms.indexOf(g.metric) < 0) g.metric = ms[0];
    var m = g.metric, all = seriesOf(name, m), r = RANGES.filter(function (x) { return x[0] === g.range; })[0] || RANGES[1], pts = all;
    if (r[2]) { var from = dkey(addDays(new Date(), -r[2])); pts = all.filter(function (p) { return p.k >= from; }); }
    var h = topBack(esc(name), '推移', 'graphBack');
    if (ms.length > 1) h += '<div style="padding:12px 20px 0"><div class="seg">' + ms.map(function (x) { return '<button data-act="graphMetric" data-v="' + x + '" class="' + (x === m ? 'on' : '') + '">' + METRIC[x].label + '</button>'; }).join('') + '</div></div>';
    h += '<div style="padding:' + (ms.length > 1 ? '8' : '12') + 'px 20px 0"><div class="seg">' + RANGES.map(function (x) { return '<button data-act="graphRange" data-v="' + x[0] + '" class="' + (x[0] === r[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
    h += '<div class="card" style="padding:14px 12px">';
    if (!pts.length) {
      h += '<div class="sub" style="padding:8px">この期間の記録はありません</div></div>';
    } else {
      var si = g.sel !== null && g.sel < pts.length ? g.sel : null, cur = pts[si === null ? pts.length - 1 : si];
      h += '<div style="padding:0 8px 6px"><div class="cap">' + (si === null ? '最新' : '選んだ日') + '</div><div class="n" style="font-size:1.25rem;font-weight:700">' + esc(fdate(cur.k)) + '　' + esc(fmtVal(m, cur.v)) + '</div></div>';
      h += lineChartSvg(pts, m, si);
      if (pts.length === 1) h += '<div class="sub" style="padding:0 8px;font-size:.875rem">記録が1回です。続けると、推移が見えます</div>';
      h += '</div>';
      h += '<div class="center" style="margin-top:6px"><button class="link" data-act="graphTable">' + (g.table ? '表をとじる' : '一覧で見る') + '</button></div>';
      if (g.table) {
        h += '<div class="card" style="padding:6px 20px"><div class="list">' + pts.slice().reverse().map(function (p) { return '<div><span class="n">' + esc(fdate(p.k)) + '</span><b class="n">' + esc(fmtVal(m, p.v)) + '</b></div>'; }).join('') + '</div></div>';
      }
    }
    return h + tabs('graph');
  }

  function sheetHtml() {
    if (ui.add) {
      return '<div class="scrim" data-act="addCancel"><div class="sheet" role="dialog" aria-label="種目を追加" data-stop="1"><div class="grab"></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><div class="cap" style="font-size:.9375rem">種目を追加</div><button class="link" data-act="addCancel">やめる</button></div>' +
        '<input id="addname" class="direct" type="text" maxlength="30" autocomplete="off" value="' + esc(ui.add.text) + '" placeholder="種目の名前を入れる（例：スクワット）" aria-label="種目の名前">' +
        '<div id="addsug">' + sugHtml(ui.add.text) + '</div>' +
        '<button class="btn p big" style="margin-top:14px" data-act="addOk">決定</button></div></div>';
    }
    if (ui.img && IMAGES[ui.img]) {
      return '<div class="scrim" data-act="imgClose"><div class="sheet" role="dialog" aria-label="' + esc(ui.img) + 'の画像" data-stop="1"><div class="grab"></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><div class="cap" style="font-size:.9375rem">' + esc(ui.img) + '</div><button class="link" data-act="imgClose">とじる</button></div>' +
        '<img class="eximg" src="' + IMAGES[ui.img] + '" alt="' + esc(ui.img) + 'のやり方の画像"></div></div>';
    }
    if (ui.settings) {
      var s = data.settings, g = s.weeklyGoal;
      return '<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-label="設定" data-stop="1"><div class="grab"></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><div class="cap" style="font-size:.9375rem">設定</div><button class="link" data-act="closeSheet">とじる</button></div>' +
        '<div class="cap" style="margin-top:8px">文字の大きさ</div><div class="seg">' + [['標準', 1], ['大', 1.15], ['特大', 1.3]].map(function (o) { return '<button data-act="scale" data-v="' + o[1] + '" class="' + (s.textScale === o[1] ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div>' +
        '<div class="cap" style="margin-top:18px">週の目標日数（月曜はじまり）</div>' +
        (g ? '<div class="stepper"><button data-act="goal" data-v="-1" aria-label="減らす">−</button><div class="n"><b>' + g + '</b><span style="font-size:1.125rem;font-weight:700"> 日</span></div><button class="f" data-act="goal" data-v="1" aria-label="増やす">＋</button></div><div class="center"><button class="link" data-act="goalNone">目標を決めない</button></div>' :
          '<div class="center sub" style="margin-top:8px">いまは決めていません</div><div class="center"><button class="link" data-act="goalSet">目標を決める</button></div>') +
        '<div class="sub center" style="font-size:.8125rem">休養日は、目標の日数に数えません</div>' +
        '<div class="cap" style="margin-top:18px">バックアップ</div>' +
        '<div class="sub" style="font-size:.875rem;line-height:1.5;margin-top:4px">記録は、このスマホの中だけに保存されています。ときどき書き出しておくと安心です。</div>' +
        '<div class="row" style="margin-top:10px"><button class="btn p" data-act="export">書き出す</button><button class="btn" data-act="importPick">読み込む</button></div>' +
        '<div class="sub" style="font-size:.8125rem;margin-top:8px">最後の書き出し：' + (s.lastBackup ? (parseKey(s.lastBackup).getMonth() + 1) + '/' + parseKey(s.lastBackup).getDate() : 'まだありません') + '</div>' +
        (ui.msg ? '<div class="msg" role="status">' + esc(ui.msg) + '</div>' : '') +
        '</div></div>';
    }
    if (ui.sheet) {
      var sh = ui.sheet, F = FIELDS[sh.f], ex = curItems()[sh.i], sec = sh.unit === 'sec';
      return '<div class="scrim" data-act="sheetBg"><div class="sheet" role="dialog" aria-label="' + esc(ex.name) + ' ' + F.label + '" data-stop="1"><div class="grab"></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><div class="cap" style="font-size:.9375rem">' + esc(ex.name) + ' ・ ' + F.label + '</div><button class="link" data-act="sheetReset">元にもどす</button></div>' +
        '<div class="val n"><b>' + (sec ? Math.round(sh.value * 60) : fmt(sh.value)) + '</b><span> ' + (sec ? '秒' : F.unit) + '</span></div>' +
        '<div class="center sub" style="font-size:.875rem">' + (ui.menuEdit ? '元の値 ' : '前回 ') + (ex.prev ? (sh.f === 'minutes' ? fmtMin(ex.prev.minutes) : fmt(ex.prev[sh.f]) + F.unit) : 'なし') + '</div>' +
        (sh.f === 'minutes' ? '<div class="seg" role="group" aria-label="入力する単位"><button data-act="sheetUnit" data-v="min" class="' + (sec ? '' : 'on') + '">分</button><button data-act="sheetUnit" data-v="sec" class="' + (sec ? 'on' : '') + '">秒</button></div>' : '') +
        '<div class="quick n">' + (sec ? [-30, -10, 10, 30] : F.quick).map(function (q) { return '<button class="' + (q > 0 ? 'pl' : '') + '" data-act="quick" data-v="' + q + '">' + (q > 0 ? '+' : '−') + fmt(Math.abs(q)) + '</button>'; }).join('') + '</div>' +
        '<input id="direct" class="direct n" type="number" inputmode="decimal" min="0" max="' + F.max + '" step="any" placeholder="数字をじかに入力する" aria-label="数字をじかに入力する">' +
        '<button class="btn p big" style="margin-top:14px" data-act="sheetOk">決定</button></div></div>';
    }
    return '';
  }

  /* ---------- メニュー（保存・編集） ---------- */
  var CANDIDATES = ['ベンチプレス', 'スクワット', 'デッドリフト', 'ラットプルダウン', 'ショルダープレス', 'レッグプレス', 'ダンベルカール', '腹筋', '背筋', 'プランク'];
  function exSave(ex) { /* 保存する形（編集用の印を除く） */
    var o = { name: ex.name, weight: ex.weight, reps: ex.reps, sets: ex.sets, useWeight: !!ex.useWeight };
    if (isTime(ex)) { o.kind = 'time'; o.minutes = ex.minutes; }
    return o;
  }
  function menuSnap(m) { return JSON.stringify({ n: m.name.trim(), d: m.days.slice().sort(), e: m.exercises.map(exSave) }); }
  function menuDirty() { return ui.menuEdit.orig !== menuSnap(ui.menuEdit); }
  function menuAddItem(name, def) {
    var last = lastValues(name), p = last || def;
    ui.menuEdit.exercises.push({ name: name, weight: p.weight, reps: p.reps, sets: p.sets, useWeight: p.useWeight, kind: p.kind, minutes: p.minutes, prev: null });
  }
  function viewMenu() {
    var di = dowIdx(new Date()), h = topbar('メニュー', 'メニューをつくる') + warnBar();
    h += '<div class="card" style="padding:6px 20px"><div class="cap" style="padding:10px 0 2px">曜日ごとの割り当て</div><div class="list">' + DOW.map(function (d, i) {
      var ms = data.menus.filter(function (m) { return m.days.indexOf(i) >= 0; }).map(function (m) { return esc(m.name); }).join('、');
      return '<div><b' + (i === di ? ' style="color:var(--g)"' : '') + '>' + d + (i === di ? '（今日）' : '') + '</b><span' + (ms ? '' : ' class="sub"') + '>' + (ms || '—') + '</span></div>';
    }).join('') + '</div></div>';
    h += '<button class="add" style="margin-top:16px" data-act="menuNew">＋ メニューをつくる</button>';
    data.menus.forEach(function (m) {
      var days = m.days.slice().sort().map(function (d) { return DOW[d]; }).join('・');
      h += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="min-width:0"><div style="font-size:1.125rem;font-weight:700">' + esc(m.name) + '</div><div class="sub">' + (days || '曜日は決めていません') + '</div></div><button class="chip" data-act="menuEdit" data-id="' + esc(m.id) + '" aria-label="' + esc(m.name) + 'を編集する">編集</button></div>';
      h += '<div class="list" style="margin-top:6px">' + m.exercises.map(function (ex) { return '<div><b>' + esc(ex.name) + '</b><span class="n sub" style="font-size:.875rem;white-space:nowrap">' + summary(ex) + '</span></div>'; }).join('') + '</div></div>';
    });
    return h + tabs('menu');
  }
  function viewMenuEdit() {
    var m = ui.menuEdit, ok = m.name.trim() && m.exercises.length;
    var h = topBack(m.id ? 'メニューを直す' : 'メニューをつくる', m.exercises.length + '種目', 'menuBack');
    h += '<div class="card" style="margin-top:12px"><label class="cap" for="mename">メニューの名前</label><input id="mename" class="direct" style="margin-top:6px;text-align:left" type="text" maxlength="30" value="' + esc(m.name) + '" placeholder="例：上半身">';
    h += '<div class="cap" style="margin-top:14px">曜日（いくつでも選べます）</div><div class="days" style="margin-top:6px">' + DOW.map(function (d, i) {
      var on = m.days.indexOf(i) >= 0;
      return '<button class="chip' + (on ? ' chg' : '') + '" data-act="meDay" data-v="' + i + '" aria-pressed="' + on + '">' + d + '</button>';
    }).join('') + '</div></div>';
    h += '<div class="cap" style="margin:18px 20px 8px">種目（数字は、記録のときの最初の値になります）</div>';
    m.exercises.forEach(function (ex, i) {
      h += '<div class="excard"><div class="exhead"><div>' + exName(ex.name) + '</div><div class="mvs">' +
        '<button class="x" data-act="meMove" data-i="' + i + '" data-v="-1" aria-label="' + esc(ex.name) + 'を上へ"' + (i === 0 ? ' disabled style="opacity:.3"' : '') + '>↑</button>' +
        '<button class="x" data-act="meMove" data-i="' + i + '" data-v="1" aria-label="' + esc(ex.name) + 'を下へ"' + (i === m.exercises.length - 1 ? ' disabled style="opacity:.3"' : '') + '>↓</button>' +
        '<button class="x" data-act="meRemove" data-i="' + i + '" aria-label="' + esc(ex.name) + 'をはずす">×</button></div></div><div class="chips">' +
        (isTime(ex) ? chipHtml(i, 'minutes', ex) + chipHtml(i, 'reps', ex) + '</div></div>' : (ex.useWeight ? chipHtml(i, 'weight', ex) : '') + chipHtml(i, 'reps', ex) + chipHtml(i, 'sets', ex) + '</div><div style="margin-top:6px"><button class="link" data-act="toggleWeight" data-i="' + i + '">' + (ex.useWeight ? '重さを使わない' : '重さも記録する') + '</button></div></div>');
    });
    if (!m.exercises.length) h += '<div class="sub" style="margin:0 20px 12px">種目がありません。下の候補から追加してください</div>';
    h += '<div class="card" style="margin-top:4px"><div class="cap">種目を追加する</div><div class="menus">' +
      CANDIDATES.map(function (n) { return '<button class="chip" data-act="meAddCand" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') +
      '<button class="chip" data-act="meAddRun">ランニング</button><button class="chip" data-act="meAddFree">その他（名前を入れる）</button></div></div>';
    if (m.id) {
      h += data.menus.length > 1
        ? '<div class="center" style="margin-top:10px"><button class="link red" data-act="menuDelete">このメニューを消す</button></div>'
        : '<div class="center sub" style="margin-top:10px;font-size:.875rem">メニューが1つだけのときは、消せません</div>';
    }
    return h + '<div class="bar"><button class="btn p big" data-act="menuSave"' + (ok ? '' : ' disabled style="opacity:.5"') + '>保存</button></div>';
  }

  function render() {
    var y = window.scrollY || 0, app = document.getElementById('app'), body;
    if (ui.view === 'record') body = viewRecord();
    else if (ui.view === 'finish') body = viewFinish();
    else if (ui.view === 'cal') body = viewCal();
    else if (ui.view === 'graph') body = ui.graph.name ? viewGraphDetail() : viewGraph();
    else if (ui.view === 'menu') body = ui.menuEdit ? viewMenuEdit() : viewMenu();
    else body = viewHome();
    app.innerHTML = body + sheetHtml();
    if (ui.add && ui.add.focus) { ui.add.focus = false; var af = document.getElementById('addname'); if (af && af.focus) af.focus(); }
    document.documentElement.style.setProperty('--scale', String(data.settings.textScale || 1));
    window.scrollTo(0, y);
  }

  /* ---------- 操作 ---------- */
  function startRecord(menu, date) {
    if (!menu) return;
    ui.record = buildRecord(menu, date);
    ui.view = 'record';
    window.scrollTo(0, 0);
  }
  /* 記録に残す形の種目一覧 */
  function saveItems(items) {
    return items.map(function (it) { var o = { name: it.name, weight: it.weight, reps: it.reps, sets: it.sets, useWeight: !!it.useWeight }; if (isTime(it)) { o.kind = 'time'; o.minutes = it.minutes; } return o; });
  }
  /* 何も残っていない日の記録を消す */
  function dropIfEmpty(k) {
    var l = data.logs[k];
    if (l && !l.type && !l.mood && !l.memo && !l.sauna && !(l.sessions && l.sessions.length)) delete data.logs[k];
  }
  function finishRecord() {
    var r = activeRec(), k = r.date, pbs = [], onToday = ui.view === 'home';
    if (r.editing) { /* 直す場合: 足さずに、元の記録を置き換える */
      var lg = data.logs[k], old = lg && lg.sessions[r.editing.index];
      if (old) {
        var ns = { menuId: old.menuId, menuName: old.menuName, items: saveItems(r.items) };
        if (typeof old.planned === 'number' && old.planned > 0) { ns.planned = old.planned; ns.got = Math.min(old.planned, r.items.length); }
        lg.sessions[r.editing.index] = ns;
        save();
      }
      ui.record = null; ui.view = 'cal';
      window.scrollTo(0, 0);
      return;
    }
    r.items.forEach(function (it) {
      var b = bestWeight(it.name, k);
      if (it.useWeight && b > 0 && it.weight > b) pbs.push({ name: it.name, weight: it.weight });
    });
    var log = getLog(k, true);
    log.type = 'done';
    var got = r.planned.filter(function (n) { return r.items.some(function (it) { return it.name === n; }); }).length;
    log.sessions.push({ menuId: r.menuId, menuName: r.menuName, planned: r.planned.length, got: got, items: saveItems(r.items) });
    save();
    ui.finish = { date: k, menuName: r.menuName, count: r.items.length, pbs: pbs, mood: log.mood || null, memo: log.memo || '' };
    if (onToday) ui.today = null; else ui.record = null;
    ui.view = 'finish';
    window.scrollTo(0, 0);
  }
  function endFinish(saveMoodMemo) {
    var past = ui.finish.date !== dkey(new Date());
    if (saveMoodMemo) {
      var memoEl = document.getElementById('memo'), log = getLog(ui.finish.date, true);
      log.mood = ui.finish.mood || null;
      log.memo = memoEl ? memoEl.value.trim().slice(0, 500) : log.memo;
      save();
    }
    ui.finish = null; ui.view = past ? 'cal' : 'home'; /* 過去の日を記録したら、カレンダーにもどる */
    window.scrollTo(0, 0);
  }

  /* ---------- バックアップ（書き出し・読み込み） ---------- */
  function num(v, lo, hi, def) { v = Number(v); return isFinite(v) ? clamp(Math.round(v * 100) / 100, lo, hi) : def; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function normItems(arr) {
    return (Array.isArray(arr) ? arr : []).slice(0, 100).map(function (it) {
      it = it || {};
      var o = { name: str(it.name, 30), weight: num(it.weight, 0, 500, 0), reps: num(it.reps, 0, 200, 0), sets: num(it.sets, 0, 30, 0) };
      if (typeof it.useWeight === 'boolean') o.useWeight = it.useWeight;
      if (it.kind === 'time') { o.kind = 'time'; o.minutes = num(it.minutes, 0, 600, 0); }
      return o;
    }).filter(function (it) { return it.name; });
  }
  /* 読み込んだ内容から、想定した項目だけを取り出して作り直す。形が違えば null */
  function normalize(raw) {
    if (!raw || raw.app !== 'workout' || !raw.data) return null;
    var d = raw.data;
    if (d.version !== 1 || !d.logs || typeof d.logs !== 'object' || !Array.isArray(d.menus) || !d.settings || typeof d.settings !== 'object') return null;
    var s = d.settings, scale = Number(s.textScale);
    var out = { version: 1, settings: {
      weeklyGoal: s.weeklyGoal == null ? null : num(s.weeklyGoal, 1, 7, 3),
      textScale: [1, 1.15, 1.3].indexOf(scale) >= 0 ? scale : 1,
      lastBackup: typeof s.lastBackup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastBackup) ? s.lastBackup : null,
      backMenuAdded: s.backMenuAdded === true,
      backMenuMore: s.backMenuMore === true
    }, menus: [], logs: {} };
    d.menus.slice(0, 50).forEach(function (m, idx) {
      if (!m || typeof m !== 'object') return;
      var days = (Array.isArray(m.days) ? m.days : []).filter(function (x) { return x === 0 || x === 1 || x === 2 || x === 3 || x === 4 || x === 5 || x === 6; }).slice(0, 7);
      var menu = { id: str(m.id, 40) || ('m' + (idx + 1)), name: str(m.name, 30), days: days, exercises: normItems(m.exercises) };
      if (menu.name) out.menus.push(menu);
    });
    if (!out.menus.length) return null;
    Object.keys(d.logs).slice(0, 5000).forEach(function (k) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
      var l = d.logs[k];
      if (!l || typeof l !== 'object') return;
      var mood = parseInt(l.mood, 10);
      out.logs[k] = {
        type: l.type === 'done' || l.type === 'rest' ? l.type : null,
        mood: mood >= 1 && mood <= 5 ? mood : null,
        sauna: l.sauna === true,
        memo: str(l.memo, 500),
        sessions: (Array.isArray(l.sessions) ? l.sessions : []).slice(0, 20).map(function (ss) {
          ss = ss || {};
          var r = { menuId: str(ss.menuId, 40), menuName: str(ss.menuName, 30), items: normItems(ss.items) };
          if (typeof ss.planned === 'number' && typeof ss.got === 'number') { r.planned = Math.round(num(ss.planned, 0, 100, 0)); r.got = Math.round(num(ss.got, 0, 100, 0)); }
          return r;
        })
      };
    });
    return out;
  }
  function exportBackup() {
    var now = new Date(), name = 'workout-backup-' + dkey(now) + '.json';
    var json = JSON.stringify({ app: 'workout', version: 1, exportedAt: now.toISOString(), data: data }, null, 1);
    var file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { file = null; }
    function done() { data.settings.lastBackup = dkey(new Date()); save(); ui.msg = '書き出しました（' + name + '）'; render(); }
    function download() {
      var url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      var a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      done();
    }
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).then(done).catch(function (err) {
        if (err && err.name === 'AbortError') return; /* 自分でやめた場合は何もしない */
        download();
      });
      return;
    }
    download();
  }
  var importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = 'application/json,.json';
  importInput.style.display = 'none';
  document.body.appendChild(importInput);
  importInput.addEventListener('change', function () {
    var f = importInput.files && importInput.files[0];
    importInput.value = '';
    if (!f) return;
    function say(t) { ui.msg = t; render(); }
    if (f.size > 5 * 1024 * 1024) { say('ファイルが大きすぎるため、読み込めません'); return; }
    var rd = new FileReader();
    rd.onerror = function () { say('ファイルを読めませんでした'); };
    rd.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(rd.result); } catch (e) { parsed = null; }
      var n = normalize(parsed);
      if (!n) { say('このファイルは読み込めません。workout で書き出したファイルを選んでください'); return; }
      var days = Object.keys(n.logs).length;
      if (!window.confirm('バックアップを読み込みます。\n記録 ' + days + '日分で、いまの記録と置き換わります。よろしいですか？')) return;
      try { localStorage.setItem(KEY + '.before-import', JSON.stringify(data)); } catch (e2) { /* 控えが残せなくても続ける */ }
      data = n; save();
      ui.record = null; ui.today = null; ui.menuEdit = null; ui.finish = null; ui.sheet = null; ui.cal = null; ui.view = 'home';
      say('読み込みました（記録 ' + days + '日分）');
    };
    rd.readAsText(f);
  });

  /* 記録中に種目を足す。前回の値があればそれを使い、なければ def から始める */
  function pushItem(name, def) {
    var r = activeRec(), last = lastValues(name, r.date), p = last || def;
    r.items.push({ name: name, weight: p.weight, reps: p.reps, sets: p.sets, useWeight: p.useWeight, kind: p.kind, minutes: p.minutes, prev: last ? { weight: p.weight, reps: p.reps, sets: p.sets, useWeight: p.useWeight, minutes: p.minutes } : null });
  }

  function foldName(s) { /* ひらがな→カタカナ、全角半角・大小・空白・「・」をそろえる */
    return String(s).normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/[\s・]/g, '');
  }
  function suggestions(text) { /* メニューと過去の記録にある種目から、最大8個 */
    var q = foldName(text), seen = Object.create(null), names = [], out = [];
    if (!q) return out;
    data.menus.forEach(function (m) { m.exercises.forEach(function (ex) { names.push(ex.name); }); });
    names.concat(exerciseNames()).forEach(function (n) {
      if (seen[n]) return; seen[n] = true;
      var i = foldName(n).indexOf(q);
      if (i >= 0) out.push({ n: n, head: i === 0 });
    });
    out.sort(function (a, b) { return (b.head ? 1 : 0) - (a.head ? 1 : 0); });
    return out.slice(0, 8).map(function (o) { return o.n; });
  }
  function sugHtml(text) {
    if (!text.trim()) return '';
    var s = suggestions(text);
    if (!s.length) return '<div class="sub" style="font-size:.875rem;padding:6px 2px">同じ名前の種目はありません。「決定」で新しく足せます</div>';
    return '<div class="cap" style="margin-top:6px">すでにある種目</div><div class="chips">' + s.map(function (n) { return '<button class="chip" data-act="addPick" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
  }
  function menuDef(name) { /* 保存済みメニューにある種目の値（時間の種目かどうかも） */
    var r = null;
    data.menus.some(function (m) { return m.exercises.some(function (ex) {
      if (ex.name !== name) return false;
      r = { weight: ex.weight, reps: ex.reps, sets: ex.sets, useWeight: usesWeight(ex), kind: ex.kind, minutes: ex.minutes }; return true;
    }); });
    return r;
  }
  function addFinish(raw) {
    var a = ui.add, name = String(raw || '').trim().slice(0, 30);
    if (!name) return;
    ui.add = null;
    var def = menuDef(name) || { weight: 0, reps: 10, sets: 3, useWeight: false };
    if (a.mode === 'rec') pushItem(name, def);
    else menuAddItem(name, def);
  }

  var acts = {
    export: exportBackup,
    importPick: function () { importInput.click(); },
    tab: function (v) {
      ui.view = v;
      if (v === 'cal') ui.cal = null;
      if (v === 'graph') ui.graph = newGraph();
      window.scrollTo(0, 0);
    },
    settings: function () { ui.settings = true; ui.msg = ''; },
    closeSheet: function () { ui.settings = false; ui.msg = ''; },
    scale: function (v) { data.settings.textScale = parseFloat(v); save(); },
    goal: function (v) { data.settings.weeklyGoal = clamp((data.settings.weeklyGoal || 3) + parseInt(v, 10), 1, 7); save(); },
    goalNone: function () { data.settings.weeklyGoal = null; save(); },
    goalSet: function () { data.settings.weeklyGoal = 3; save(); },
    editSession: function (v, el) { /* 記録済みの記録を、記録画面で直す */
      var k = el.dataset.k, i = +el.dataset.i, l = data.logs[k], s = l && l.sessions[i];
      if (!s) return;
      ui.record = {
        date: k, editing: { index: i }, origCount: s.items.length, menuId: s.menuId, menuName: s.menuName, planned: [],
        items: s.items.map(function (it) {
          var base = { weight: it.weight, reps: it.reps, sets: it.sets, useWeight: usesWeight(it), minutes: it.minutes };
          return { name: it.name, weight: it.weight, reps: it.reps, sets: it.sets, useWeight: usesWeight(it), kind: it.kind, minutes: it.minutes, prev: base };
        })
      };
      ui.view = 'record';
      window.scrollTo(0, 0);
    },
    deleteSession: function (v, el) {
      var k = el.dataset.k, i = +el.dataset.i, l = data.logs[k];
      if (!l || !l.sessions[i]) return;
      if (!window.confirm('「' + l.sessions[i].menuName + '」の記録を消します。よろしいですか？')) return;
      l.sessions.splice(i, 1);
      if (!l.sessions.length && l.type === 'done') l.type = null;
      dropIfEmpty(k);
      save();
    },
    undoRestDay: function (v, el) {
      var k = el.dataset.k, l = data.logs[k];
      if (l && l.type === 'rest') { l.type = null; dropIfEmpty(k); save(); }
    },
    menuNew: function () { ui.menuEdit = { id: null, name: '', days: [], exercises: [], orig: null }; ui.menuEdit.orig = menuSnap(ui.menuEdit); window.scrollTo(0, 0); },
    menuEdit: function (v, el) {
      var m = data.menus.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (!m) return;
      ui.menuEdit = {
        id: m.id, name: m.name, days: m.days.slice(),
        exercises: m.exercises.map(function (ex) { var c = JSON.parse(JSON.stringify(ex)); c.useWeight = usesWeight(ex); c.prev = { weight: ex.weight, reps: ex.reps, sets: ex.sets, useWeight: c.useWeight, minutes: ex.minutes }; return c; })
      };
      ui.menuEdit.orig = menuSnap(ui.menuEdit);
      window.scrollTo(0, 0);
    },
    menuBack: function () {
      if (menuDirty() && !window.confirm('変更はまだ保存されていません。もどりますか？')) return;
      ui.menuEdit = null; ui.sheet = null;
    },
    menuSave: function () {
      var e = ui.menuEdit, name = e.name.trim().slice(0, 30);
      if (!name || !e.exercises.length) return;
      var menu = { id: e.id || ('m' + Date.now()), name: name, days: e.days.slice().sort(), exercises: e.exercises.map(exSave) }, i, hit = false;
      for (i = 0; i < data.menus.length; i++) if (data.menus[i].id === menu.id) { data.menus[i] = menu; hit = true; }
      if (!hit) data.menus.push(menu);
      ui.today = null; ui.menuEdit = null; ui.sheet = null;
      save();
      window.scrollTo(0, 0);
    },
    menuDelete: function () {
      var e = ui.menuEdit;
      if (!e.id || data.menus.length <= 1) return;
      if (!window.confirm('「' + (e.name.trim() || 'このメニュー') + '」を消します。これまでの記録は残ります。よろしいですか？')) return;
      data.menus = data.menus.filter(function (x) { return x.id !== e.id; });
      if (ui.pickedMenu === e.id) ui.pickedMenu = null;
      ui.today = null; ui.menuEdit = null; ui.sheet = null;
      save();
      window.scrollTo(0, 0);
    },
    meDay: function (v) { var d = ui.menuEdit.days, i = d.indexOf(parseInt(v, 10)); if (i >= 0) d.splice(i, 1); else d.push(parseInt(v, 10)); },
    meMove: function (v, el) {
      var a = ui.menuEdit.exercises, i = +el.dataset.i, j = i + parseInt(v, 10), t;
      if (j < 0 || j >= a.length) return;
      t = a[i]; a[i] = a[j]; a[j] = t;
    },
    meRemove: function (v, el) { ui.menuEdit.exercises.splice(+el.dataset.i, 1); },
    meAddCand: function (v, el) { menuAddItem(el.dataset.n, { weight: 0, reps: 10, sets: 3, useWeight: false }); },
    meAddRun: function () { menuAddItem('ランニング', { weight: 0, reps: 5, sets: 1, useWeight: false, kind: 'time', minutes: 1 }); },
    meAddFree: function () { ui.add = { mode: 'menu', text: '', focus: true }; },
    graphTab: function (v) { ui.graph = newGraph(); ui.graph.tab = v; window.scrollTo(0, 0); },
    graphOpen: function (v, el) { ui.graph = newGraph(); ui.graph.name = el.dataset.n; window.scrollTo(0, 0); },
    graphBack: function () { ui.graph = newGraph(); window.scrollTo(0, 0); },
    graphMetric: function (v) { ui.graph.metric = v; ui.graph.sel = null; },
    graphRange: function (v) { ui.graph.range = v; ui.graph.sel = null; },
    graphTable: function () { ui.graph.table = !ui.graph.table; },
    graphPoint: function (v) { var i = parseInt(v, 10); ui.graph.sel = ui.graph.sel === i ? null : i; },
    sauna: function () { var l = getLog(dkey(new Date()), true); l.sauna = !l.sauna; save(); },
    pickMenu: function (v) { /* 選び直すと、保存済みのメニューからコピーし直す */
      if (recDirty(ui.today) && !window.confirm('いまの変更は消えます。メニューを選び直しますか？')) return;
      ui.pickedMenu = v; ui.today = null;
    },
    blankMenu: function () {
      if (recDirty(ui.today) && !window.confirm('いまの変更は消えます。1から作りますか？')) return;
      ui.today = buildRecord({ id: null, name: 'その日のメニュー', exercises: [] }, dkey(new Date()));
    },
    recordPast: function (v, el) {
      var m = data.menus.filter(function (x) { return x.id === v; })[0], k = el.dataset.k;
      if (m && k < dkey(new Date())) startRecord(m, k); /* 今日と未来は対象外 */
    },
    rest: function () { var l = getLog(dkey(new Date()), true); l.type = 'rest'; save(); },
    undoRest: function () { var l = data.logs[dkey(new Date())]; if (l) { l.type = null; save(); } },
    mood: function (v) {
      var n = parseInt(v, 10);
      if (ui.view === 'finish') { ui.finish.mood = ui.finish.mood === n ? null : n; var m = document.getElementById('memo'); if (m) ui.finish.memo = m.value; return; }
      var l = getLog(dkey(new Date()), true); l.mood = l.mood === n ? null : n; save();
    },
    recordBack: function () {
      if ((ui.record.items.some(function (it) { return it.prev && (it.prev.weight !== it.weight || it.prev.reps !== it.reps || it.prev.sets !== it.sets || it.prev.useWeight !== it.useWeight || it.prev.minutes !== it.minutes); }) || (ui.record.editing && ui.record.items.length !== ui.record.origCount)) && !window.confirm('記録はまだ保存されていません。もどりますか？')) return;
      ui.view = !ui.record.editing && ui.record.date === dkey(new Date()) ? 'home' : 'cal';
      ui.record = null;
    },
    chip: function (v, el) {
      var i = +el.dataset.i, f = el.dataset.f, val = curItems()[i][f];
      ui.sheet = { i: i, f: f, value: val };
      if (f === 'minutes' && val > 0 && (val < 1 || Math.round(val * 60) % 60 !== 0)) ui.sheet.unit = 'sec';
    },
    sheetUnit: function (v) { ui.sheet.unit = v === 'sec' ? 'sec' : 'min'; },
    imgOpen: function (v, el) { ui.img = el.dataset.n; },
    imgClose: function () { ui.img = null; },
    sheetBg: function () { ui.sheet = null; },
    sheetReset: function () { var s = ui.sheet, it = curItems()[s.i]; s.value = it.prev ? it.prev[s.f] : s.value; },
    quick: function (v) {
      var s = ui.sheet;
      if (s.unit === 'sec') { s.value = clamp(Math.round(s.value * 60 + parseFloat(v)), 0, FIELDS.minutes.max * 60) / 60; return; }
      s.value = clamp(Math.round((s.value + parseFloat(v)) * 100) / 100, 0, FIELDS[s.f].max);
    },
    sheetOk: function () {
      var s = ui.sheet, inp = document.getElementById('direct');
      if (inp && inp.value !== '') { var n = parseFloat(inp.value); if (isFinite(n)) s.value = s.unit === 'sec' ? clamp(Math.round(n), 0, FIELDS.minutes.max * 60) / 60 : clamp(Math.round(n * 100) / 100, 0, FIELDS[s.f].max); }
      curItems()[s.i][s.f] = s.value; ui.sheet = null;
    },
    removeEx: function (v, el) { activeRec().items.splice(+el.dataset.i, 1); },
    addEx: function () { ui.add = { mode: 'rec', text: '', focus: true }; },
    addPick: function (v, el) { addFinish(el.dataset.n); },
    addOk: function () { addFinish(ui.add.text); },
    addCancel: function () { ui.add = null; },
    addRun: function () { pushItem('ランニング', { weight: 0, reps: 5, sets: 1, useWeight: false, kind: 'time', minutes: 1 }); },
    toggleWeight: function (v, el) { var it = curItems()[+el.dataset.i]; it.useWeight = !it.useWeight; },
    finishRecord: finishRecord,
    finishClose: function () { endFinish(true); },
    finishSave: function () { endFinish(true); },
    finishSkip: function () { endFinish(false); },
    calMove: function (v) {
      var c = ui.cal, d = new Date(c.y, c.m + parseInt(v, 10), 1), now = new Date();
      if (d > new Date(now.getFullYear(), now.getMonth(), 1)) return;
      c.y = d.getFullYear(); c.m = d.getMonth(); c.sel = dkey(new Date(c.y, c.m, 1));
      if (c.y === now.getFullYear() && c.m === now.getMonth()) c.sel = dkey(now);
    },
    day: function (v, el) { ui.cal.sel = el.dataset.k; }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    if (el.classList && el.classList.contains('scrim') && e.target !== el) return; /* シートの中のクリックでは閉じない */
    var fn = acts[el.dataset.act];
    if (!fn || el.disabled) return;
    if (ui.view === 'finish' && ui.finish) { var m = document.getElementById('memo'); if (m) ui.finish.memo = m.value; }
    if (ui.menuEdit) { var ne = document.getElementById('mename'); if (ne) ui.menuEdit.name = ne.value.slice(0, 30); }
    if (ui.add) { var an = document.getElementById('addname'); if (an) ui.add.text = an.value.slice(0, 30); }
    fn(el.dataset.v, el);
    render();
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'direct') { /* 入力中は再描画しない */ }
    if (e.target && e.target.id === 'mename' && ui.menuEdit) ui.menuEdit.name = e.target.value.slice(0, 30);
    if (e.target && e.target.id === 'addname' && ui.add) {
      ui.add.text = e.target.value.slice(0, 30);
      var box = document.getElementById('addsug'); if (box) box.innerHTML = sugHtml(ui.add.text);
    }
  });

  window.__workout = { data: function () { return data; }, ui: ui, render: render }; /* 動作確認用 */
  render();
})();
