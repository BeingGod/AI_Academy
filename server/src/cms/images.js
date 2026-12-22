// 把教程目录中 <关卡>/images/ 下被引用的图片上传到 Directus 文件库，并把正文里的相对地址改成 /cms/assets/<文件 id>。
// 文件名带内容哈希：内容没变时复用已有文件，内容变了就是新文件，不受浏览器缓存影响。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readFiles, uploadFiles } from '@directus/sdk';

const IMAGE_RE = /\]\(images\/([\w-]+\.(svg|png|jpg|webp))\)/g;
const TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export async function publishImages(cms, contentDir, raw, { dryRun = false } = {}) {
  const files = await cms.request(readFiles({ fields: ['id', 'filename_download'], limit: -1 }));
  const existing = new Map(files.map((file) => [file.filename_download, file.id]));
  const ids = new Map();
  let uploaded = 0;

  async function publish(slug, file, ext) {
    const source = path.join(contentDir, slug, 'images', file);
    if (!fs.existsSync(source)) throw new Error(`图片不存在：${slug}/images/${file}`);
    const data = fs.readFileSync(source);
    const hash = crypto.createHash('sha256').update(data).digest('hex').slice(0, 10);
    const name = `${slug}-${path.basename(file, `.${ext}`)}-${hash}.${ext}`;
    if (existing.has(name)) return existing.get(name);
    uploaded += 1;
    if (dryRun) return `new-${name}`;
    const form = new FormData();
    form.append('title', name);
    form.append('file', new Blob([data], { type: TYPES[ext] }), name);
    return (await cms.request(uploadFiles(form))).id;
  }

  for (const level of raw.stages.flatMap((stage) => stage.levels)) {
    for (const item of [...level.lessons, ...level.exercises, ...(level.challenge ? [level.challenge] : [])]) {
      for (const [, file, ext] of item.body.matchAll(IMAGE_RE)) {
        const key = `${level.slug}/${file}`;
        if (!ids.has(key)) ids.set(key, await publish(level.slug, file, ext));
      }
      item.body = item.body.replace(IMAGE_RE, (match, file) => `](/cms/assets/${ids.get(`${level.slug}/${file}`)})`);
    }
  }
  return { used: ids.size, uploaded };
}
