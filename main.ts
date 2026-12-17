import * as fs from 'node:fs';

// Fastest Bulk IBAN Checksum Validator.
// Single byte-level pass over the whole input: no split, no regex, no
// toUpperCase, no BigInt. Spaces (0x20) are skipped, a-z are upper-cased
// inline, every other byte >= 0x80 or punctuation fails the pattern.
// The mod-97 remainder is accumulated from the 5th stripped character on,
// reduced only when the accumulator passes 1e7; the first four characters
// are fed in at the end (they move to the end of the rearranged number).

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inputFile = fs.readdirSync(inputDir)[0];
const buf = fs.readFileSync(inputDir + '/' + inputFile);

// 'AA'..'ZZ' lookup so the CC prefix costs one array read, no fromCharCode.
const CC = new Array(676);
for (let a = 0; a < 26; a++)
  for (let b = 0; b < 26; b++)
    CC[a * 26 + b] = String.fromCharCode(65 + a, 65 + b);

const out = [];
const n = buf.length;
let i = 0;

while (i < n) {
  let j = buf.indexOf(10, i);
  if (j < 0) j = n;
  if (j === i) { out.push('XX INVALID'); i = j + 1; continue; } // empty line
  // A CR right before the LF is not judged; drop it from the line.
  let end = j;
  if (end > i && buf[end - 1] === 13) end--;

  let len = 0; // stripped length
  let bad = 0; // pattern already broken
  let acc = 0; // running mod-97 accumulator (chars from the 5th on)
  let c0 = -1, c1 = -1, c2 = -1, c3 = -1; // first four stripped chars (0-25 / 0-9)
  let k = i;

  while (k < end) {
    let b = buf[k++];
    if (b === 32) continue; // space: stripped
    if (b >= 97 && b <= 122) b -= 32; // a-z -> A-Z
    if (len < 4) {
      if (len === 0 || len === 1) {
        if (b < 65 || b > 90) { bad = 1; break; } // not a leading letter
        if (len === 0) c0 = b - 65; else c1 = b - 65;
      } else {
        if (b < 48 || b > 57) { bad = 1; break; } // check digits must be digits
        if (len === 2) c2 = b - 48; else c3 = b - 48;
      }
      len++;
      continue;
    }
    // len >= 4: body character, must be A-Z or 0-9.
    if (b >= 48 && b <= 57) {
      acc = acc * 10 + (b - 48);
    } else if (b >= 65 && b <= 90) {
      acc = acc * 100 + (b - 55); // A=10 .. Z=35
    } else {
      bad = 1;
      break;
    }
    if (acc >= 10000000) acc %= 97;
    len++;
    if (len > 34) { bad = 1; break; } // too long: invalid whatever follows
  }

  if (bad || len < 15 || len > 34) {
    // INVALID: CC is the two leading letters when both are A-Z, else XX.
    if (c0 >= 0 && c1 >= 0) out.push(CC[c0 * 26 + c1] + ' INVALID');
    else out.push('XX INVALID');
  } else {
    acc %= 97;
    acc = (acc * 100 + c0 + 10) % 97;
    acc = (acc * 100 + c1 + 10) % 97;
    acc = (acc * 10 + c2) % 97;
    acc = (acc * 10 + c3) % 97;
    out.push(CC[c0 * 26 + c1] + (acc === 1 ? ' VALID' : ' INVALID'));
  }
  i = j + 1;
}

fs.writeFileSync(outputDir + '/' + inputFile.replace(/\.in$/, '.out'), out.join('\n') + (out.length ? '\n' : ''));
