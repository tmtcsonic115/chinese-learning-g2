/* exam-core.js — 測驗系統的題庫與共用工具（exam.html 平板作答、exam-make.html 家長出題都用這一支）
   國語：data.json 等生字資料；數學：直接借 math.html 的單元出題；英語：直接借 eng.html 的單字與句子
   所以課本資料、單元題型在原本的頁面更新後，這裡會自動跟著更新
   題目格式：{t:'pick'|'num'|'text', s:'zh'|'ma'|'en'|'my', g:出題來源, tag:知識點, q:題目HTML, pic, opts, a, f, en, tip, w:紙本寫法} */
(()=>{
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),one=a=>a[rnd(0,a.length-1)];
const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip=h=>{const d=new DOMParser().parseFromString(String(h??''),'text/html');return d.body.textContent.replace(/\s+/g,' ').trim()};
const SUBJ={zh:['國語','📖'],ma:['數學','🔢'],mb:['數學 100 回','💯'],en:['英語','🔤'],my:['自己出的題','✍️']};
const pickQ=(right,others,o)=>{const L=mix([right,...others]);return {t:'pick',opts:L.map(esc),a:L.indexOf(right),...o}};

/* ================= 國語 ================= */
const ZT={zy:'看國字選注音',wz:'看注音選國字',sim:'相似字',poly:'多音字',rad:'部首',st:'筆畫數',mean:'字義'};
/* 換成另一個相似字也說得通的詞，不拿來出題，避免有兩個答案 */
const AMBI=new Set('座位 坐位 讓座 本來 未來 用力 畫家 漂浮 飄浮 打鬥 打鬧 親人 新人 新娘 娘子 打扮 圖像 乘坐'.split(' '));
/* 意思太接近，不要同時出現在字義題的選項 */
const SYN=['美麗妙','翅膀','蝴蝶','欣愉幸','聰明','冷涼寒冰冬','簡單','團聚','甜甘','等待期望','運動飄搖','步跨腳腿','打捧砍','只最','此是','排接','充滿','洋河','夜','現本原','屋居','象首','因為','往沿','全滿最','東西南北','衣服','念思','春冬月年季節'];
const near=(a,b)=>SYN.some(s=>s.includes(a)&&s.includes(b));
const DICT={};
async function zhData(file){if(!DICT[file])DICT[file]=fetch(file,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(file);return r.json()}).then(d=>{d.words=new Set();
  Object.values(d.lex||{}).forEach(l=>['s','e','i'].forEach(k=>(l[k]||[]).forEach(w=>d.words.add(w[0]))));
  (d.lessons||[]).forEach(l=>(l.sim||[]).forEach(g=>g.forEach(x=>x[1].split('、').forEach(w=>d.words.add(w)))));return d}).catch(e=>{delete DICT[file];throw e});return DICT[file]}
const SW={ㄓ:'ㄗ',ㄗ:'ㄓ',ㄔ:'ㄘ',ㄘ:'ㄔ',ㄕ:'ㄙ',ㄙ:'ㄕ',ㄋ:'ㄌ',ㄌ:'ㄋ',ㄈ:'ㄏ',ㄢ:'ㄤ',ㄤ:'ㄢ',ㄣ:'ㄥ',ㄥ:'ㄣ',ㄟ:'ㄞ',ㄞ:'ㄟ',ㄛ:'ㄡ',ㄡ:'ㄛ',ㄅ:'ㄆ',ㄆ:'ㄅ',ㄐ:'ㄑ',ㄑ:'ㄐ',ㄍ:'ㄎ',ㄎ:'ㄍ'};
const TN=['','ˊ','ˇ','ˋ'];
function zyAlt(z,n,must=[]){const t=TN.slice(1).find(x=>z.endsWith(x))||'',b=t?z.slice(0,-1):z;
  const tones=mix(TN.filter(x=>x!==t).map(x=>b+x)),snd=mix([...b].map((c,i)=>SW[c]?b.slice(0,i)+SW[c]+b.slice(i+1)+t:null).filter(Boolean));
  const out=[...new Set(must)].filter(x=>x!==z),pool=[];while(tones.length||snd.length){if(snd.length)pool.push(snd.shift());if(tones.length)pool.push(tones.shift())}
  pool.forEach(x=>{if(out.length<n&&x!==z&&!out.includes(x))out.push(x)});return out.slice(0,n)}
