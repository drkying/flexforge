// 生成灵感广场 / 效果展示用的原创示意图（抽象人形剪影，非真实人物照片）。
// 没有 AI Key 时的兜底方案。默认只补齐缺失的文件，不会覆盖 AI 生成的示例图；加 --force 才会全部重画。
// 用法：node scripts/gen-seed-art.mjs [--force]  → 输出到 public/seed/
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { STYLES, SHOWCASES } from "../prisma/seed-data.mjs";

const OUT = path.resolve("public/seed");
const W = 480, H = 600;

const CAT_PALETTE = {
  natural: ["#dbeafe", "#93c5fd"],
  lean: ["#dcfce7", "#86efac"],
  athlete: ["#ffedd5", "#fdba74"],
  strength: ["#fee2e2", "#fca5a5"],
  bodybuilding: ["#ede9fe", "#c4b5fd"],
  sculpt: ["#fef9c3", "#fde047"],
};
const VARIANT_BG = [
  ["#e0f2fe", "#7dd3fc"], ["#fce7f3", "#f9a8d4"], ["#ecfccb", "#bef264"], ["#f5f5f4", "#d6d3d1"],
  ["#e0e7ff", "#a5b4fc"], ["#ffedd5", "#fdba74"], ["#ccfbf1", "#5eead4"], ["#fee2e2", "#fca5a5"],
  ["#fae8ff", "#e879f9"], ["#fef3c7", "#fcd34d"], ["#dbeafe", "#60a5fa"], ["#dcfce7", "#4ade80"],
];
const SKIN = ["#8d5a3b", "#c68642", "#e0ac69", "#f1c27d", "#a0673f", "#d9a06b"];
const SHORTS = ["#1f2937", "#1e3a8a", "#7c2d12", "#14532d", "#4c1d95", "#0f172a"];

function figure({ sw = 1, arm = 1, waist = 1, leg = 1, abs = 0, chest = 1 }, skin, shorts) {
  const cx = W / 2;
  const shY = 175, waistY = 330, hipY = 365;
  const shX = 62 * sw, wX = 42 * waist, hX = 50 * Math.max(1, (leg + 1) / 2) * Math.min(waist + 0.1, 1.1);
  const chestX = 58 * chest;
  const shade = "rgba(0,0,0,0.16)";
  const torso = `M ${cx - shX} ${shY}
    Q ${cx - chestX - 6} ${shY + 50} ${cx - wX} ${waistY}
    L ${cx - hX} ${hipY} L ${cx + hX} ${hipY} L ${cx + wX} ${waistY}
    Q ${cx + chestX + 6} ${shY + 50} ${cx + shX} ${shY}
    Q ${cx} ${shY - 26} ${cx - shX} ${shY} Z`;
  const armW = 24 * arm, armL = 165;
  const legW = 34 * leg;
  const delt = 18 * sw * Math.sqrt(arm);
  const armSvg = (side) => {
    const x = cx + side * (shX + armW * 0.25);
    const rot = side * 12;
    return `<g transform="rotate(${rot} ${x} ${shY + 8})">
      <rect x="${x - armW / 2}" y="${shY}" width="${armW}" height="${armL}" rx="${armW / 2}" fill="${skin}"/>
      <ellipse cx="${x}" cy="${shY + 58}" rx="${armW * 0.42}" ry="${26 * arm}" fill="${shade}" opacity="${Math.min(0.9, (arm - 1) * 1.6)}"/>
    </g>
    <circle cx="${cx + side * (shX - 4)}" cy="${shY + 10}" r="${delt}" fill="${skin}"/>`;
  };
  const legSvg = (side) => {
    const x = cx + side * (hX * 0.52);
    return `<rect x="${x - legW / 2}" y="${hipY - 20}" width="${legW}" height="${H - hipY + 30}" rx="${legW / 2}" fill="${skin}"/>
      <ellipse cx="${x}" cy="${hipY + 70}" rx="${legW * 0.34}" ry="${50 * leg}" fill="${shade}" opacity="${Math.min(0.8, (leg - 1) * 1.5)}"/>`;
  };
  let absSvg = "";
  if (abs > 0) {
    const rows = abs >= 3 ? 4 : abs + 1;
    const op = 0.12 + abs * 0.06;
    absSvg += `<line x1="${cx}" y1="${shY + 95}" x2="${cx}" y2="${waistY + 10}" stroke="#000" stroke-opacity="${op}" stroke-width="3" stroke-linecap="round"/>`;
    for (let i = 0; i < rows; i++) {
      const y = shY + 105 + i * 26;
      absSvg += `<line x1="${cx - 22}" y1="${y}" x2="${cx + 22}" y2="${y}" stroke="#000" stroke-opacity="${op}" stroke-width="3" stroke-linecap="round"/>`;
    }
  }
  const pecs = chest > 1.05
    ? `<path d="M ${cx - chestX + 10} ${shY + 50} Q ${cx - 20} ${shY + 82} ${cx - 3} ${shY + 60}" stroke="#000" stroke-opacity="${Math.min(0.3, (chest - 1) * 1.4)}" stroke-width="4" fill="none" stroke-linecap="round"/>
       <path d="M ${cx + chestX - 10} ${shY + 50} Q ${cx + 20} ${shY + 82} ${cx + 3} ${shY + 60}" stroke="#000" stroke-opacity="${Math.min(0.3, (chest - 1) * 1.4)}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : "";
  const neckW = 30 * Math.sqrt(sw);
  return `
    ${legSvg(-1)}${legSvg(1)}
    ${armSvg(-1)}${armSvg(1)}
    <rect x="${cx - neckW / 2}" y="${shY - 50}" width="${neckW}" height="60" rx="10" fill="${skin}"/>
    <path d="${torso}" fill="${skin}"/>
    ${pecs}${absSvg}
    <path d="M ${cx - hX - 2} ${hipY - 30} L ${cx + hX + 2} ${hipY - 30} L ${cx + hX * 1.1} ${hipY + 70} L ${cx + 4} ${hipY + 70} L ${cx} ${hipY + 30} L ${cx - 4} ${hipY + 70} L ${cx - hX * 1.1} ${hipY + 70} Z" fill="${shorts}"/>
    <circle cx="${cx}" cy="${shY - 78}" r="40" fill="${skin}"/>
    <path d="M ${cx - 40} ${shY - 84} Q ${cx} ${shY - 140} ${cx + 40} ${shY - 84} Q ${cx} ${shY - 108} ${cx - 40} ${shY - 84} Z" fill="#1c1917"/>
    <circle cx="${cx - 14}" cy="${shY - 76}" r="3.5" fill="#1c1917"/><circle cx="${cx + 14}" cy="${shY - 76}" r="3.5" fill="#1c1917"/>
    <path d="M ${cx - 10} ${shY - 58} Q ${cx} ${shY - 52} ${cx + 10} ${shY - 58}" stroke="#1c1917" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
}

