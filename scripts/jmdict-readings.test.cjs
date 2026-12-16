const assert = require('node:assert/strict');
const test = require('node:test');
const { extractReadings } = require('./generate-whole-word-readings.cjs');

test('JMdict extraction respects spelling restrictions, kana-only readings and special tags', () => {
  const { recognized, wholeWords } = extractReadings(`<JMdict>
 <entry><k_ele><keb>甲</keb></k_ele><k_ele><keb>乙</keb></k_ele>
 <r_ele><reb>こう</reb><re_restr>甲</re_restr></r_ele>
 <r_ele><reb>おつ</reb><re_restr>乙</re_restr><re_inf>&gikun;</re_inf></r_ele>
 <r_ele><reb>かな</reb><re_nokanji/></r_ele></entry>
 <entry><k_ele><keb>A&amp;B</keb></k_ele><r_ele><reb>えーびー</reb></r_ele></entry>
 </JMdict>`);
  assert.deepEqual(recognized['甲'], ['こう']);
  assert.deepEqual(recognized['乙'], ['おつ']);
  assert.deepEqual(recognized['かな'], ['かな']);
  assert.deepEqual(recognized['A&B'], ['えーびー']);
  assert.deepEqual(wholeWords['乙'], ['おつ']);
  assert.equal(wholeWords['甲'], undefined);
});