const mark=(w,c)=>esc(w).replace(c,`<u>${c}</u>`);
const once=(w,c)=>w.split(c).length===2;
/* 某課某字可用的詞：[詞, 這個字的注音] */
function wordsOf(d,c){const l=d.lex&&d.lex[c];if(!l)return [];return [...(l.s||[]),...(l.e||[])].map(([w,z])=>{const Z=z.split(' ');return [w,Z.length===[...w].length?Z[[...w].indexOf(c)]:null,w]}).filter(x=>x[1]&&once(x[0],c)&&!x[1].startsWith('˙'))}
function readings(d,c){return [...new Set(wordsOf(d,c).map(x=>x[1]))]}
const ZG={
  zy(d,l){const c=one([...l.chars]),W=wordsOf(d,c);if(!W.length)return;const [w,z]=one(W);
    return pickQ(z,zyAlt(z,3,readings(d,c).slice(0,2)),{q:`「${mark(w,c)}」的「${c}」，正確的注音是哪一個？`,k:w+c,tag:`${c}（${z}）`,say:`${w}的${c}，正確的注音是哪一個？`,nosay:1,tip:`「${w}」的「${c}」讀 ${z}`,w:{q:`寫出「${c}」的注音：${mark(w,c)}（　　　　）`}})},
  wz(d,l){const cs=[...l.chars],c=one(cs),W=wordsOf(d,c).filter(x=>!AMBI.has(x[0]));if(!W.length)return;const [w,z]=one(W);
    const sg=(l.sim||[]).find(g=>g.some(x=>x[0]===c))||[],ok=o=>o!==c&&!d.words.has(w.replace(c,o));
    const o=mix(sg.map(x=>x[0]).filter(ok)).slice(0,2);mix(cs).forEach(x=>{if(o.length<3&&ok(x)&&!o.includes(x)&&!readings(d,x).includes(z))o.push(x)});if(o.length<2)return;
    return pickQ(c,o,{q:`${esc(w).replace(c,`<span class="bz">${z}</span>`)}　空格裡要寫哪一個國字？`,k:w,tag:`寫字：${c}`,nosay:1,tip:`「${w}」要寫「${c}」`,w:{q:`看注音寫國字：${esc(w).replace(c,`（${z}　　　）`)}`}})},
  sim(d,l){if(!l.sim||!l.sim.length)return;const g=one(l.sim),cs=g.map(x=>x[0]),[c,ws]=one(g);
    const w=one(ws.split('、').filter(w=>once(w,c)&&!AMBI.has(w)&&!cs.some(o=>o!==c&&d.words.has(w.replace(c,o))))||[]);if(!w||cs.length<2)return;
    return pickQ(c,cs.filter(x=>x!==c).slice(0,3),{q:`「${esc(w).replace(c,'<span class="blk"></span>')}」　空格要填哪一個字？`,k:w,tag:`相似字：${cs.join('、')}`,nosay:1,tip:`正確的詞是「${w}」。${g.map(x=>`${x[0]}：${x[1]}`).join('；')}`,w:{q:`選字填空（${cs.join('、')}）：${esc(w).replace(c,'（　　）')}`}})},
  poly(d,l){const P=(l.poly||[]).map(p=>[p[0],p[1].flatMap(r=>r[1].split('、').filter(w=>once(w,p[0])).map(w=>[w,r[0]])),p[1].map(r=>r[0])]);
    [...l.chars].forEach(c=>{const r=readings(d,c);if(r.length>1&&!P.some(p=>p[0]===c))P.push([c,wordsOf(d,c),r])});const L=P.filter(p=>p[1].length);if(!L.length)return;
    const [c,W,R]=one(L),[w,z]=one(W);return pickQ(z,zyAlt(z,Math.max(2,R.length-1),R),{q:`「${mark(w,c)}」的「${c}」讀哪一個音？`,k:w+c,tag:`多音字：${c}`,nosay:1,tip:`「${w}」的「${c}」讀 ${z}`,w:{q:`寫出「${c}」的注音：${mark(w,c)}（　　　　）`}})},
  rad(d,l){const A=[...l.chars].filter(c=>d.chars[c]&&d.chars[c].r),c=one(A);if(!c)return;const r=d.chars[c].r;
    const all=[...new Set(d.lessons.flatMap(x=>[...x.chars]).map(x=>d.chars[x]&&d.chars[x].r).filter(Boolean))].filter(x=>x!==r&&!(r==='肉'&&x==='月')&&!(r==='月'&&x==='肉'));
    return pickQ(r,mix(all).slice(0,3),{q:`「${c}」的部首是哪一個？`,k:c,tag:`部首：${c}`,tip:`「${c}」的部首是「${r}」`,w:{q:`「${c}」的部首是（　　）`}})},
  st(d,l){const A=[...l.chars].filter(c=>d.chars[c]&&d.chars[c].n),c=one(A);if(!c)return;const n=d.chars[c].n;
    return {t:'num',q:`「${c}」總共有幾畫？`,f:[{pre:'',suf:'畫',a:n}],k:c,tag:`筆畫：${c}`,tip:`「${c}」有 ${n} 畫`}},
  mean(d,l){const M=c=>{let m=d.book&&d.book[c]&&d.book[c].m;if(!m)return '';m=m.split(/(?:在)?本課/)[0].replace(/^(動物名|植物名|量詞|助詞|介詞|稱謂)。/,'').split(c).join('○').trim();return m.length>=3&&m.length<=34?m:''};
    const A=[...l.chars].filter(M),c=one(A);if(!c)return;const o=mix([...l.chars]).filter(x=>x!==c&&!near(x,c)).slice(0,3);if(o.length<3)return;
    return pickQ(c,o,{q:`哪一個字的意思是：<br>「${esc(M(c))}」`,k:c,tag:`字義：${c}`,tip:`「${c}」：${M(c)}`,w:{q:`意思是「${esc(M(c))}」的字是（　　）　${[c,...o].sort().join('、')}`}})}
};