function scene(art, [bg1, bg2], skin, shorts) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <circle cx="${W * 0.82}" cy="${H * 0.16}" r="46" fill="#fff" opacity="0.45"/>
    <rect y="${H * 0.86}" width="${W}" height="${H * 0.14}" fill="#000" opacity="0.06"/>
    ${figure(art, skin, shorts)}
  </svg>`;
}

const FORCE = process.argv.includes("--force");

async function write(file, svg) {
  if (!FORCE && fs.existsSync(path.join(OUT, file))) return 0;
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
  fs.writeFileSync(path.join(OUT, file), buf);
  return buf.length;
}

fs.mkdirSync(OUT, { recursive: true });
let total = 0, n = 0;
for (const [i, s] of STYLES.entries()) {
  const pal = CAT_PALETTE[s.category] ?? ["#f5f5f4", "#d6d3d1"];
  const skin = SKIN[i % SKIN.length], shorts = SHORTS[i % SHORTS.length];
  total += await write(`style-${s.slug}-before.webp`, scene({}, pal, skin, shorts));
  total += await write(`style-${s.slug}-after.webp`, scene(s.art, pal, skin, shorts));
  n += 2;
}
for (const sc of SHOWCASES) {
  const st = STYLES.find((s) => s.slug === sc.style);
  const v = sc.variant;
  const bg = VARIANT_BG[(v - 1) % VARIANT_BG.length];
  const skin = SKIN[(v * 5) % SKIN.length], shorts = SHORTS[(v * 7) % SHORTS.length];
  // 展示用“原图”略带个体差异
  const base = { sw: 0.96 + (v % 3) * 0.03, waist: 1 + (v % 4) * 0.04, leg: 0.97 + (v % 2) * 0.04 };
  total += await write(`showcase-${v}-before.webp`, scene(base, bg, skin, shorts));
  total += await write(`showcase-${v}-after.webp`, scene(st.art, bg, skin, shorts));
  n += 2;
}
console.log(`生成 ${n} 张示意图，共 ${(total / 1024).toFixed(1)} KB → ${OUT}`);
