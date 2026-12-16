const test = require('node:test');
const assert = require('node:assert');
const { format, analyze, splitSentences } = require('../formatter.js');
const F = require('../formatter.js');

test('문장마다 빈 줄을 넣는다', () => {
  const r = format('오늘 다녀왔습니다. 정말 좋았어요! 또 갈까요? 네');
  assert.strictEqual(r.text, '오늘 다녀왔습니다.\n\n정말 좋았어요!\n\n또 갈까요?\n\n네');
});

test('소수점과 번호는 문장 끝으로 보지 않는다', () => {
  assert.deepStrictEqual(splitSentences('둘레 4.2km 길입니다. 1. 주차장에서 출발합니다.'),
    ['둘레 4.2km 길입니다.', '1. 주차장에서 출발합니다.']);
});

test('소제목과 사진 자리는 그대로 둔다', () => {
  const src = '## 외관 — 골목 끝 가게\n[사진: 1000008918 — 밤에 본 외관.  간판]\n가게가 보입니다. 들어갑니다.';
  const r = format(src);
  assert.strictEqual(r.text,
    '## 외관 — 골목 끝 가게\n\n[사진: 1000008918 — 밤에 본 외관.  간판]\n\n가게가 보입니다.\n\n들어갑니다.');
  assert.strictEqual(r.stats.headings, 1);
  assert.strictEqual(r.stats.photos, 1);
});

test('해시태그는 맨 끝 한 줄로 모으고 중복은 뺀다', () => {
  const r = format('청주 맛집 #청주맛집 입니다.\n#족발 #청주맛집,\n끝.');
  assert.strictEqual(r.text, '청주 맛집 입니다.\n\n끝.\n\n#청주맛집 #족발');
  assert.strictEqual(r.stats.hashtags, 2);
});