/* ================= 借用數學、英語頁面的出題資料 ================= */
const FR={};
function frame(src,ready){if(!FR[src])FR[src]=new Promise((ok,no)=>{const f=document.createElement('iframe');f.src=src+'?bank=1';f.setAttribute('aria-hidden','true');f.tabIndex=-1;f.style.cssText='position:fixed;left:-3000px;top:0;width:1000px;height:700px;border:0;visibility:hidden';
  const t0=Date.now(),t=setInterval(()=>{let r=null;try{r=ready(f.contentWindow)}catch(e){}if(r){clearInterval(t);ok(r)}else if(Date.now()-t0>20000){clearInterval(t);f.remove();delete FR[src];no(new Error(src+' 讀取逾時'))}},120);document.body.append(f)});return FR[src]}
const maBank=()=>frame('math.html',w=>w.__mu&&w.__mu.UN);
const enBank=()=>frame('eng.html',w=>{const x=w.eval('({T,UNIT,SENTS,SENT_Q,USE})');return x&&x.T&&x});
const canUse=q=>q&&!q.lay&&(q.t==='num'||q.t==='pick');
function maQ(UN,code){const s=UN.flatMap(u=>u.s.map(x=>[u,x])).find(x=>x[1][0]===code);if(!s)return;const r=s[1][2](),q=Array.isArray(r)?r[0]:r;if(!canUse(q))return;
  const o={t:q.t,q:q.q,pic:q.pic||'',note:q.note||'',say:q.say||'',tip:q.tip||'',k:q.q+(q.show||''),tag:s[1][1]};
  if(q.t==='num')o.f=q.f.map(f=>({pre:f.pre||'',suf:f.suf||'',a:f.a}));else{o.opts=q.opts.map(String);o.a=q.a}return o}
