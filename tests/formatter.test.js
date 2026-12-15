const test = require('node:test');
const assert = require('node:assert');
const { format, analyze, splitSentences } = require('../formatter.js');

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