test('## 소제목은 해시태그로 착각하지 않는다', () => {
  const r = format('## 메뉴\n본문입니다.');
  assert.ok(!/#메뉴$/.test(r.text.split('\n').pop()));
  assert.strictEqual(r.stats.headings, 1);
});

test('> 목록 줄은 빈 줄 없이 한 묶음으로 두고, 소제목과 따로 센다', () => {
  const src = '## 준비물\n> 파크골프채 1개\n> 공 2개\n>장갑\n처음엔 채 하나면 충분해요. 공은 여분을 챙기세요.';
  const r = format(src);
  assert.strictEqual(r.text,
    '## 준비물\n\n> 파크골프채 1개\n> 공 2개\n> 장갑\n\n처음엔 채 하나면 충분해요.\n\n공은 여분을 챙기세요.');
  assert.strictEqual(r.stats.headings, 1);
  assert.strictEqual(r.stats.lists, 1);
});

test('빈 줄로 떨어진 > 줄은 다른 묶음으로 센다', () => {
  const r = format('> 하나\n> 둘\n\n> 셋\n본문.\n> 넷');
  assert.strictEqual(r.text, '> 하나\n> 둘\n\n> 셋\n\n본문.\n\n> 넷');
  assert.strictEqual(r.stats.lists, 3);
  assert.strictEqual(r.stats.headings, 0);
});

test('> 목록 줄 안의 문장과 해시태그는 손대지 않는다', () => {
  const r = format('> 주차 가능. 2시간 무료 #주차');
  assert.strictEqual(r.text, '> 주차 가능. 2시간 무료 #주차');
  assert.strictEqual(r.stats.hashtags, 0);
});

test('글자 수는 사진 자리·해시태그 줄·소제목/목록 표시를 빼고 공백 포함으로 센다', () => {
  const s = analyze('## 가나\n\n> 바사\n\n[사진: a — b]\n\n다라 마.\n\n#태그 #태그2');
  assert.strictEqual(s.chars, 2 + 2 + 5); // "가나" + "바사" + "다라 마."
  assert.strictEqual(s.underMinimum, true);
});

test('2,000자 이상이면 미만 경고가 없다', () => {
  const s = analyze('가'.repeat(2000));
  assert.strictEqual(s.underMinimum, false);
});

test('옵션을 끄면 문장을 나누지 않고 해시태그도 그대로 둔다', () => {
  const r = format('하나. 둘. #태그', { sentenceBreak: false, collectHashtags: false });
  assert.strictEqual(r.text, '하나. 둘. #태그');
});

test('윈도우 줄바꿈과 여러 빈 줄을 정리한다', () => {
  const r = format('첫 줄.\r\n\r\n\r\n\r\n둘째   줄.');
  assert.strictEqual(r.text, '첫 줄.\n\n둘째 줄.');
});

test('한 줄 전체가 **굵은 글씨**면 ## 소제목으로 바꾼다', () => {
  const r = format('**겨울 오후, 미호천 위로 놓인 돌다리를 만나다**\n주차장에 차를 세웠습니다. 걸었습니다.');
  assert.strictEqual(r.text, '## 겨울 오후, 미호천 위로 놓인 돌다리를 만나다\n\n주차장에 차를 세웠습니다.\n\n걸었습니다.');
  assert.strictEqual(r.stats.headings, 1);
});

test('문장 안의 굵은 글씨는 소제목이 아니다', () => {
  const r = format('입장료는 **무료**입니다.');
  assert.strictEqual(r.text, '입장료는 **무료**입니다.');
  assert.strictEqual(r.stats.headings, 0);
});

test('[동영상: ...] 줄은 손대지 않고 따로 세며 글자 수에서 뺀다', () => {
  const r = format('본문.\n[동영상: 1000009592]\n[사진: 1000009564 — 원경. 다리]');
  assert.strictEqual(r.text, '본문.\n\n[동영상: 1000009592]\n\n[사진: 1000009564 — 원경. 다리]');
  assert.strictEqual(r.stats.videos, 1);
  assert.strictEqual(r.stats.photos, 1);
  assert.strictEqual(r.stats.chars, 3);
});

test('붙여넣기 HTML: 구글 문서의 굵은 문단은 ## 소제목이 된다', () => {
  const html = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-x">'
    + '<p dir="ltr"><span style="font-weight:400;">날은 흐렸습니다.</span></p><br />'
    + '<p dir="ltr"><span style="font-weight:700;">겨울 오후, 미호천 위로 놓인 돌다리를 만나다</span></p>'
    + '<p dir="ltr"><span style="font-weight:700;">309m를 걸어서 </span><span style="font-weight:700;">건너 보니</span><span style="font-weight:400;"> </span></p>'
    + '</b>';
  const r = F.htmlToText(html);
  assert.equal(r.headings, 2);
  assert.equal(r.text, '날은 흐렸습니다.\n\n## 겨울 오후, 미호천 위로 놓인 돌다리를 만나다\n## 309m를 걸어서 건너 보니');
});

test('붙여넣기 HTML: 문장 속 일부만 굵으면 소제목이 아니다', () => {
  const html = '<p><span style="font-weight:400;">주차장에서 </span><span style="font-weight:700;">조금만</span><span style="font-weight:400;"> 걸으면 됩니다.</span></p>';
  const r = F.htmlToText(html);
  assert.equal(r.headings, 0);
  assert.equal(r.text, '주차장에서 조금만 걸으면 됩니다.');
});

test('붙여넣기 HTML: b/strong 태그와 제목 스타일도 소제목, 사진·동영상·해시태그 줄은 그대로', () => {
  const html = '<h2>메뉴 소개</h2><p><strong>주차 안내</strong></p>'
    + '<p><b>[동영상: 1000009592]</b></p><p><b>#진천농다리</b></p><p>본문 &amp; 설명&nbsp;입니다.</p>';
  const r = F.htmlToText(html);
  assert.equal(r.headings, 2);
  assert.equal(r.text, '## 메뉴 소개\n## 주차 안내\n[동영상: 1000009592]\n#진천농다리\n본문 & 설명 입니다.');
});

test('붙여넣기 HTML: 너무 긴 굵은 문단은 강조 문장으로 보고 그대로 둔다', () => {
  const long = '가'.repeat(81);
  const r = F.htmlToText('<p><b>' + long + '</b></p>');
  assert.equal(r.headings, 0);
  assert.equal(r.text, long);
});

test('날짜 "2026. 12. 16."는 쪼개지 않는다', () => {
  assert.equal(F.format('2026. 12. 16. 방문했습니다. 정말 좋았어요.').text,
    '2026. 12. 16. 방문했습니다.\n\n정말 좋았어요.');
});

test('마침표 뒤 공백 다음이 숫자면 문장 끝이 아니다', () => {
  assert.equal(F.format('입장료는 무료입니다. 2층에 카페가 있어요.').text,
    '입장료는 무료입니다. 2층에 카페가 있어요.');
});

test('3.5km와 "1." 번호 목록은 지금처럼 유지한다', () => {
  assert.equal(F.format('거리는 3.5km입니다. 1. 주차장에서 출발합니다. 2. 다리를 건넙니다.').text,
    '거리는 3.5km입니다.\n\n1. 주차장에서 출발합니다.\n\n2. 다리를 건넙니다.');
});

test('공백 없이 붙은 해시태그도 맨 끝 한 줄로 모은다', () => {
  assert.equal(F.format('마지막 문장입니다.#진천농다리 #초평호\n좋아요!#태그1#태그2').text,
    '마지막 문장입니다.\n\n좋아요!\n\n#진천농다리 #초평호 #태그1 #태그2');
});

test('C#, 주소의 #, ## 소제목은 해시태그로 보지 않는다', () => {
  const r = F.format('## 소제목 #아님\nC# 공부와 page.html#sec 주소');
  assert.equal(r.text, '## 소제목 #아님\n\nC# 공부와 page.html#sec 주소');
  assert.equal(r.stats.hashtags, 0);
});