const maOk={};function maUsable(UN,code){if(!(code in maOk)){let n=0;for(let i=0;i<8;i++)try{if(maQ(UN,code))n++}catch(e){}maOk[code]=n>0}return maOk[code]}

/* ================= 英語 ================= */
const ET={e2c:'看英文選中文',c2e:'看圖選英文',lis:'聽英文選單字',sp:'拼出單字',sq:'情境對話',sm:'句子的意思'};
const ESYN=[['good','fine','OK'],['hi','hello'],['wave','high five','shake hands','fist bump'],['line up','Line up']];
const bare=s=>String(s).replace(/（[^）]*）/g,'').replace(/[\s，。！？、；／\/.,!?;]/g,'');
const clash=(a,b)=>a[0]===b[0]||ESYN.some(g=>g.includes(a[0])&&g.includes(b[0]))||bare(a[1])===bare(b[1]);
const EG={
  w(B,u){return (B.T[u]||[0,[]])[1].filter(w=>w[0]&&w[1])},
  /* 選項不夠時，從其他單元補 */
  opt(B,u,w,n){const o=[];[...mix(EG.w(B,u)),...mix(Object.values(B.T).flatMap(t=>t[1]))].forEach(x=>{if(o.length<n&&!clash(x,w)&&!o.some(y=>clash(x,y)))o.push(x)});return o},
  e2c(B,u){const w=one(EG.w(B,u));if(!w)return;return pickQ(w[1],EG.opt(B,u,w,3).map(x=>x[1]),{q:`<span class="en">${esc(w[0])}</span>　是什麼意思？`,en:w[0],k:w[0],tag:w[0],tip:`${w[0]}：${w[1]}`})},
  c2e(B,u){const w=one(EG.w(B,u));if(!w)return;return pickQ(w[0],EG.opt(B,u,w,3).map(x=>x[0]),{q:`<span class="em">${esc(w[2]||'')}</span>「${esc(w[1])}」的英文是哪一個？`,nosay:1,k:w[0],tag:w[0],tip:`${w[1]}：${w[0]}`})},
  lis(B,u){const w=one(EG.w(B,u));if(!w)return;return pickQ(w[0],EG.opt(B,u,w,3).map(x=>x[0]),{q:'按 🔊 聽一聽，是哪一個？',en:w[0],auto:1,k:w[0],tag:`聽力：${w[0]}`,tip:`聽到的是 ${w[0]}（${w[1]}）`,noprint:1})},
  sp(B,u){const W=EG.w(B,u).filter(w=>/^[a-z]{2,8}$/i.test(w[0])),U=W.filter(w=>B.USE.has(w[0])),w=one(U.length?U:W);if(!w)return;return {t:'text',kb:'en',a:w[0],q:`<span class="em">${esc(w[2]||'')}</span>「${esc(w[1])}」的英文怎麼拼？（${w[0].length} 個字母）`,nosay:1,k:w[0],tag:`拼字：${w[0]}`,tip:`${w[1]}：${w[0]}`}},
  pre(B,u){return ((B.UNIT[u]||{}).u||[]).map(String)},
  sq(B,u){const P=EG.pre(B,u),x=one(B.SENT_Q.filter(q=>P.some(p=>q[0].startsWith(p))));if(!x)return;return pickQ(x[3],x[4].filter(o=>o!==x[3]),{q:`<span class="en">${esc(x[1])}</span><br>${esc(x[2])}`,k:x[1]+x[2],tag:`對話：${x[1]}`,nosay:1,tip:`正確的說法：${x[3]}`})},
  sm(B,u){const P=EG.pre(B,u),ok=s=>!/[\/—／]/.test(s[1]+s[2]),all=B.SENTS.filter(ok),x=one(all.filter(s=>P.some(p=>s[0].startsWith(p))));if(!x)return;const z=s=>s[2].replace(/（[^）]*）/g,''),b=bare(x[2]),o=[];
    mix(all).forEach(s=>{const y=bare(s[2]);if(o.length<3&&!y.includes(b)&&!b.includes(y)&&!o.some(t=>bare(t)===y))o.push(z(s))});
    return pickQ(z(x),o,{q:`<span class="en">${esc(x[1])}</span><br>是什麼意思？`,en:x[1],k:x[1],tag:`句子：${x[1]}`,tip:`${x[1]} → ${z(x)}`})}
};

