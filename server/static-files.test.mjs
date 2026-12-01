import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { publicPath, staticHandler } from './static-files.mjs';

// Catch stale allowlists whenever a new root runtime script or stylesheet is added.
const html = await fs.readFile(new URL('../index.html', import.meta.url), 'utf8');
for (const [, file] of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)) {
  assert.equal(publicPath('/'+file),file,'runtime file denied: '+file);
}
const root = await fs.mkdtemp(path.join(os.tmpdir(), 'postech-static-'));
const data = path.join(root, 'content', 'private.json');
let server;
try {
  for (const dir of ['content', 'server', 'models', '.git']) await fs.mkdir(path.join(root, dir));
  for (const file of ['index.html', 'main.js', 'campus.json', 'models/tree.glb', 'server/node.js', 'server/data.json', '.git/config', 'content/private.json', 'content/private.json.tmp']) await fs.writeFile(path.join(root, file), file);
  await fs.symlink(data, path.join(root, 'content', 'alias.json'));
  await fs.symlink(path.join(root, 'server'), path.join(root, 'models', 'alias'));
  const handler = staticHandler(root, data);
  server = http.createServer((req,res) => handler(req,res,req.url.split('?')[0]));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const request = (url, method='GET') => new Promise((resolve,reject) => {
    const req = http.request({host:'127.0.0.1',port:server.address().port,path:url,method}, res => {
      let body=''; res.on('data', c => body += c); res.on('end', () => resolve({status:res.statusCode,body,headers:res.headers}));
    }); req.on('error',reject); req.end();
  });
  for (const url of ['/', '/main.js?v=1', '/campus.json', '/models/tree.glb']) assert.equal((await request(url)).status,200,url);
  for (const url of ['/server/data.json','/server/node.js','/.git/config','/content/private.json','/content/private.json.tmp','/content/alias.json','/models/alias/data.json','/content/%2e%2e/campus.json','/content/%00.json','/%E0%A4%A','/content%5cprivate.json','/missing.js']) assert.equal((await request(url)).status,404,url);
  assert.equal((await request('/main.js','POST')).status,405);
  const head=await request('/main.js','HEAD'); assert.equal(head.status,200); assert.equal(head.body,''); assert.equal(head.headers['x-content-type-options'],'nosniff');
  assert.equal(publicPath('/%6dain.js'),'main.js');
  assert.equal((await request('/')).body,'index.html');
  console.log('POSTECH static HTTP allowlist, private saves, symlinks, malformed paths and HEAD passed');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await fs.rm(root,{recursive:true,force:true});
}
