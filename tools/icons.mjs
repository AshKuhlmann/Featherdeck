// Run with Node, Inkscape and ImageMagick from the repository root. These are UI assets,
// shared by the navigation, appearance picker, favicon and Apple touch icon.
import { execFileSync } from "node:child_process";
import { looks } from "../docs/appearance.js";

const feather = (ink, shaft) => `
  <path fill="${ink}" d="M41 143Q25 38 164 24Q159 65 144 87L118 90L135 98Q104 140 54 139Z"/>
  <path fill="none" stroke="${shaft}" stroke-linecap="round" stroke-width="10" d="M31 161Q76 98 126 60"/>`;
const star = (x, y, scale, color) =>
  `<path transform="translate(${x} ${y}) scale(${scale})" fill="${color}" d="M0 -53Q8 -8 53 0Q8 8 0 53Q-8 8 -53 0Q-8 -8 0 -53"/>`;
const gradients = `
  <defs>
    <linearGradient id="water" x2="0" y2="1">
      <stop stop-color="#abe8ff"/><stop offset=".49" stop-color="#338de6"/>
      <stop offset=".51" stop-color="#1868c9"/><stop offset="1" stop-color="#75d2ff"/>
    </linearGradient>
    <linearGradient id="violet" x2=".85" y2="1">
      <stop stop-color="#93dcff"/><stop offset=".45" stop-color="#546ef6"/>
      <stop offset="1" stop-color="#5930ce"/>
    </linearGradient>
    <linearGradient id="leather" x2="0" y2="1">
      <stop stop-color="#aa6a3a"/><stop offset="1" stop-color="#542715"/>
    </linearGradient>
  </defs>`;
const designs = {
  minimal: `<rect width="192" height="192" fill="#e0eee1"/>${feather("#235845", "#e0eee1")}`,
  aqua: `<rect width="192" height="192" fill="url(#water)"/>
    <path fill="#fff" opacity=".28" d="M0 143Q108 190 192 94V192H0Z"/>
    <g transform="translate(0 5)">${feather("#17558a","#17558a")}</g>
    ${feather("white","#368ddd")}`,
  classic: `<rect width="192" height="192" fill="#fff3cd"/>
    <path stroke="#93b6c3" stroke-width="3" d="M0 84H192M0 115H192M0 146H192M0 177H192"/>
    <path stroke="#d58774" stroke-width="3" d="M41 50V192"/>
    <rect width="192" height="56" fill="url(#leather)"/>
    <path d="M0 43H192" stroke="#edc199" stroke-dasharray="9 6" stroke-width="3"/>
    <path fill="#aa3925" d="M123 55h36v87l-18-15-18 15Z"/>`,
  modern: `<rect width="192" height="192" fill="url(#violet)"/>
    <rect x="37" y="49" width="121" height="94" rx="18" fill="#c1ccff" transform="rotate(16 96 96)"/>
    <rect x="34" y="53" width="121" height="94" rx="18" fill="white" transform="rotate(-10 96 96)"/>
    ${star(93,100,.72,"url(#violet)")}${star(123,75,.28,"#aa70ed")}`,
  anki: `<rect width="192" height="192" fill="#eff4ff"/>
    <g transform="rotate(-8 96 96)">
      <rect x="26" y="42" width="140" height="112" rx="12" fill="#fff" stroke="#325281" stroke-width="7"/>
      <path stroke="#9ab5dd" stroke-width="7" d="M45 75H98M45 97H83M45 119H70"/>
    </g>
    ${star(125,105,1,"#1966cc")}${star(147,42,.49,"#4494fc")}`,
};
for (const look of Object.keys(looks)) {
  if (!designs[look]) throw Error("Missing icon for " + look);
  const input = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">${gradients}${designs[look]}</svg>`;
  const png = execFileSync("inkscape", ["--pipe", "--export-type=png", "--export-filename=-"], { input });
  execFileSync("convert", ["png:-", "-strip", "+dither", "-colors", "192", "PNG8:docs/icon-" + look + ".png"], { input: png });
}