/* ================= 對外：範圍、出題 ================= */
async function grades(){const L=[{id:'k115-2a',name:'115 二上（康軒）',file:'data.json'},{id:'k115-3a',name:'115 三上（康軒）',file:'data-3a.json'}];const G={1:'一',2:'二',3:'三',4:'四',5:'五',6:'六'};
  try{const r=await fetch('grades.json?t='+Date.now(),{cache:'no-store'});(await r.json()).forEach(c=>{if(c&&c.id&&c.file&&!L.some(x=>x.id===c.id))L.push({id:c.id,name:`${c.yr||''} ${G[String(c.g)[0]]||c.g}${String(c.g)[1]==='b'?'下':'上'}（${c.ver||'康軒'}）`,file:c.file})})}catch(e){}return L}
async function scopes(s,file){
  if(s==='zh'){const d=await zhData(file||'data.json');return d.lessons.map(l=>({id:String(l.n),name:`第 ${l.n} 課 ${l.title}`}))}
  if(s==='ma'){const UN=await maBank();return UN.map(u=>({id:String(u.n),name:`${u.i} ${u.n} ${u.t}`,sub:u.s.filter(x=>maUsable(UN,x[0])).map(x=>({id:x[0],name:x[1]}))})).filter(u=>u.sub.length)}
  if(s==='mb')return M100.scopes();
  if(s==='en'){const B=await enBank();return Object.keys(B.UNIT).filter(k=>!B.UNIT[k].of).map(k=>({id:k,name:B.T[k][0]}))}
  return []}
const types=s=>s==='zh'?ZT:s==='en'?ET:{};
/* g：出題來源字串，弱點加強、換一題都用它再出同類題。zh|檔案|課|題型、ma|小節、en|單元|題型 */
async function make(g){const p=g.split('|');let q=null;
  if(p[0]==='zh'){const d=await zhData(p[1]),l=d.lessons.find(x=>String(x.n)===p[2]);q=l&&ZG[p[3]]&&ZG[p[3]](d,l);if(q)q.unit=`第 ${l.n} 課`}
  else if(p[0]==='ma'){const UN=await maBank();q=maQ(UN,p[1]);if(q)q.unit=`第 ${p[1].split('-')[0]} 單元`}
  else if(p[0]==='mb')q=M100.make(p[1]);
  else if(p[0]==='en'){const B=await enBank();q=EG[p[2]]&&EG[p[2]](B,p[1]);if(q)q.unit=String(B.T[p[1]][0]).split(' ')[0]}
  if(!q)return null;q.s=p[0];q.g=q.g||g;return q}
const keyOf=q=>q.g?`${q.s}:${q.g.split('|').pop()}:${q.k}`:`my:${q.k||q.q}`;
/* 從很多來源平均抽 n 題，不重複 */
async function gen(gs,n,used=new Set()){const out=[];let fail=0,i=0,L=mix(gs);if(!L.length)return out;
  while(out.length<n&&fail<Math.max(60,L.length*6)){if(i>=L.length){i=0;L=mix(L)}let q=null;try{q=await make(L[i++])}catch(e){fail+=5;if(fail>20)throw e}
    if(!q||used.has(keyOf(q))){fail++;continue}fail=Math.max(0,fail-1);used.add(keyOf(q));out.push(q)}
  return out}

/* ================= 自己出的題：一行一題  題目｜答案｜其他選項… ================= */
function parseMine(txt){const ok=[],bad=[];String(txt||'').split('\n').forEach((line,i)=>{if(!line.trim())return;const p=line.split(/[｜|]/).map(x=>x.trim()),[q,a,...o]=p;if(!q||!a){bad.push(i+1);return}
  const opts=[...new Set(o.filter(Boolean))].filter(x=>x!==a),b={s:'my',q:esc(q),k:q+a,tag:q.slice(0,16),unit:''};
  if(opts.length)ok.push({...pickQ(a,opts.slice(0,5),b)});else if(/^\d{1,6}$/.test(a))ok.push({t:'num',f:[{pre:'',suf:'',a:+a}],...b});else ok.push({t:'text',a,...b})});return {ok,bad}}

