// 把 base*.jpg / *-after.png 压缩为 public/seed/*.webp（600×800）
import fs from "node:fs";
import sharp from "sharp";
const jobs = JSON.parse(fs.readFileSync(new URL("./jobs.json", import.meta.url)));
const out = new URL("../../public/seed/", import.meta.url);
for (const j of jobs) {
  for (const [src, dst] of [[`${j.base}.jpg`, `${j.out}-before.webp`], [`${j.out}-after.png`, `${j.out}-after.webp`]]) {
    const buf = await sharp(new URL(src, import.meta.url).pathname).resize(600, 800, { fit: "cover" }).webp({ quality: 78 }).toBuffer();
    fs.writeFileSync(new URL(dst, out), buf);
  }
}
console.log(`写入 ${jobs.length * 2} 张 webp`);
