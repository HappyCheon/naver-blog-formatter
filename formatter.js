/*
 * 블로그 서식 정리기 - 서식 규칙 (브라우저와 Node 양쪽에서 사용)
 * 네이버 화면에 자동 입력하지 않고, 정리된 글을 돌려주기만 합니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BlogFormatter = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PHOTO_RE = /^\[사진\s*:.*\]$/;          // [사진: 파일명 — 설명]
  var VIDEO_RE = /^\[동영상\s*:.*\]$/;        // [동영상: 파일명]
  var BOLD_HEADING_RE = /^\*\*\s*([^*][\s\S]*?)\s*\*\*$/; // **한 줄 전체가 굵은 글씨** → 소제목
  var HEADING_RE = /^##\s*[^#\s]/;           // ## 소제목 (네이버 인용구 4번)
  var LIST_RE = /^>\s*\S/;                   // > 목록 줄 (네이버 인용구 2번)
  // #해시태그: 공백 뒤뿐 아니라 "문장입니다.#태그"처럼 붙은 것도 잡는다.
  // 영문·숫자·#·&·/ 바로 뒤의 #(C#, 주소의 #, ## 소제목)는 해시태그가 아니다.
  // 단, "#태그1#태그2"처럼 해시태그끼리 붙은 것은 각각 잡는다.
  var HASHTAG_RE = /(?<![#&\/]|(?<!#[^\s#]*)\w)#([^\s#]+)/g;
  var DATE_TAIL_RE = /\d{2,4}\.\s?\d{1,2}\.\s?\d{1,2}\.$/; // 2026. 12. 16. 같은 날짜
  var SENTENCE_END_RE = /[.?!…]+["'”’」』)\]]*(?=\s)/g;
  var LIST_NUMBER_RE = /^(\d{1,3}|[가-힣A-Za-z])[.)]$/; // "1." 같은 번호는 문장 끝이 아님

  var DEFAULTS = {
    sentenceBreak: true,   // (1) 문장마다 빈 줄
    collectHashtags: true  // (4) 해시태그를 맨 끝 한 줄로
  };

  function normalize(text) {
    return String(text || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[​-‍﻿]/g, '')
      .replace(/[ \t]/g, ' ');
  }

  function splitSentences(line) {
    var parts = [];
    var start = 0;
    var m;
    SENTENCE_END_RE.lastIndex = 0;
    while ((m = SENTENCE_END_RE.exec(line)) !== null) {
      var end = m.index + m[0].length;
      var chunk = line.slice(start, end).trim();
      if (LIST_NUMBER_RE.test(chunk)) continue; // 번호는 다음 문장과 붙여 둔다
      if (m[0][0] === '.') {
        // 마침표 뒤 공백 다음이 숫자면 문장 끝이 아니다 (2026. 12. 16., 번호 등)
        // 단, "입니다. 1. 다음"처럼 번호 목록이 이어지면 지금처럼 나눈다
        var after = line.slice(end);
        if (/^\s+\d/.test(after) && (/\d\.$/.test(chunk) || !/^\s+\d{1,3}[.)](\s|$)/.test(after))) continue;
        // 날짜 끝의 마침표도 문장 끝이 아니다 (2026. 12. 16. 방문했습니다.)
        if (DATE_TAIL_RE.test(chunk)) continue;
      }
      if (chunk) parts.push(chunk);
      start = end;
    }
    var rest = line.slice(start).trim();
    if (rest) parts.push(rest);
    return parts;
  }

  function cleanTag(tag) {
    return tag.replace(/[.,!?;:)\]」』"'”’]+$/, '');
  }

  function format(text, options) {
    var opts = Object.assign({}, DEFAULTS, options || {});
    var lines = normalize(text).split('\n');
    var blocks = [];
    var hashtags = [];
    var seen = Object.create(null);

    var listBlock = null; // 이어진 '> ' 줄을 한 묶음으로 모은다

    lines.forEach(function (raw) {
      var trimmed = raw.trim();
      if (!trimmed) { listBlock = null; return; }

      // '> ' 목록 줄: 바로 붙은 줄끼리 빈 줄 없이 한 묶음으로 둔다
      if (LIST_RE.test(trimmed)) {
        var item = trimmed.replace(/^>\s*/, '> ').replace(/\s{2,}/g, ' ');
        if (listBlock) {
          listBlock.push(item);
        } else {
          listBlock = [item];
          blocks.push(listBlock);
        }
        return;
      }
      listBlock = null;

      // (3) 사진·동영상 자리는 손대지 않는다
      if (PHOTO_RE.test(trimmed) || VIDEO_RE.test(trimmed)) {
        blocks.push(trimmed);
        return;
      }
      // 한 줄 전체가 **굵은 글씨**면 소제목으로 바꾼다
      var bold = trimmed.match(BOLD_HEADING_RE);
      if (bold) {
        blocks.push('## ' + bold[1].replace(/\s{2,}/g, ' '));
        return;
      }
      // (2) 소제목은 그대로 둔다 ("##소제목"처럼 붙여 쓴 것도 "## "로 맞춤)
      if (HEADING_RE.test(trimmed)) {
        blocks.push(trimmed.replace(/^##\s*/, '## ').replace(/\s{2,}/g, ' '));
        return;
      }

      var body = trimmed;
      if (opts.collectHashtags) {
        body = body.replace(HASHTAG_RE, function (_, tag) {
          var t = cleanTag(tag);
          if (t) {
            var key = t.toLowerCase();
            if (!seen[key]) { seen[key] = true; hashtags.push('#' + t); }
          }
          return ' ';
        });
      }
      body = body.replace(/\s{2,}/g, ' ').trim();
      if (!body) return;

      if (opts.sentenceBreak) {
        splitSentences(body).forEach(function (s) { blocks.push(s); });
      } else {
        blocks.push(body);
      }
    });

    var output = blocks.map(function (b) { return Array.isArray(b) ? b.join('\n') : b; }).join('\n\n');
    if (hashtags.length) {
      output += (output ? '\n\n' : '') + hashtags.join(' ');
    }
    return { text: output, stats: analyze(output) };
  }

  // 글 상태 세기: 소제목·목록 묶음·사진·동영상 자리·해시태그 개수와 본문 글자 수
  function analyze(text) {
    var lines = normalize(text).split('\n');
    var headings = 0, lists = 0, photos = 0, videos = 0, tags = 0, chars = 0, charsNoSpace = 0, sentences = 0;
    var inList = false;

    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { inList = false; return; }
      if (LIST_RE.test(line)) {
        if (!inList) lists++;
        inList = true;
        line = line.replace(/^>\s*/, '');
      } else {
        inList = false;
        if (PHOTO_RE.test(line)) { photos++; return; }
        if (VIDEO_RE.test(line)) { videos++; return; }
        var boldLine = line.match(BOLD_HEADING_RE);
        if (boldLine || HEADING_RE.test(line)) {
          headings++;
          line = boldLine ? boldLine[1] : line.replace(/^##\s*/, '');
        } else {
          var lineTags = line.match(HASHTAG_RE) || [];
          tags += lineTags.length;
          line = line.replace(HASHTAG_RE, ' ').replace(/\s{2,}/g, ' ').trim();
          if (!line) return; // 해시태그만 있는 줄은 글자 수에서 뺀다
          sentences++;
        }
      }
      chars += Array.from(line).length;
      charsNoSpace += Array.from(line.replace(/\s/g, '')).length;
    });

    return {
      chars: chars,
      charsNoSpace: charsNoSpace,
      headings: headings,
      lists: lists,
      photos: photos,
      videos: videos,
      hashtags: tags,
      lines: sentences,
      underMinimum: chars < 2000
    };
  }


  // ── 붙여넣기 HTML → 글자 ─────────────────────────────────────────
  // 구글 문서 등에서 복사하면 굵게 표시가 사라진다. 클립보드의 HTML을 읽어
  // 문단 전체가 굵은 줄(또는 제목 스타일 줄)을 "## " 소제목 줄로 바꾼다.
  var BLOCK_TAGS = /^(p|div|h[1-6]|li|tr|blockquote|pre|ul|ol|table|tbody|thead|section|article|header|footer)$/;
  var VOID_TAGS = /^(br|img|meta|hr|input|link|col|wbr|source)$/;
  var SKIP_TAGS = /^(style|script|head|title)$/;
  var HEADING_MAX = 80; // 이보다 긴 굵은 문단은 강조 문장으로 보고 그대로 둔다

  function decodeEntities(str) {
    return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
      if (e[0] === '#') {
        var code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isNaN(code) ? m : String.fromCodePoint(code);
      }
      var map = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
      return Object.prototype.hasOwnProperty.call(map, e.toLowerCase()) ? map[e.toLowerCase()] : m;
    });
  }

  // 태그의 style 속성에서 굵기를 읽는다. true=굵게, false=보통, null=정보 없음
  function weightFromAttrs(attrs) {
    var m = /style\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs || '');
    if (!m) return null;
    var w = /font-weight\s*:\s*([^;]+)/i.exec(m[2] !== undefined ? m[2] : m[3]);
    if (!w) return null;
    var v = w[1].trim().toLowerCase();
    if (v === 'bold' || v === 'bolder') return true;
    if (v === 'normal' || v === 'lighter') return false;
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n >= 600;
  }

  function htmlToText(html) {
    var src = String(html || '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<!DOCTYPE[^>]*>/gi, '');
    var re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g;
    var stack = [{ tag: '#root', bold: false }];
    var lines = [], runs = [], headingTag = false, skip = 0, headings = 0, m;

    function endParagraph(force) {
      var text = runs.map(function (r) { return r.text; }).join('')
        .replace(/[​-‍﻿]/g, '').replace(/[ \t ]+/g, ' ').trim();
      var visible = runs.filter(function (r) { return r.text.replace(/[\s ​-‍﻿]/g, ''); });
      var allBold = visible.length > 0 && visible.every(function (r) { return r.bold; });
      if (text) {
        var already = /^(#|>|\[|\*\*)/.test(text);
        if ((allBold || headingTag) && !already && Array.from(text).length <= HEADING_MAX) {
          lines.push('## ' + text); headings++;
        } else {
          lines.push(text);
        }
      } else if (force) {
        lines.push('');
      }
      runs = []; headingTag = false;
    }

    while ((m = re.exec(src))) {
      if (m[4] !== undefined) {
        if (!skip) runs.push({ text: decodeEntities(m[4]).replace(/[\r\n]+/g, ' '), bold: stack[stack.length - 1].bold });
        continue;
      }
      var closing = m[1] === '/', tag = m[2].toLowerCase(), attrs = m[3];
      if (SKIP_TAGS.test(tag)) { skip += closing ? (skip ? -1 : 0) : 1; continue; }
      if (skip) continue;
      if (tag === 'br') { endParagraph(true); continue; }
      if (BLOCK_TAGS.test(tag)) endParagraph(false);
      if (VOID_TAGS.test(tag)) continue;
      if (closing) {
        for (var i = stack.length - 1; i > 0; i--) {
          if (stack[i].tag === tag) { stack.length = i; break; }
        }
        continue;
      }
      if (/^h[1-6]$/.test(tag)) headingTag = true;
      var parent = stack[stack.length - 1].bold;
      var styled = weightFromAttrs(attrs);
      var bold = styled !== null ? styled : (/^(b|strong|h[1-6]|th)$/.test(tag) ? true : parent);
      if (!/\/\s*$/.test(attrs)) stack.push({ tag: tag, bold: bold });
    }
    endParagraph(false);

    // 앞뒤 빈 줄과 연속된 빈 줄을 정리한다
    var text = lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
    return { text: text, headings: headings };
  }

  return { format: format, analyze: analyze, splitSentences: splitSentences, htmlToText: htmlToText, MIN_CHARS: 2000 };
});