/* ================= 批改 ================= */
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s。．.,，!！?？'’]/g,'');
function right(q,v){if(v==null)return false;if(q.t==='pick')return v===q.a;if(q.t==='num')return q.f.every((f,i)=>v[i]!=null&&v[i]!==''&&+v[i]===+f.a);return String(q.a).split(/[\/／]/).some(a=>norm(a)===norm(v))&&norm(v)!==''}
const filled=(q,v)=>q.t==='pick'?v!=null:q.t==='num'?Array.isArray(v)&&q.f.every((f,i)=>v[i]!=null&&v[i]!==''):!!norm(v);
const numT=(q,v)=>q.f.map((f,i)=>`${strip(f.pre)}${v[i]===''||v[i]==null?'＿':v[i]}${strip(f.suf)}`).join(' ');
const optT=(q,i)=>{const t=strip(q.opts[i]);return t||`選項 ${i+1}`};
const ansText=q=>q.t==='pick'?optT(q,q.a):q.t==='num'?numT(q,q.f.map(f=>f.a)):String(q.a);
const yourText=(q,v)=>!filled(q,v)&&(q.t!=='num'||!v||!v.some(x=>x!==''&&x!=null))?'沒有作答':q.t==='pick'?optT(q,v):q.t==='num'?numT(q,v):String(v);

/* ================= 圖的樣式（和數學頁一樣的錢幣、時鐘、盤子…） ================= */
const CSS=`.qx u{text-decoration:none;border-bottom:.12em solid var(--red)}.qx .en{font-family:"Trebuchet MS",Verdana,sans-serif}.qx .em{font-size:1.5em;margin-right:.15em}
.qx .bz{display:inline-block;border:3px solid var(--red);border-radius:10px;padding:0 .3em;color:var(--red);font-size:.8em;margin:0 .1em}.qx .blk{display:inline-block;width:1.25em;height:1.25em;border:3px solid var(--red);border-radius:8px;vertical-align:-.25em;margin:0 .08em}
.qx svg{max-width:100%}.qx .clock{width:190px;height:190px}.qx .ck2{display:inline-grid;justify-items:center;gap:4px}.qx .pair{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}.qx .arr{font-size:36px;color:var(--red)}
.qx .vert{display:inline-grid;font-size:1.6em;font-weight:700;text-align:right;line-height:1.15;font-variant-numeric:tabular-nums}.qx .vert .op{border-bottom:5px solid var(--ink);padding-bottom:4px}
.qx .hops{display:flex;flex-wrap:wrap;gap:4px 6px;justify-content:center;align-items:center}.qx .hops span{background:#fff;border:2px solid var(--line);border-radius:10px;padding:2px 10px;font-size:20px}.qx .hops i{font-style:normal;color:var(--red)}
.qx .seq{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.qx .seq b{min-width:80px;padding:10px 8px;background:#fff;border:3px solid var(--line);border-radius:14px;font-size:32px;text-align:center}.qx .seq .hole{border-color:var(--red);color:var(--red)}
.qx .coins{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}.qx .coin{display:grid;place-items:center;width:68px;height:68px;border-radius:50%;font-weight:700;font-size:25px;border:4px solid #868e96;background:#dee2e6}.qx .c50{background:#ffd43b;border-color:#b08900}.qx .c1{background:#e8b27a;border-color:#a0662c;width:54px;height:54px}.qx .c5{width:60px;height:60px}.qx .c100{width:126px;border-radius:10px;background:#ffb3b3;border-color:#c92a2a}
.qx svg.wide{width:min(600px,100%)}.qx svg.cup{height:140px;width:auto}.qx svg.obj{width:130px;height:120px}.qx svg.shp{width:min(170px,28vw)}
.qx .grp{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.qx .plate{display:flex;flex-wrap:wrap;gap:6px;width:112px;justify-content:center;align-content:center;min-height:80px;border:3px solid var(--line);border-radius:40px;background:#fff;padding:12px}.qx .plate i{width:20px;height:20px;border-radius:50%;background:var(--red)}
.qx .figs{display:flex;gap:22px;flex-wrap:wrap;justify-content:center;align-items:flex-end}.qx .fig{display:inline-grid;justify-items:center;gap:4px}.qx .cell{cursor:pointer}
.qx .fr{display:inline-grid;justify-items:center;line-height:1.1;vertical-align:middle;font-size:.9em}.qx .fr b:first-child{border-bottom:3px solid var(--ink);padding:0 .25em}.qx .fr i{position:absolute;opacity:0;font-size:1px}.qx .tb{border-collapse:collapse;margin:6px auto;font-size:.95em}.qx .tb th,.qx .tb td{border:2px solid var(--ink);padding:4px 14px;background:#fff;text-align:center}.qx .tb tr td:last-child{letter-spacing:.08em}.qx .emo{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;font-size:2em;max-width:520px}`;
document.head.insertAdjacentHTML('beforeend',`<style>${CSS}</style>`);

