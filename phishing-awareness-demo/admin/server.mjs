import http from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
const password=process.env.ADMIN_PASSWORD;
if(!password || password.length<12) throw new Error('Set ADMIN_PASSWORD to at least 12 characters');
const username=process.env.ADMIN_USER || 'admin';
const sessions=new Map();
const port=Number(process.env.PORT || 3000);
const secure=process.env.SECURE_COOKIE==='1'?'; Secure':'';
const ttl=30*60*1000;
const equal=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const page=(title,body)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f3ef;color:#253039;font:16px/1.5 system-ui,sans-serif}header{background:#303b43;color:white;padding:20px}main{max-width:920px;margin:32px auto;padding:0 16px}.panel{background:white;border:1px solid #dedbd5;border-radius:16px;padding:24px;margin-bottom:16px}.login{max-width:420px;margin:50px auto}label{display:block;margin-top:16px}input{display:block;width:100%;padding:12px;border:1px solid #aaa;border-radius:8px;font:inherit}button{background:#a84613;color:white;border:0;border-radius:8px;padding:12px 18px;font:inherit;font-weight:700;cursor:pointer;margin-top:16px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.metric{font-size:32px;font-weight:750}small{color:#666}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:12px 8px;border-bottom:1px solid #ddd}.scroll{overflow-x:auto}h1,h2{line-height:1.2}.notice{background:#fff0db;padding:12px;border-radius:8px}</style><header><strong>NorthBay · Campaign administration</strong></header><main>${body}</main></html>`;
const login=(error=false)=>page('Admin sign in',`<section class="panel login"><h1>Admin sign in</h1><p>Restricted competition dashboard.</p>${error?'<p role="alert">Invalid credentials.</p>':''}<form method="post" action="/login"><label>Username<input name="username" autocomplete="username" required></label><label>Password<input type="password" name="password" autocomplete="current-password" required></label><button type="submit">Sign in</button></form></section>`);
const dashboard=()=>page('Competition dashboard',`<h1>Competition overview</h1><p class="notice">Prototype · fictional sample results only. Database not connected.</p><div class="grid"><section class="panel"><small>Delivered</small><div class="metric">100</div></section><section class="panel"><small>Reported</small><div class="metric">72</div></section><section class="panel"><small>Clicked</small><div class="metric">18</div></section><section class="panel"><small>Pending</small><div class="metric">10</div></section></div><section class="panel"><h2>Sample participant results</h2><div class="scroll"><table><thead><tr><th>Participant</th><th>Outcome</th><th>Points</th></tr></thead><tbody><tr><td>Demo 001</td><td>Reported</td><td>100</td></tr><tr><td>Demo 002</td><td>Clicked</td><td>0</td></tr><tr><td>Demo 003</td><td>Reported</td><td>100</td></tr><tr><td>Demo 004</td><td>Pending</td><td>0</td></tr></tbody></table></div></section><form method="post" action="/logout"><button>Sign out</button></form>`);
const attempts=new Map();
http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('Content-Type','text/html; charset=utf-8');
const send=(status,body)=>{res.statusCode=status;res.end(body)};
const redirect=path=>{res.writeHead(303,{Location:path});res.end()};
const now=Date.now();for(const [k,v] of sessions)if(v<now)sessions.delete(k);for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);
const token=(req.headers.cookie||'').match(/(?:^|;\s*)nb_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
const authenticated=token&&sessions.has(token);
const path=new URL(req.url,'http://localhost').pathname;
if(req.method==='POST'&&req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)return send(403,'Forbidden')}catch{return send(403,'Forbidden')}}
if(req.method==='GET'&&(path==='/'||path==='/login'))return authenticated?redirect('/dashboard'):send(200,login());
if(req.method==='GET'&&path==='/dashboard')return authenticated?send(200,dashboard()):redirect('/login');
if(req.method==='POST'&&path==='/logout'){if(token)sessions.delete(token);res.setHeader('Set-Cookie','nb_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+secure);return redirect('/login')}
if(req.method==='POST'&&path==='/login'){
const ip=req.socket.remoteAddress;const old=attempts.get(ip)||{count:0,until:now+60000};if(old.count>=5)return send(429,'Too many attempts. Try again in a minute.');
if(!(req.headers['content-type']||'').startsWith('application/x-www-form-urlencoded'))return send(415,'Unsupported content type');
let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,'Request too large')}
const fields=new URLSearchParams(body);
if(!equal(fields.get('username')||'',username)||!equal(fields.get('password')||'',password)){old.count++;attempts.set(ip,old);return send(401,login(true))}
attempts.delete(ip);if(token)sessions.delete(token);const id=randomBytes(32).toString('hex');sessions.set(id,now+ttl);res.setHeader('Set-Cookie','nb_admin='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800'+secure);return redirect('/dashboard');
}
return send(404,'Not found');
}).listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Admin prototype listening on port '+port));
