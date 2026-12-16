(function () {
  'use strict';
  var F = window.BlogFormatter;
  var $ = function (id) { return document.getElementById(id); };
  var input = $('input'), output = $('output');
  var optSentence = $('opt-sentence'), optHashtag = $('opt-hashtag');
  var btnCopy = $('btn-copy');
  var STORE = 'blogFormatter.v1';

  var SAMPLE = [
    '## 외관 — 골목 끝, 빨간 간판이 먼저 보이는 집',
    '[사진: 1000008918 — 밤에 본 가게 외관]',
    '산남동 골목에 들어서면 빨간 네온 간판이 먼저 눈에 들어옵니다. 저녁 7시쯤 도착했는데 벌써 자리가 반쯤 차 있었어요. 주차는 가게 앞 공영주차장을 이용했습니다.',
    '#청주맛집 #산남동맛집',
    '## 메뉴 — 첫 주문은 3인분부터',
    '[사진: 1000008921 — 메뉴판]',
    '> 통오겹 1인분',
    '> 통목살 1인분',
    '> 껍데기 추가',
    '통오겹과 통목살을 1인분씩, 거기에 껍데기를 더했습니다! 초벌이 되어 나와서 굽는 시간이 짧았어요. 소스가 5단계라 골라 먹는 재미가 있습니까? 네, 있습니다.',
    '#청주고기집 #청주맛집'
  ].join('\n');

  function options() {
    return { sentenceBreak: optSentence.checked, collectHashtags: optHashtag.checked };
  }

  function showStats(s) {
    $('stat-chars').textContent = s.chars.toLocaleString('ko-KR');
    $('stat-nospace').textContent = s.charsNoSpace.toLocaleString('ko-KR');
    $('stat-headings').textContent = s.headings;
    $('stat-lists').textContent = s.lists;
    $('stat-photos').textContent = s.photos;
    $('stat-videos').textContent = s.videos;
    $('stat-tags').textContent = s.hashtags;
    var warn = $('stat-warn'), box = $('stat-chars-box');
    if (!output.value.trim()) {
      warn.textContent = ''; warn.className = ''; box.classList.remove('warn');
    } else if (s.underMinimum) {
      warn.textContent = '2,000자 미만'; warn.className = 'warn'; box.classList.add('warn');
    } else {
      warn.textContent = '2,000자 이상 ✓'; warn.className = 'ok'; box.classList.remove('warn');
    }
    btnCopy.disabled = !output.value.trim();
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.textContent = ''; }, 2500);
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        input: input.value, sentenceBreak: optSentence.checked, collectHashtags: optHashtag.checked
      }));
    } catch (e) { /* 저장이 막힌 브라우저면 넘어간다 */ }
  }

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!d) return;
      input.value = d.input || '';
      optSentence.checked = d.sentenceBreak !== false;
      optHashtag.checked = d.collectHashtags !== false;
    } catch (e) { /* 무시 */ }
  }

  function runFormat() {
    if (!input.value.trim()) { toast('먼저 초안을 붙여넣어 주세요.'); input.focus(); return; }
    var r = F.format(input.value, options());
    output.value = r.text;
    showStats(r.stats);
    save();
    toast('정리했어요. 확인 후 복사하세요.');
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copy() {
    var text = output.value;
    if (!text.trim()) return;
    var done = function () { toast('복사했어요. 네이버 에디터에 붙여넣으세요.'); };
    var fail = function () {
      if (fallbackCopy(text)) { done(); }
      else { output.focus(); output.select(); toast('자동 복사가 막혔어요. 선택된 글을 Ctrl+C로 복사하세요.'); }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else {
      fail();
    }
  }


  // 구글 문서 등에서 붙여넣을 때 굵은 줄을 "## " 소제목으로 바꾼다
  function insertAtCursor(el, text) {
    el.focus();
    var ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok) {
      var start = el.selectionStart, end = el.selectionEnd;
      el.setRangeText(text, start, end, 'end');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  input.addEventListener('paste', function (e) {
    var cd = e.clipboardData;
    if (!cd) return;
    var html = cd.getData('text/html');
    if (!html) return; // 서식 없는 글은 브라우저 기본 붙여넣기
    var r = F.htmlToText(html);
    if (!r.headings || !r.text) return; // 굵은 줄이 없으면 기본 붙여넣기
    e.preventDefault();
    insertAtCursor(input, r.text);
    save();
    toast('굵은 줄 ' + r.headings + '개를 ## 소제목으로 바꿔 붙여넣었어요.');
  });

  $('btn-format').addEventListener('click', runFormat);
  btnCopy.addEventListener('click', copy);
  $('btn-clear').addEventListener('click', function () {
    if (input.value && !confirm('초안과 결과를 모두 지울까요?')) return;
    input.value = ''; output.value = ''; showStats(F.analyze('')); save(); input.focus();
  });
  $('btn-sample').addEventListener('click', function () {
    if (input.value.trim() && input.value !== SAMPLE && !confirm('초안을 예시로 바꿀까요?')) return;
    input.value = SAMPLE; save(); runFormat();
  });
  output.addEventListener('input', function () { showStats(F.analyze(output.value)); });
  input.addEventListener('input', save);
  [optSentence, optHashtag].forEach(function (el) {
    el.addEventListener('change', function () { save(); if (output.value) runFormat(); });
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runFormat(); }
  });

  load();
  showStats(F.analyze(''));
})();
