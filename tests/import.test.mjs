import test from "node:test";
import assert from "node:assert/strict";
import { notes, fingerprint } from "../docs/import.js";
import { parts, ordinals, validText } from "../docs/library.js";

test("UTF-8 BOM, quoted separators, escaped quotes and newlines", () => {
  const [one] = notes('\uFEFFFront,Back,Type\r\n"red, ""blue""","one\r\ntwo",Basic');
  assert.deepEqual(one, { front: 'red, "blue"', back: "one\ntwo", kind: "Basic" });
});
test("detect TSV even when the first field spans lines", () => {
  assert.equal(notes('\n"one,\ntwo"\tthree')[0].back, "three");
});
test("Anki directives discard tags, preserve line breaks and keep HTML inert", () => {
  const [one] = notes("#separator:pipe\n#html:true\n#tags column:2\n애플<br>사과|tag|<b>A &amp; B</b>");
  assert.deepEqual(one, { front: "애플\n사과", back: "A & B", kind: "Basic" });
});
test("malformed input stops the whole import, including bad rows after good ones", () => {
  for (const source of ['a,b\n"c,d', '"a"b,c', 'a,b,unknown', 'a,b,c,d',
    '#separator:bogus\na,b', 'a,\0b', 'a,[sound:a.mp3]', '#html:true\n<img src=x>,b',
    '#tags column:4\na,b', '#tags column:0\na,b', 'Front,Back\n'])
    assert.throws(() => notes(source), Error, source);
});
test("duplicates trim outside whitespace and keep explicit types distinct", () => {
  const [a, b, c] = notes("{{A}},B\n {{A}} , B ,Cloze\n{{A}},B,Basic");
  assert.equal(fingerprint(a), fingerprint(b));
  assert.notEqual(fingerprint(a), fingerprint(c));
});
test("cloze numbers group repeated answers and separate hints", () => {
  const [note] = notes("{{c1::Earth::planet}} and {{c2::Moon}} and {{other}},");
  assert.deepEqual(ordinals(note), [1, 2]);
  assert.deepEqual(parts("c1::Earth::planet"), { n: 1, answer: "Earth", hint: "planet" });
  assert.ok(validText(note));
  assert.ok(!validText({ ...note, front: "No braces" }));
  assert.ok(!validText({ ...note, kind: "Basic" }));
});
