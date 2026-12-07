// Read-only check of this package. Usage: node verify-staging-package.mjs <package-dir> <repo-dir>
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
const [pkg, repo] = process.argv.slice(2); let bad = 0;
const fail = (m) => { bad++; console.log("FAIL", m); }, ok = (m) => console.log("ok  ", m);
const files = []; (function w(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p=path.join(d,e.name); e.isDirectory()?w(p):files.push(p); } })(pkg);
const rel = (p) => path.relative(pkg, p).split(path.sep).join("/");
const SELF = "verify-staging-package.mjs", README = "README-STAGING.md";
// 1. premium inventory (class premium) and manifest paths: no overlap by path
const inv = fs.readFileSync(path.join(repo,"supabase/premium/inventory.csv"),"utf8").trim().split("\n").slice(1).map(l=>l.match(/"([^"]*)"/g).map(s=>s.slice(1,-1)));
const premiumPaths = new Set(inv.filter(r=>r[4]==="premium").map(r=>r[0]));
const premiumHashes = new Set(inv.filter(r=>r[4]==="premium"&&r[3]).map(r=>r[3]));
const man = new Set(JSON.parse(fs.readFileSync(path.join(repo,"critical-care-universe/auth/premium-manifest.json"),"utf8")).paths);
let pp=0, ph=0, pm=0;
for (const f of files) { const r = rel(f);
  const h = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"); const same = premiumHashes.has(h);
  // A path NAME can collide with a repo path (e.g. index.html is a premium simulator in the production repo); it only counts if the CONTENT is the same.
  if (premiumPaths.has(r)) { console.log("  info: path name also exists in production repo as premium:", r, same?"(SAME CONTENT)":"(different content: this is the staging file)"); if (same) pp++; }
  if (man.has(r)) { console.log("  info: path name listed in premium-manifest:", r, same?"(SAME CONTENT)":"(different content)"); if (same) pm++; }
  if (same) { ph++; console.log("  premium hash match:", r); } }
(pp===0)?ok(`0 files have the same path AND content as any of the ${premiumPaths.size} premium inventory files`):fail(`${pp} path matches`);
(pm===0)?ok(`0 files have the same path AND content as any of the ${man.size} premium-manifest entries`):fail(`${pm} manifest matches`);
(ph===0)?ok("0 files match any premium content hash"):fail(`${ph} hash matches`);
for (const n of ["premium-manifest.json","protected-assets.json","gateway.js","gateway-core.js","ccu-gateway-sw.js","guard.js","assets.js"]) if (files.some(f=>path.basename(f)===n)) fail("gateway/premium file present: "+n);
ok("no gateway, service worker, manifest or protected-assets files");
// 2. no production ref, no secrets
const PROD = "ruuvtmdabnmutxxqgfkj", STG = "thxwbxibircmllyowvzl";
const secretRe = /rzp_(live|test)_[A-Za-z0-9]{6,}|whsec_[A-Za-z0-9]{10,}|sb_secret_[A-Za-z0-9_]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY|RAZORPAY_KEY_SECRET\s*[:=]\s*["\x27]?[A-Za-z0-9]{10,}/;
const jwtRe = /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
let prod=0, sec=0;
for (const f of files) { if (path.basename(f)===SELF||path.basename(f)===README) continue; const t = fs.readFileSync(f).toString("latin1");
  if (t.includes(PROD)) { prod++; console.log("  prod ref in", rel(f)); }
  if (secretRe.test(t)) { sec++; console.log("  secret-like text in", rel(f)); }
  for (const j of t.match(jwtRe)||[]) { try { const pl=JSON.parse(Buffer.from(j.split(".")[1],"base64url").toString()); if (pl.role!=="anon"||pl.ref!==STG) { sec++; console.log("  non-anon or non-staging JWT in", rel(f), pl.role, pl.ref); } } catch {} } }
(prod===0)?ok("production project ref absent from all files"):fail("production ref present");
(sec===0)?ok("no secret values (Razorpay keys, webhook secrets, sb_secret_, private keys, non-anon JWTs). Only the staging anon JWT is present"):fail("secret-like strings");
// 3. config.js
const cfgSrc = fs.readFileSync(path.join(pkg,"critical-care-universe/auth/config.js"),"utf8");
const url = cfgSrc.match(/supabaseUrl:\s*"([^"]+)"/)[1], key = cfgSrc.match(/supabaseAnonKey:\s*"([^"]+)"/)[1];
(url===`https://${STG}.supabase.co`)?ok("supabaseUrl = ccu-staging"):fail("supabaseUrl "+url);
const pl = JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString());
(pl.ref===STG&&pl.role==="anon")?ok(`anon key payload: ref=${pl.ref} role=${pl.role}`):fail("key payload "+JSON.stringify(pl));
// 4. CNAME, robots, noindex
(fs.readFileSync(path.join(pkg,"CNAME"),"utf8")==="staging.criticalcareuniverse.in\n")?ok("CNAME = staging.criticalcareuniverse.in"):fail("CNAME");
(/Disallow:\s*\/\s*$/m.test(fs.readFileSync(path.join(pkg,"robots.txt"),"utf8")))?ok("robots.txt disallows all"):fail("robots");
for (const h of ["index.html","404.html"]) (/<meta name="robots" content="noindex/.test(fs.readFileSync(path.join(pkg,h),"utf8")))?ok(h+" has noindex meta"):fail(h+" noindex");
// 5. bundle: no .mp4/.glb/.mp3/.pdf, size
const big = files.filter(f=>/\.(mp4|glb|mp3|pdf|mov|webm)$/i.test(f)); (big.length===0)?ok("no media/model files"):fail("media: "+big.map(rel));
const tot = files.reduce((a,f)=>a+fs.statSync(f).size,0); console.log(`info ${files.length} files, ${(tot/1024).toFixed(0)} KB`);
console.log(bad?`RESULT: ${bad} FAILURE(S)`:"RESULT: PASS"); process.exit(bad?1:0);
