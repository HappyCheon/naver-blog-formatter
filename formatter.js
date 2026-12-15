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
  var HASHTAG_RE = /(^|\s)#([^\s#]+)/g;       // #해시태그 (## 소제목은 제외)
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
        body = body.replace(HASHTAG_RE, function (_, lead, tag) {
          var t = cleanTag(tag);
          if (t) {
            var key = t.toLowerCase();
            if (!seen[key]) { seen[key] = true; hashtags.push('#' + t); }
          }
          return lead;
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
          line = line.replace(HASHTAG_RE, '$1').trim();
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

  return { format: format, analyze: analyze, splitSentences: splitSentences, MIN_CHARS: 2000 };
});