/* ================= 列印（A4 直式，或 B4／B3 兩欄） ================= */
function printHTML(P,size,key){const no='①②③④⑤⑥';const two=size!=='A4';
  const li=P.qs.filter(q=>!q.noprint).map(q=>{let b;if(q.w)b=`<div class="t">${q.w.q}</div>`;else if(q.t==='pick')b=`<div class="t">（　　）${q.q}</div>${q.pic||''}<div class="o">${q.opts.map((o,i)=>`<span>${no[i]||i+1} ${o}</span>`).join('')}</div>`;
    else if(q.t==='num')b=`<div class="t">${q.q}</div>${q.pic||''}<div class="o">${q.f.map(f=>`<span>${f.pre}（　　　）${f.suf}</span>`).join('')}</div>`;else b=`<div class="t">${q.q}</div><div class="o">＿＿＿＿＿＿＿＿＿＿</div>`;
    return `<li class="qx">${b}</li>`}).join('');
  const an=P.qs.filter(q=>!q.noprint).map((q,i)=>`<span>${i+1}. ${q.t==='pick'&&!q.w?(no[q.a]||'')+' ':''}${esc(ansText(q))}</span>`).join('');
  return `<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>${esc(P.title)}</title><style>:root{--red:#333;--ink:#000;--line:#888;--sun:#ccc}@page{size:${size} ${two?'landscape':'portrait'};margin:13mm}body{font:${two?17:16}px/1.75 "BiauKai","DFKai-SB","標楷體","LXGW WenKai TC",serif;margin:0;color:#000}h1{font-size:24px;text-align:center;margin:0 0 6px}.nm{display:flex;justify-content:flex-end;gap:2em;margin-bottom:10px}ol{${two?'columns:2;column-gap:14mm;':''}margin:0;padding-left:2em}li{break-inside:avoid;margin:0 0 14px}.o{display:flex;flex-wrap:wrap;gap:2px 1.8em;align-items:center}.key{break-before:page}.key div{display:flex;flex-wrap:wrap;gap:4px 2em}${CSS}.qx .clock{width:120px;height:120px}.qx .bz{border:0;color:#000}</style></head><body><h1>${esc(P.title)}</h1><div class="nm"><span>姓名：＿＿＿＿＿＿</span><span>分數：＿＿＿＿</span></div><ol>${li}</ol>${key?`<section class="key"><h1>${esc(P.title)}　答案</h1><div>${an}</div></section>`:''}</body></html>`}

window.EX={rnd,one,mix,esc,strip,SUBJ,grades,scopes,types,make,gen,keyOf,parseMine,right,filled,ansText,yourText,printHTML,zhData,maBank,enBank,
 id:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6),
 ld(k,d){try{const v=localStorage.getItem('exam.'+k);return v?JSON.parse(v):d}catch(e){return d}},
 sv(k,v){try{if(v==null)localStorage.removeItem('exam.'+k);else localStorage.setItem('exam.'+k,JSON.stringify(v));return true}catch(e){return false}}};
})();
