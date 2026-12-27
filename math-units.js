/* 課本單元練習：國小數學第三冊目次 10 個單元；第 8 單元「時間」與第 10 單元「面的大小比較」有教學與仿課本題型
   用到 math.html 的全域：$ $$ store S rnd say tone show views clockSVG finish Q */
(()=>{
const pickOne=a=>a[rnd(0,a.length-1)],mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const NM=['ㄅ','ㄆ','ㄇ'],JY=['甲','乙','丙'];
const hmT=(h,m)=>`${h} 點${m?` ${m} 分`:''}`;
const num=(q,ans,o={})=>({t:'num',q,f:[{pre:o.pre||'',suf:o.suf||'',a:ans}],show:o.show||`${q}（${ans}${o.suf||''}）`,...o});
const pick=(q,opts,a,o={})=>({t:'pick',q,opts,a,...o,show:o.show||`${q}（${o.at||opts[a]}）`});
/* 選項打亂：第一個是正確答案 */
const pickR=(q,opts,o={})=>{const right=opts[0],L=mix(opts);return pick(q,L,L.indexOf(right),{at:right,...o})};
const vert=(a,b,op)=>`<div class="vert"><div>${a}</div><div class="op">${op==='+'?'+':'−'}&nbsp;${b}</div></div>`;

/* ================= 圖 ================= */
const svg=(w,h,s,c='')=>`<svg class="${c}" viewBox="0 0 ${w} ${h}" style="max-width:100%">${s}</svg>`;
const coin=v=>`<span class="coin c${v}">${v}</span>`;
function ruler(a,b,max=15){const X=n=>24+n*40;let s=`<rect x="6" y="62" width="${X(max)+12}" height="62" rx="8" fill="#fff3c4" stroke="#c98a00" stroke-width="3"/>`;
  for(let i=0;i<=max;i++){s+=`<line x1="${X(i)}" y1="62" x2="${X(i)}" y2="86" stroke="#3b2418" stroke-width="3"/><text x="${X(i)}" y="112" text-anchor="middle" font-size="22" font-weight="700" fill="#3b2418">${i}</text>`;if(i<max)s+=`<line x1="${X(i)+20}" y1="62" x2="${X(i)+20}" y2="75" stroke="#3b2418" stroke-width="1.5"/>`}
  if(b!=null)s+=`<rect x="${X(a)}" y="26" width="${(b-a)*40}" height="24" rx="4" fill="#4dabf7" stroke="#1864ab" stroke-width="2"/><path d="M${X(a)} 26V62M${X(b)} 26V62" stroke="#1864ab" stroke-width="2" stroke-dasharray="4 4"/>`;
  return svg(X(max)+24,130,s,'wide')}
function clips(n){let s=`<rect x="10" y="10" width="${n*56}" height="26" rx="6" fill="#ff922b" stroke="#a84300" stroke-width="2"/>`;
  for(let i=0;i<n;i++)s+=`<rect x="${12+i*56}" y="50" width="52" height="20" rx="10" fill="none" stroke="#5c7cfa" stroke-width="5"/>`;return svg(n*56+20,80,s,'wide')}
function cup(level,w=80,c='#4dabf7'){const H=130,y=12+(H-6)*(1-level);return svg(w+20,150,`<rect x="12" y="${y}" width="${w-4}" height="${12+H-y}" fill="${c}"/><path d="M10 10V${H+12}H${w+10}V10" fill="none" stroke="#3b2418" stroke-width="5" stroke-linejoin="round"/>`,'cup')}
const dots=(a,b)=>`<div class="grp">${Array.from({length:b},()=>`<span class="plate">${'<i></i>'.repeat(a)}</span>`).join('')}</div>`;
const two=(l,r)=>`<div class="pair">${l}<span class="arr">➜</span>${r}</div>`;
const ck=(h,m,lab='')=>`<div class="ck2">${clockSVG(h,m)}${lab?`<b>${lab}</b>`:''}</div>`;
/* 立體物品：flat = 有沒有平面 */
const OBJ=[
 {n:'餅乾罐',flat:1,why:'上面和下面是平平的圓',s:'<path d="M35 32v66a35 13 0 0 0 70 0V32" fill="#3b5b7a"/><ellipse cx="70" cy="32" rx="35" ry="13" fill="#ff8fab" stroke="#fff" stroke-width="2"/>'},
 {n:'紙箱',flat:1,why:'有 6 個平平的面',s:'<path d="M20 48L70 26l50 22-50 24z" fill="#e6b980"/><path d="M20 48v46l50 24V72z" fill="#c98d4f"/><path d="M120 48v46l-50 24V72z" fill="#a86f35"/>'},
 {n:'長盒子',flat:1,why:'每一面都是平的',s:'<path d="M12 60l84-30 32 14-84 32z" fill="#b197fc"/><path d="M12 60v28l32 16V76z" fill="#7048e8"/><path d="M128 44v28l-84 32V76z" fill="#845ef7"/>'},
 {n:'三角盒',flat:1,why:'每一面都是平的',s:'<path d="M30 104L56 34l26 70z" fill="#ffd43b"/><path d="M56 34l44-12 26 66-44 16z" fill="#f59f00"/>'},
 {n:'骰子',flat:1,why:'有 6 個平平的面',s:'<rect x="34" y="34" width="72" height="72" rx="8" fill="#fff" stroke="#3b2418" stroke-width="4"/><circle cx="54" cy="54" r="7" fill="#e03131"/><circle cx="86" cy="54" r="7"/><circle cx="54" cy="86" r="7"/><circle cx="86" cy="86" r="7"/>'},
 {n:'生日帽',flat:1,why:'側面彎彎的，但下面的圓形底是平的',s:'<path d="M70 18L30 102a40 12 0 0 0 80 0z" fill="#69db7c"/><path d="M30 102a40 12 0 0 0 80 0" fill="none" stroke="#2b8a3e" stroke-width="3"/>'},
 {n:'皮球',flat:0,why:'整個都是圓圓彎彎的',s:'<circle cx="70" cy="70" r="46" fill="#ff922b"/><path d="M28 54q42 24 84 0M28 88q42-24 84 0" fill="none" stroke="#fff" stroke-width="4"/>'},
 {n:'雞蛋',flat:0,why:'整個都是彎彎的',s:'<path d="M70 20c26 0 40 40 40 58a40 38 0 0 1-80 0c0-18 14-58 40-58z" fill="#ffe8cc" stroke="#d9a066" stroke-width="3"/>'},
 {n:'彈珠',flat:0,why:'整個都是圓圓彎彎的',s:'<circle cx="70" cy="70" r="40" fill="#74c0fc" stroke="#1971c2" stroke-width="3"/><path d="M48 62q22-26 44 4-20 26-44-4z" fill="#e64980"/><circle cx="56" cy="50" r="7" fill="#fff"/>'}];
/* 平面圖形：給面積 A 畫出來（保證大小就是 A） */
const COL=['#ffb3c1','#b2e06a','#b197fc','#ffd166','#74c0fc'];
const poly=(p,c)=>`<polygon points="${p.map(x=>x.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="${c}" stroke="#3b2418" stroke-width="2.5"/>`;
const SHP={
 圓形:(A,c)=>`<circle r="${Math.sqrt(A/Math.PI).toFixed(1)}" fill="${c}" stroke="#3b2418" stroke-width="2.5"/>`,
 正方形:(A,c)=>{const s=Math.sqrt(A)/2;return poly([[-s,-s],[s,-s],[s,s],[-s,s]],c)},
 長方形:(A,c)=>{const h=Math.sqrt(A/1.7)/2,w=h*1.7;return poly([[-w,-h],[w,-h],[w,h],[-w,h]],c)},
 三角形:(A,c)=>{const s=Math.sqrt(4*A/Math.sqrt(3)),h=s*Math.sqrt(3)/2;return poly([[0,-h*.6],[s/2,h*.4],[-s/2,h*.4]],c)}};
const shapeSVG=(n,A,c)=>`<svg class="shp" viewBox="-85 -85 170 170">${SHP[n](A,c)}</svg>`;
/* 隨機連在一起的格子圖形 */
function omino(n,W,H){for(;;){const s=new Set([rnd(0,W-1)+','+rnd(0,H-1)]);let g=0;while(s.size<n&&g++<400){const [x,y]=pickOne([...s]).split(',').map(Number),[dx,dy]=pickOne([[1,0],[-1,0],[0,1],[0,-1]]),a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<W&&b<H)s.add(a+','+b)}
  const has=(x,y)=>s.has(x+','+y),hole=[...Array(W*H).keys()].some(i=>{const x=i%W,y=i/W|0;return !has(x,y)&&has(x-1,y)&&has(x+1,y)&&has(x,y-1)&&has(x,y+1)});
  if(s.size===n&&!hole){const L=[...s].map(k=>k.split(',').map(Number)),mx=Math.min(...L.map(p=>p[0])),my=Math.min(...L.map(p=>p[1]));return L.map(([x,y])=>[x-mx,y-my])}}}
function gridFig(name,cells,color,board){const w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1,U=46;
  return `<div class="fig"><svg viewBox="-3 -3 ${w*U+6} ${h*U+6}" style="width:${w*U+6}px">${cells.map(([x,y])=>`<g class="cell" data-tick><rect x="${x*U}" y="${y*U}" width="${U}" height="${U}" fill="${board?((x+y)%2?'#ffc9d6':'#c3ea8b'):color}" stroke="#3b2418" stroke-width="2"/><text x="${x*U+U/2}" y="${y*U+U/2+10}" text-anchor="middle" font-size="26" font-weight="700" fill="#c62f2f"></text></g>`).join('')}</svg><b>${name}</b></div>`}
const TICK='點格子可以打 ✓，數過的就不會重複數';

/* ================= 出題 ================= */
/* 1 200以內的數 */
const g11=()=>{const st=pickOne([1,1,10,5]),up=Math.random()<.7,a=up?rnd(60,200-4*st):rnd(60+4*st,200),L=[0,1,2,3,4].map(i=>a+(up?i:-i)*st),k=rnd(1,3);
  return num('看規律，空格是多少？',L[k],{pic:`<div class="seq">${L.map((v,i)=>i===k?'<b class="hole">？</b>':`<b>${v}</b>`).join('')}</div>`,show:L.join('、'),tip:st===1?`一個一個${up?'往上':'往下'}數。`:`每次${up?'多':'少'} ${st}。`,say:'看規律，空格是多少？'})};
const g12=()=>{const n=rnd(101,199),t=Math.floor(n/10)%10,o=n%10;return Math.random()<.5?num(`1 個百、${t} 個十、${o} 個一，合起來是多少？`,n,{tip:'百位寫百的個數、十位寫十的個數、個位寫一的個數。'}):{t:'num',q:`${n} 是幾個百、幾個十、幾個一？`,f:[{suf:'個百',a:1},{suf:'個十',a:t},{suf:'個一',a:o}],show:`${n}＝1 個百、${t} 個十、${o} 個一`,tip:'看百位、十位、個位的數字。'}};
const g13=()=>{for(;;){const c=[[100,rnd(0,1)],[50,rnd(0,2)],[10,rnd(0,5)],[5,rnd(0,3)],[1,rnd(0,4)]],s=c.reduce((a,[v,n])=>a+v*n,0);if(s<20||s>200)continue;const L=c.flatMap(([v,n])=>Array(n).fill(v));return num('一共有多少元？',s,{suf:'元',pic:`<div class="coins">${L.map(coin).join('')}</div>`,show:`${c.filter(x=>x[1]).map(([v,n])=>`${v}元×${n}`).join('、')}＝${s} 元`,tip:'從最大的錢開始加：先數 100、再 50、10、5、1。'})}};
const cmpS=(a,b)=>a>b?'＞':a<b?'＜':'＝';
const g14=()=>{const a=rnd(100,200),b=Math.random()<.12?a:Math.min(200,Math.max(90,a+pickOne([-30,-20,-10,-9,-3,-1,1,3,9,10,20,30]))),s=cmpS(a,b),O=['＞','＜','＝'];return pick(`比比看，中間要填什麼？`,O,O.indexOf(s),{pic:`<div class="expr">${a} ○ ${b}</div>`,show:`${a} ${s} ${b}`,tip:'先比百位，一樣再比十位，再一樣比個位。開口朝向大的數。'})};
/* 2 */
const g21=()=>{const a=rnd(12,89),b=rnd(11,89);return num('算算看',a+b,{pic:vert(a,b,'+'),show:`${a} + ${b} = ${a+b}`,tip:'先算個位，滿 10 要進位到十位。',say:`${a}加${b}等於多少？`})};
const g22=()=>{const a=rnd(31,99),b=rnd(11,a-5);return num('算算看',a-b,{pic:vert(a,b,'-'),show:`${a} − ${b} = ${a-b}`,tip:'先算個位，不夠減就向十位借 1 個十。',say:`${a}減${b}等於多少？`})};
const g23=()=>{const p=Math.random()<.5,a=rnd(20,60),b=rnd(11,p?39:a-6),v=p?a+b:a-b,c=v+pickOne([0,-10,-2,-1,1,2,10]),s=cmpS(v,c),O=['＞','＜','＝'];return pick('先算左邊，再比大小',O,O.indexOf(s),{pic:`<div class="expr" style="font-size:52px">${a} ${p?'+':'−'} ${b} ○ ${c}</div>`,show:`${a} ${p?'+':'−'} ${b} ${s} ${c}`,tip:`左邊先算出來，再跟 ${c} 比。`})};
/* 3 */
const g31=()=>{const n=rnd(3,9);return num('鉛筆和幾個迴紋針一樣長？',n,{suf:'個',pic:clips(n),show:`和 ${n} 個迴紋針一樣長`,tip:'一個接一個數，不要漏掉。'})};
const g32=()=>{const n=rnd(3,15);return num('藍色紙條長幾公分？',n,{suf:'公分',pic:ruler(0,n),show:`從 0 到 ${n}，長 ${n} 公分`,tip:'左邊對準 0，看右邊對到幾。'})};
const g33=()=>{const a=rnd(1,6),n=rnd(3,8);return Math.random()<.65?num('藍色紙條長幾公分？（不是從 0 開始喔）',n,{suf:'公分',pic:ruler(a,a+n),show:`從 ${a} 到 ${a+n}，有 ${n} 大格，長 ${n} 公分`,tip:'不是從 0 開始，要數有幾大格。'}):num(`從 ${a} 開始畫一條 ${n} 公分的線，要畫到哪個數字？`,a+n,{pic:ruler(),tip:`從 ${a} 開始，往右數 ${n} 大格。`})};
const g34=()=>{const a=rnd(15,60),b=rnd(11,a-3);return pickOne([()=>num(`紅緞帶長 ${a} 公分，藍緞帶長 ${b} 公分，接起來共長幾公分？`,a+b,{suf:'公分',tip:'接起來用加法。'}),()=>num(`紅緞帶長 ${a} 公分，藍緞帶長 ${b} 公分，紅的比藍的長幾公分？`,a-b,{suf:'公分',tip:'比多少用減法。'}),()=>num(`一條 ${a} 公分的繩子，剪掉 ${b} 公分，剩下幾公分？`,a-b,{suf:'公分',tip:'剪掉就是變少，用減法。'})])()};
/* 4 */
const g41=()=>{const a=rnd(12,50),b=rnd(11,45),c=a+b;return pickOne([[`${a} + （　） = ${c}`,b,`${c} − ${a}`],[`（　） + ${b} = ${c}`,a,`${c} − ${b}`],[`${c} − （　） = ${b}`,a,`${c} − ${b}`],[`（　） − ${a} = ${b}`,c,`${b} + ${a}`]].map(([t,v,h])=>()=>num('（　）裡是多少？',v,{pic:`<div class="expr" style="font-size:50px">${t}</div>`,show:t.replace('（　）',`（${v}）`),tip:`可以用 ${h} 算出來。`})))()};
const NAME=['小美','小明','姐姐','弟弟','爸爸'],THG=[['顆','糖果'],['張','貼紙'],['枝','鉛筆'],['個','餅乾'],['本','書']];
const g42=()=>{const a=rnd(31,80),b=rnd(12,a-8),N=pickOne(NAME),[u,t]=pickOne(THG);return pickOne([
  ()=>num(`${N}有一些${t}，給別人 ${b} ${u}後，剩下 ${a-b} ${u}。原來有幾${u}？`,a,{suf:u,tip:'把給出去的加回來。'}),
  ()=>num(`${N}原來有 ${b} ${u}${t}，又買了一些，現在有 ${a} ${u}。買了幾${u}？`,a-b,{suf:u,tip:'現在的減掉原來的。'}),
  ()=>pickR(`${a} − ${b} = ${a-b}，要驗算對不對，可以用哪個算式？`,[`${a-b} + ${b} = ${a}`,`${a} + ${b} = ${a+b}`,`${a-b} + ${a} = ${a-b+a}`],{tip:'減法可以用加法驗算：差加減數，要等於被減數。'})])()};
/* 5 */
const g51=()=>{if(Math.random()<.5){const L=mix([.3,.55,.85]),big=Math.random()<.5,v=big?.85:.3;return pick(`杯子一樣大，哪一杯的水最${big?'多':'少'}？`,L.map((l,i)=>`${cup(l)}<b>${JY[i]}</b>`),L.indexOf(v),{at:JY[L.indexOf(v)],tip:'杯子一樣大，看水面高低就知道。'})}
  const L=mix([44,72,104]),big=Math.random()<.5,v=big?104:44;return pick(`水面一樣高，哪一杯的水最${big?'多':'少'}？`,L.map((w,i)=>`${cup(.6,w)}<b>${JY[i]}</b>`),L.indexOf(v),{at:JY[L.indexOf(v)],tip:'水面一樣高的時候，杯子越粗，裝的水越多。'})};
const g52=()=>{const a=rnd(4,12),b=pickOne([a-3,a-2,a-1,a+1,a+2,a+3]),q=`用一樣大的小杯子裝水：甲瓶可以倒滿 ${a} 杯，乙瓶可以倒滿 ${b} 杯。`,T='杯子一樣大，倒出的杯數越多，容量越大。';
  return Math.random()<.5?pick(q+'哪一個瓶子的容量比較大？',['甲瓶','乙瓶','一樣大'],a>b?0:1,{tip:T}):num(q+'兩瓶相差幾杯？',Math.abs(a-b),{suf:'杯',tip:'大的減小的。'})};
/* 6 */
const g61=()=>{const a=rnd(12,45),b=rnd(8,30),c=rnd(8,30),[u,t]=pickOne(THG);return num(`紅盒有 ${a} ${u}${t}，藍盒有 ${b} ${u}，綠盒有 ${c} ${u}，一共有幾${u}？`,a+b+c,{suf:u,show:`${a} + ${b} + ${c} = ${a+b+c}`,tip:`先算 ${a} + ${b}，再加 ${c}。`})};
const g62=()=>{const b=rnd(8,25),c=rnd(8,25),a=b+c+rnd(5,40),[u,t]=pickOne(THG);return num(`有 ${a} ${u}${t}，上午用掉 ${b} ${u}，下午又用掉 ${c} ${u}，剩下幾${u}？`,a-b-c,{suf:u,show:`${a} − ${b} − ${c} = ${a-b-c}`,tip:`先算 ${a} − ${b}，再減 ${c}。`})};
const g63=()=>{const a=rnd(25,60),b=rnd(8,a-6),c=rnd(6,35);return Math.random()<.5?num(`公車上有 ${a} 人，下車 ${b} 人，又上車 ${c} 人，現在有幾人？`,a-b+c,{suf:'人',show:`${a} − ${b} + ${c} = ${a-b+c}`,tip:'下車用減，上車用加。'}):num(`媽媽有 ${a} 元，爸爸又給她 ${c} 元，買菜用掉 ${b} 元，剩下幾元？`,a+c-b,{suf:'元',show:`${a} + ${c} − ${b} = ${a+c-b}`,tip:'給的用加，用掉的用減。'})};
/* 7、9 乘法 */
const mulQ=T=>()=>{const a=pickOne(T),b=rnd(1,9);return num('算算看',a*b,{pic:`<div class="expr">${a} × ${b}</div>`,show:`${a} × ${b} = ${a*b}`,tip:b>1?`${a} × ${b-1} = ${a*(b-1)}，再多 1 個 ${a}。`:`1 個 ${a} 就是 ${a}。`,say:`${a}乘以${b}等於多少？`})};
const g71=()=>{const a=pickOne([2,3,4,5]),b=rnd(2,6);return pickOne([()=>num(`一盤有 ${a} 個，有 ${b} 盤，一共有幾個？`,a*b,{suf:'個',pic:dots(a,b),tip:`${Array(b).fill(a).join(' + ')}`}),()=>num(`${a} 的 ${b} 倍是多少？`,a*b,{pic:dots(a,b),tip:`${a} 的 ${b} 倍就是 ${b} 個 ${a}。`}),()=>num(`${Array(b).fill(a).join(' + ')} 是 ${a} 的幾倍？`,b,{suf:'倍',tip:`數一數有幾個 ${a}。`})])()};
const mulW=T=>()=>{const a=pickOne(T),b=rnd(2,9),[x,y,z]=pickOne([['一盒彩色筆有','枝','盒'],['一包餅乾有','片','包'],['一張桌子坐','人','張桌子'],['一束花有','朵','束']]);
  if(Math.random()<.3)return pickR(`${x} ${a} ${y}，${b} ${z}共有幾${y}？要用哪個算式？`,[`${a} × ${b}`,`${a} + ${b}`,`${a} × ${b+1}`],{tip:`有 ${b} 個 ${a}。`});
  return num(`${x} ${a} ${y}，${b} ${z}共有幾${y}？`,a*b,{suf:y,show:`${a} × ${b} = ${a*b}（${y}）`,tip:`${a} 的 ${b} 倍，${a} × ${b}。`})};
/* 8 時間 */
const readTip=(h,m)=>`短針${m?`在 ${h} 和 ${h%12+1} 中間，是 ${h} 點多`:`正好指著 ${h}`}；長針從 12 開始，5、10、15…數到長針。`;
const g81=()=>pickOne([
  ()=>pickR('短針是用來看什麼的？',['幾點','幾分','星期幾'],{pic:ck(rnd(1,12),0),tip:'短針又叫時針，看「幾點」。'}),
  ()=>pickR('長針是用來看什麼的？',['幾分','幾點','幾月'],{pic:ck(rnd(1,12),rnd(1,11)*5),tip:'長針又叫分針，看「幾分」。'}),
  ()=>num('長針走 1 小格是幾分鐘？',1,{suf:'分鐘',pic:ck(12,1),tip:'最小的一格就是 1 分鐘。'}),
  ()=>num('長針從一個數字走到下一個數字（1 大格），是幾分鐘？',5,{suf:'分鐘',pic:ck(12,5),tip:'1 大格裡面有 5 小格。'}),
  ()=>num('長針走 1 圈是幾分鐘？',60,{suf:'分鐘',pic:ck(12,0),tip:'一圈有 60 小格。'}),
  ()=>num('長針走 1 圈，短針走 1 大格，是經過幾小時？',1,{suf:'小時',pic:ck(1,0),tip:'60 分鐘就是 1 小時。'}),
  ...Array(5).fill(()=>{const k=rnd(1,11);return num(`長針指著 ${k}，是幾分？`,k*5,{suf:'分',pic:ck(rnd(1,12),k*5),tip:`從 12 開始，一大格 5 分，數 ${k} 大格：5、10、15…`})}),
  ...Array(3).fill(()=>{const h=rnd(1,12),m=rnd(2,10)*5;return num(`短針在 ${h} 和 ${h%12+1} 的中間，是幾點多？`,h,{suf:'點多',pic:ck(h,m),tip:'短針走過哪個數字，就是那個數字的幾點多。'})})])();
const randT=()=>{const r=Math.random();return [rnd(1,12),r<.12?0:r<.25?30:r<.72?rnd(1,11)*5:rnd(1,59)]};
const g82=()=>{const [h,m]=randT();if(Math.random()<.6)return {t:'num',q:'現在是幾點幾分？',pic:ck(h,m),f:[{suf:'點',a:h},{suf:'分',a:m}],show:hmT(h,m),tip:readTip(h,m)};
  const M=rnd(1,11)*5,opt=[[h,M],[M/5,(h%12)*5],[h%12+1,M],[h,(M+15)%60],[(h+10)%12+1,M]],L=[],seen=new Set();opt.forEach(([a,b])=>{const k=a+':'+b;if(!seen.has(k)&&L.length<4){seen.add(k);L.push(ck(a,b))}});
  return pickR(`哪一個時鐘是 ${hmT(h,M)}？`,L,{at:hmT(h,M),show:`找出 ${hmT(h,M)} 的時鐘`,tip:`先看短針：過了 ${h}、還沒到 ${h%12+1}；再看長針有沒有指著 ${M/5}。`,wide:1})};
const g8e=()=>{const h=rnd(1,12),m=pickOne([0,30]);return {t:'num',q:'現在是幾點幾分？',pic:ck(h,m),f:[{suf:'點',a:h},{suf:'分',a:m}],show:hmT(h,m),tip:readTip(h,m)}};
const g8s=()=>{const h=rnd(1,12),m=Math.random()<.15?0:rnd(1,11)*5;return {t:'set',q:`把時鐘撥到 ${hmT(h,m)}`,h,m,show:`撥到 ${hmT(h,m)}`,tip:`長針要指著 ${m/5||12}，短針${m?`在 ${h} 和 ${h%12+1} 中間`:`正好指著 ${h}`}。`}};
const ap=t=>t<12?`上午 ${t} 時`:t===12?'中午 12 時':`下午 ${t-12} 時`,h12=t=>(t+11)%12+1;
const hops=L=>`<div class="hops">${L.map(x=>`<span>${x}</span>`).join('<i>➜</i>')}</div>`;
const g83h=()=>{const a=rnd(7,15),n=rnd(2,6),b=a+n,H=hops(Array.from({length:n+1},(_,i)=>ap(a+i)));if(Math.random()<.65)return num(`從${ap(a)}到${ap(b)}，經過幾小時？`,n,{suf:'小時',pic:two(ck(h12(a),0,ap(a)),ck(h12(b),0,ap(b))),tip:`一小時一小時數，數有幾個箭頭：${H}`});
  return num(`${ap(a)}開始，過 ${n} 小時是${b>12?'下午':b===12?'中午':'上午'}幾時？`,h12(b),{suf:'時',pic:ck(h12(a),0,ap(a)),show:`${ap(a)}過 ${n} 小時是${ap(b)}`,tip:`一小時一小時往後數：${hops([ap(a),...Array.from({length:n},(_,i)=>i<n-1?ap(a+i+1):'？')])}`})};
const g83m=()=>{const h=rnd(1,12),five=Math.random()<.75,s=five?5:1,k=five?rnd(2,8):rnd(3,9),a=five?rnd(0,11-k)*5:rnd(1,50),n=k*s,b=a+n,H=hops(Array.from({length:k+1},(_,i)=>`${a+i*s} 分`));
  if(Math.random()<.7)return num(`從 ${hmT(h,a)}到 ${hmT(h,b)}，經過幾分鐘？`,n,{suf:'分鐘',pic:two(ck(h,a,hmT(h,a)),ck(h,b,hmT(h,b))),tip:`${five?'一大格 5 分鐘，5 個 5 個數':'一小格 1 分鐘，一格一格數'}：${H}`});
  return num(`${hmT(h,a)}開始寫功課，寫了 ${n} 分鐘，是 ${h} 點幾分寫完？`,b,{suf:'分',pic:ck(h,a,hmT(h,a)),show:`${hmT(h,a)}過 ${n} 分鐘是 ${hmT(h,b)}`,tip:`長針從 ${a} 分往前走 ${n} 分鐘。`})};
/* 10 面的大小比較 */
const gFlat=()=>{const F=mix(OBJ.filter(o=>o.flat)).slice(0,rnd(2,4)),R=mix(OBJ.filter(o=>!o.flat)).slice(0,6-F.length>2?rnd(2,3):2),L=mix([...F,...R]);
  return {t:'multi',q:'哪些東西有平面？圈圈看（可以選很多個）',items:L.map(o=>({h:svg(140,130,o.s,'obj')+`<b>${o.n}</b>`,ok:!!o.flat})),show:`有平面的是：${F.map(o=>o.n).join('、')}`,tip:'摸起來平平的、可以平放在桌上不會滾來滾去的那一面，就是平面。',why:L.map(o=>`${o.n}：${o.why}`).join('<br>')}};
const g3=()=>{const A=mix([2300,4200,7600]),N=mix(Object.keys(SHP)).slice(0,3),C=mix(COL);return {A,N,h:N.map((n,i)=>shapeSVG(n,A[i],C[i]))}};
const gBS=()=>{const {A,N,h}=g3(),b=A.indexOf(7600),s=A.indexOf(2300);return {t:'bs',q:'面最大的打 ✓，面最小的畫 ○',items:h,b,s,show:`最大 ✓ 是${N[b]}，最小 ○ 是${N[s]}`,tip:'先找「最大」的打 ✓，再找「最小」的畫 ○，中間那個不用寫。'}};
const PSH=[[[-60,40],[-20,-40],[35,-40],[60,40]],[[-55,45],[-55,-45],[10,-45],[60,45]],[[-60,20],[0,-50],[60,20],[30,48],[-30,48]],[[-62,42],[0,-52],[62,42]],[[-60,-34],[60,-34],[60,34],[-60,34]]];
const gLay=()=>{const p=pickOne(PSH),r=Math.random(),f=r<.18?1:rnd(68,82)/100,big=r<.18?2:rnd(0,1),sz=[big===1?f:1,big===0?f:1],c=mix(COL).slice(0,2),rot=pickOne([40,90,140,-60]);
  const P=i=>`<g class="lay l${i}" data-r="${i?rot:0}">${poly(p.map(([x,y])=>[x*sz[i],y*sz[i]]),c[i])}<text y="10" text-anchor="middle" font-size="26" font-weight="700" fill="#3b2418">${NM[i]}</text></g>`;
  const up=big===1?0:1; /* 小的疊在上面 */
  return pick('比一比，ㄅ 和 ㄆ 哪一個的面比較大？',['ㄅ','ㄆ','一樣大'],big,{pic:`<svg class="laybox" viewBox="-170 -90 340 180" data-rot="${rot}">${P(1-up)}${P(up)}</svg><button class="btn" type="button" data-lay>🔍 疊疊看</button>`,tip:'按「疊疊看」：露出來的那一個比較大；剛剛好蓋住就是一樣大。',show:`ㄅ 和 ㄆ：${['ㄅ 的面比較大','ㄆ 的面比較大','一樣大'][big]}`,lay:1})};
const cnt3=()=>{for(;;){const n=[rnd(4,10),rnd(4,10),rnd(4,10)];if(new Set(n).size===3)return n}};
const grpQ=(names,n,pic,first)=>{const M=Math.max(...n),m=Math.min(...n),why=names.map((x,i)=>`${x} ${n[i]} 個`).join('、');
  const ask=(big)=>pick(`哪一個圖的面最${big?'大':'小'}？`,names,n.indexOf(big?M:m),{pic,note:`（${why}）`,show:`${why}，面最${big?'大':'小'}的是${names[n.indexOf(big?M:m)]}`,tip:`格子一樣大，格子數最${big?'多':'少'}的，面就最${big?'大':'小'}。題目問的是最「${big?'大':'小'}」喔！`,grp:1});
  return [{t:'num',q:first,pic,note:TICK,f:names.map((x,i)=>({pre:x,suf:'個',a:n[i]})),show:why,tip:'數過的格子點一下打 ✓，再數一次。'},...mix([ask(true),ask(false)])]};
const gTile=()=>{const n=cnt3();return grpQ(NM,n,`<div class="figs">${n.map((k,i)=>gridFig(NM[i],omino(k,4,3),'',true)).join('')}</div>`,'ㄅ、ㄆ、ㄇ 排上小方格，各排了幾個？')};
const gGrid=()=>{const n=cnt3(),C=['#b2e06a','#ff9eb5','#ffd166'];return grpQ(JY,n,`<div class="figs">${n.map((k,i)=>gridFig(JY[i],omino(k,4,4),C[i],false)).join('')}</div>`,'數一數，甲、乙、丙各和幾個小格子一樣大？')};
const gThink=()=>{const a=rnd(5,12),b=pickOne([a-2,a-1,a,a+1,a+3]),q=`用一樣大的小方格來排：桌墊排了 ${a} 個，書本封面排了 ${b} 個。`;return pickOne([
  ()=>pick(q+'哪一個的面比較大？',['桌墊','書本封面','一樣大'],a>b?0:a<b?1:2,{tip:'小方格一樣大，排得越多，面越大。'}),
  ()=>a===b?gThink():num(q+'相差幾個小方格？',Math.abs(a-b),{suf:'個',tip:'大的減小的。'}),
  ()=>pickR('桌子和黑板都搬不動，不能疊在一起，要怎麼比哪一個的面比較大？',['用一樣大的紙去排，數張數','用眼睛隨便猜','看哪一個比較高'],{tip:'不能疊，就用一樣大的東西去排，再數數量。'})])()};
const gBook=()=>[gFlat(),gBS(),gLay(),...gTile(),...gGrid()];

/* ================= 單元表 ================= */
const UN=[
 {n:1,t:'200 以內的數',i:'🔢',s:[['1-1','數到 200',g11],['1-2','幾個百、幾個十、幾個一',g12],['1-3','付錢',g13],['1-4','數的大小比較',g14]]},
 {n:2,t:'二位數的加減法',i:'➕',s:[['2-1','二位數的加法',g21],['2-2','二位數的減法',g22],['2-3','等於、大於和小於',g23]]},
 {n:3,t:'認識公分',i:'📏',s:[['3-1','個別單位',g31],['3-2','認識公分',g32],['3-3','量一量，畫一畫',g33],['3-4','長度的加減',g34]]},
 {n:4,t:'加減應用',i:'🧩',s:[['4-1','加法和減法的關係',g41],['4-2','解題和驗算',g42]]},
 {n:5,t:'容量',i:'🥛',s:[['5-1','認識容量',g51],['5-2','容量的比較',g52]]},
 {n:6,t:'加減兩步驟',i:'🪜',s:[['6-1','加法兩步驟',g61],['6-2','減法兩步驟',g62],['6-3','加減兩步驟',g63]]},
 {n:7,t:'乘法（一）',i:'✖️',s:[['7-1','幾的幾倍',g71],['7-2','2 和 5 的乘法',mulQ([2,5])],['7-3','4 的乘法',mulQ([4])],['7-4','8 的乘法',mulQ([8])],['7-5','乘法的應用',mulW([2,4,5,8])]]},
 {n:8,t:'時間',i:'🕒',learn:'clock',s:[['8-1','認識鐘面',g81],['8-2a','整點和半點（簡單）',g8e],['8-2','報讀時刻',g82],['8-2b','自己撥時鐘',g8s],['8-3','經過幾小時',g83h],['8-3b','經過幾分鐘',g83m]]},
 {n:9,t:'乘法（二）',i:'✖️',s:[['9-1','3 的乘法',mulQ([3])],['9-2','6 的乘法',mulQ([6])],['9-3','7 的乘法',mulQ([7])],['9-4','9 的乘法',mulQ([9])],['9-5','乘法的應用',mulW([3,6,7,9])]]},
 {n:10,t:'面的大小比較',i:'🔲',learn:'area',s:[['10-1','哪些東西有平面',gFlat],['10-1b','最大打 ✓、最小畫 ○',gBS],['10-1c','疊疊看，比大小',gLay],['10-2','排小方格比大小',gTile,9],['10-2b','數格子比大小',gGrid,9],['10-2c','想一想',gThink],['10-p','練習園地（仿課本 146～147 頁）',gBook,9]]}];
const PR=()=>store.get('uprog',{}),lab=c=>c.replace(/-p$/,'').replace(/[a-c]$/,'');

/* ================= 畫面 ================= */
document.head.insertAdjacentHTML('beforeend',`<style>
.card.hot{border-color:var(--red);background:#fff}
.un{display:inline-block;font-style:normal;font-size:19px;font-weight:700;color:#fff;background:var(--red);border-radius:8px;padding:0 10px;line-height:1.5}
.ucards .card b{white-space:nowrap}
.hh{margin:0 0 10px;font-size:30px}.ucards+.hh{margin-top:22px}.tc{margin-bottom:18px}.tc:not(:has(.card:not(.hidden))){display:none}
.ucards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px}
.ucards .card{min-height:92px;padding:10px 14px;gap:12px}.ucards .card b{font-size:25px;line-height:1.3}.ucards .card span{font-size:18px}.ucards .card .ic{width:60px;height:60px;font-size:32px;border-radius:14px}
#home>.cards .card{min-height:120px}#home>.cards .card b{font-size:32px}#home>.cards .card .ic{width:78px;height:78px}
.sk{display:grid;gap:12px;margin-top:14px}.sk button{display:flex;gap:14px;align-items:center;text-align:left;min-height:76px;border:3px solid var(--line);border-radius:18px;background:#fff;padding:8px 18px;font-size:27px}
.sk button em{font-style:normal;font-weight:700;color:var(--red);min-width:2.6em}.sk button span{flex:1}.sk button small{font-size:20px;color:var(--soft);white-space:nowrap}.sk .all{background:var(--sun);border-color:var(--sun);font-weight:700}
#uplay .q{min-height:300px}.uq{font-size:32px;font-weight:700;line-height:1.45}.uq button{border:0;background:none;font-size:30px;vertical-align:middle;min-width:52px;min-height:52px}
.play.solo{grid-template-columns:1fr}
.flds{display:flex;gap:10px 22px;flex-wrap:wrap;justify-content:center;font-size:34px;font-weight:700}.flds label{display:inline-flex;gap:8px;align-items:center}
.flds button{min-width:104px;height:78px;border:4px solid var(--line);border-radius:16px;background:#fff;color:var(--red);font-size:44px;font-weight:700}.flds button.on{border-color:var(--red);background:#fff4ee}.flds button.bad{border-color:var(--bad);background:#fff0f0}
.opts{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;width:100%}.opts button{min-width:130px;min-height:84px;border:4px solid var(--line);border-radius:18px;background:#fff;font-size:32px;font-weight:700;padding:8px 18px;display:grid;place-items:center}
.opts button.on{border-color:var(--red);background:#fff4ee}.opts button.good{border-color:#2f9e44;background:#ebfbee}.opts button.bad{border-color:var(--bad);background:#fff0f0}.opts b{font-size:26px}
.opts .ck2 .clock{width:190px;height:190px}.ck2{display:grid;justify-items:center;gap:4px}.ck2 .clock{width:min(290px,62vw);height:min(290px,62vw)}.ck2 b{font-size:26px}
.pair{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}.pair .clock{width:min(220px,38vw);height:min(220px,38vw)}.arr{font-size:44px;color:var(--red)}
.hops{display:flex;flex-wrap:wrap;gap:4px 6px;justify-content:center;align-items:center;margin-top:6px}.hops span{background:#fff;border:2px solid var(--line);border-radius:10px;padding:2px 10px;font-size:23px;color:var(--ink)}.hops i{font-style:normal;color:var(--red)}
.tipb{background:#fff7e0;border:3px dashed var(--sun);border-radius:16px;padding:10px 16px;font-size:25px;color:var(--ink);font-weight:400;text-align:left}
.fb .btn{margin-top:10px}.seq{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.seq b{min-width:96px;padding:14px 8px;background:#fff;border:3px solid var(--line);border-radius:14px;font-size:38px}.seq .hole{border-color:var(--red);color:var(--red)}
.coins{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}.coin{display:grid;place-items:center;width:76px;height:76px;border-radius:50%;font-weight:700;font-size:28px;border:4px solid #868e96;background:#dee2e6}.c50{background:#ffd43b;border-color:#b08900}.c1{background:#e8b27a;border-color:#a0662c;width:60px;height:60px}.c5{width:66px;height:66px}.c100{width:140px;border-radius:10px;background:#ffb3b3;border-color:#c92a2a}
svg.wide{width:min(660px,100%)}svg.cup{height:150px;width:auto}.grp{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}.plate{display:flex;flex-wrap:wrap;gap:6px;width:112px;justify-content:center;align-content:center;min-height:84px;border:3px solid var(--line);border-radius:40px;background:#fff;padding:12px}.plate i{width:22px;height:22px;border-radius:50%;background:var(--red)}
svg.obj{width:140px;height:130px}svg.shp{width:min(190px,28vw)}.bs{display:grid;justify-items:center;gap:6px}.bs button{width:84px;height:84px;border:4px solid var(--line);border-radius:18px;background:#fff;font-size:50px;font-weight:700;line-height:1;color:var(--red)}.bs button.bad{border-color:var(--bad);background:#fff0f0}
.laybox{width:min(560px,100%);display:block;margin:0 auto 6px}.lay{transition:transform 1.1s ease-in-out}
.figs{display:flex;gap:26px;flex-wrap:wrap;justify-content:center;align-items:flex-end}.fig{display:grid;justify-items:center;gap:4px}.fig svg{max-width:100%}.cell{cursor:pointer}
.setc svg{touch-action:none;cursor:grab}.lb{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.big2{font-size:44px;font-weight:700;color:var(--red);text-align:center}
.les{display:grid;gap:14px}.les ul{margin:0;padding-left:1.2em;font-size:26px;line-height:1.6}.les h3{margin:0;font-size:30px}
@media (max-width:800px){.uq{font-size:27px}.opts .ck2 .clock{width:140px;height:140px}}
</style>`);
$('main').insertAdjacentHTML('beforeend',`<section id="unit" class="hidden"><div class="box" id="uBody"></div></section>
<section id="ulearn" class="hidden"><div class="box les" id="uLes"></div></section>
<section id="uplay" class="hidden"><div class="bar"><i id="uProg"></i></div><div class="play" id="uWrap"><div class="q"><div class="qn" id="uN"></div><div id="uQ" style="display:grid;gap:14px;justify-items:center;width:100%"></div><div class="fb" id="uFb"></div></div><div class="pad" id="uPad"></div></div></section>`);
views.push('unit','ulearn','uplay');
$('#home').insertAdjacentHTML('afterbegin','<h3 class="hh">📖 課本單元</h3><div class="ucards" id="uList"></div><h3 class="hh">🎯 自己選範圍練習</h3>');
$('#home').prepend(...$$('#tCard').map(t=>{const d=document.createElement('div');d.className='cards tc';d.append(t);return d})); /* 老師的題目永遠在最上面 */
let at=null; /* 目前單元 */
const back0=$('#back').onclick;setTimeout(()=>home(),0);
$('#back').onclick=()=>{stop();const v=views.find(x=>!$('#'+x).classList.contains('hidden'));
  if(v==='uplay'||v==='ulearn')return unit(at.n);if(v==='result'&&at)return unit(at.n);if(v==='table')return setup('mul');home()};
let anim=0;function stop(){clearInterval(anim);U=null;try{speechSynthesis.cancel()}catch(e){}}
const starOf=b=>b==null?'還沒練':b>=90?'⭐⭐⭐':b>=70?'⭐⭐':b>=50?'⭐':'再加油';
function home(){at=null;back0();const p=PR();
  $('#uList').innerHTML=UN.map(u=>{const d=u.s.filter(s=>(p[s[0]]||0)>=70).length;return `<button type="button" class="card ${u.learn?'hot':''}" data-n="${u.n}"><span class="ic">${u.i}</span><div><em class="un">第 ${u.n} 單元</em><b>${u.t}</b><span>${d===u.s.length?'⭐ 全部學會了':d?`學會 ${d} / ${u.s.length} 項`:u.learn?'有教學＋練習':u.s.length+' 項練習'}</span></div></button>`}).join('')}
$('#uList').onclick=e=>{const b=e.target.closest('[data-n]');if(b)unit(+b.dataset.n)};
function unit(n){at=UN[n-1];show('unit',`第 ${n} 單元　${at.t}`);const p=PR();
  $('#uBody').innerHTML=`<p style="margin:0">想練哪一個？每次 10 題左右，題目每次都不一樣。</p><div class="sk">${at.learn?'<button type="button" class="all" data-l><em>📖</em><span>先學一學（可以動手玩）</span></button>':''}${at.s.map((s,i)=>`<button type="button" data-s="${i}"><em>${s[0].endsWith('p')?'📝':lab(s[0])}</em><span>${s[1]}</span><small>${starOf(p[s[0]])}</small></button>`).join('')}<button type="button" class="all" data-s="-1"><em>🎯</em><span>整個單元混合練習</span><small>${starOf(p['u'+n])}</small></button></div>`}
$('#uBody').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('l' in b.dataset)learn();else play(+b.dataset.s)};

/* ================= 練習 ================= */
let U=null;
function build(gens,n){const out=[],seen=new Set();let g=0,k=0;const order=mix(gens);
  while(out.length<n&&g++<400){const r=order[k%order.length](),L=Array.isArray(r)?r:[r],key=L[0].show;if(seen.has(key)&&g<250)continue;seen.add(key);k++;out.push(...L)}
  return out.slice(0,n)}
function play(i){const s=at.s[i],code=s?s[0]:'u'+at.n,gens=s?[s[2]]:at.s.filter(x=>x[2]!==gBook).map(x=>x[2]);
  U={qs:build(gens,s&&s[3]||10),i:0,ok:0,wrong:[],t0:Date.now(),code,idx:i};show('uplay',`${s?`${lab(s[0])} ${s[1]}`:`第 ${at.n} 單元混合練習`}`);render()}
const speak=q=>say(q.say||q.q.replace(/（[^）]*）$/,'').replace(/✓/g,'勾').replace(/○/g,'圈').replace(/−/g,'減'));
function render(){scrollTo(0,0);const q=U.qs[U.i];U.tries=0;U.lock=false;$('#uFb').innerHTML='';$('#uFb').className='fb';
  $('#uN').textContent=`第 ${U.i+1} 題／共 ${U.qs.length} 題`;$('#uProg').style.width=U.i/U.qs.length*100+'%';
  const isN=q.t==='num';$('#uPad').classList.toggle('hidden',!isN);$('#uWrap').classList.toggle('solo',!isN);
  let h=`<div class="uq">${q.q}<button type="button" data-say aria-label="唸題目">🔊</button></div>${q.pic||''}${q.note?`<div class="note">${q.note}</div>`:''}`;
  const sure='<button type="button" class="go" data-sure>確定</button>';
  if(isN){U.v=q.f.map(()=>'');U.k=0;h+=`<div class="flds">${q.f.map((f,i)=>`<label>${f.pre||''}<button type="button" data-f="${i}"></button>${f.suf||''}</label>`).join('')}</div>`}
  else if(q.t==='pick')h+=`<div class="opts">${q.opts.map((o,i)=>`<button type="button" data-o="${i}">${o}</button>`).join('')}</div>`;
  else if(q.t==='multi')h+=`<div class="opts">${q.items.map((o,i)=>`<button type="button" data-m="${i}">${o.h}</button>`).join('')}</div>${sure}`;
  else if(q.t==='bs'){U.v=q.items.map(()=>'');h+=`<div class="figs">${q.items.map((o,i)=>`<div class="bs">${o}<button type="button" data-b="${i}" aria-label="作答格"></button></div>`).join('')}</div><div class="note">點格子：第一下打 ✓，第二下畫 ○，第三下清掉</div>${sure}`}
  else if(q.t==='set')h+=`<div class="ck2 setc" id="setc"></div>${SETB}${sure}`;
  $('#uQ').innerHTML=h;
  if(isN){$('#uPad').innerHTML=[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" data-k="${n}">${n}</button>`).join('')+'<button type="button" class="del" data-k="del">⌫</button><button type="button" data-k="0">0</button><button type="button" class="ok" data-k="ok">✓</button>';flds()}
  if(q.t==='set')dial($('#setc'),12*60,5);
  if(q.lay)layInit();speak(q)}
function flds(bad){$$('#uQ [data-f]').forEach((b,i)=>{b.textContent=U.v[i];b.className=bad&&bad[i]?'bad':i===U.k?'on':''})}
function layInit(){const r=+$('.laybox').dataset.rot;$$('.lay').forEach(g=>{const i=g.classList.contains('l1')?1:0;g.style.transform=`translate(${i?85:-85}px,0) rotate(${i?r:0}deg) scale(.9)`;g.querySelector('text').setAttribute('transform',`rotate(${i?-r:0})`)})}
function layOn(){$$('.lay').forEach(g=>{g.style.transform='translate(0,0) rotate(0deg) scale(1.15)';g.querySelector('text').setAttribute('opacity',g.matches(':last-of-type')?1:0);g.querySelector('text').removeAttribute('transform')})}
function press(k){if(!U||U.lock)return;const q=U.qs[U.i];if(q.t!=='num')return;if(k==='del')U.v[U.k]=U.v[U.k].slice(0,-1);
  else if(k==='ok'){const e=U.v.findIndex(x=>x==='');if(e>=0){U.k=e;return flds()}const bad=q.f.map((f,i)=>+U.v[i]!==f.a);if(!bad.some(Boolean))return right();flds(bad);return wrong(()=>{U.v=U.v.map((x,i)=>bad[i]?'':x);U.k=bad.indexOf(true);flds(bad)})}
  else if(U.v[U.k].length<3)U.v[U.k]+=k;flds()}
$('#uPad').onclick=e=>{const b=e.target.closest('[data-k]');if(b)press(b.dataset.k)};
document.addEventListener('keydown',e=>{if(!U||$('#uplay').classList.contains('hidden'))return;if(/^[0-9]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('del');else if(e.key==='Enter'&&!e.target.closest('button'))press('ok')});
$('#uQ').addEventListener('click',e=>{if(!U)return;const q=U.qs[U.i],c=e.target.closest('[data-tick]');
  if(c){const x=c.querySelector('text');x.textContent=x.textContent?'':'✓';return}
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('say' in d)return speak(q);if('lay' in d)return layOn();if(d.st)return step(+d.st);
  if(U.lock)return;
  if(d.f){U.k=+d.f;return flds()}
  if(d.o){if(+d.o===q.a){b.classList.add('good');return right()}b.classList.add('bad');return wrong(()=>{b.disabled=true;b.style.opacity=.45})}
  if(d.m){b.classList.toggle('on');b.classList.remove('bad');return}
  if(d.b){const i=+d.b;U.v[i]={'':'✓','✓':'○','○':''}[U.v[i]];b.textContent=U.v[i];b.className='';return}
  if('sure' in d){
    if(q.t==='multi'){const B=$$('#uQ [data-m]');if(!B.some(x=>x.classList.contains('on')))return;const bad=B.filter((x,i)=>x.classList.contains('on')!==q.items[i].ok);if(!bad.length)return right();
      const miss=bad.filter(x=>!x.classList.contains('on')).length;return wrong(()=>{bad.forEach(x=>{if(x.classList.contains('on')){x.classList.remove('on');x.classList.add('bad')}})},miss?`還有 ${miss} 個有平面的沒圈到。`:'有圈到沒有平面的。')}
    if(q.t==='bs'){if(!U.v.some(Boolean))return;const w=q.items.map((_,i)=>i===q.b?'✓':i===q.s?'○':''),bad=w.map((x,i)=>x!==U.v[i]);if(!bad.some(Boolean))return right();
      const sw=U.v[q.b]==='○'&&U.v[q.s]==='✓';return wrong(()=>$$('#uQ [data-b]').forEach((x,i)=>x.classList.toggle('bad',bad[i])),sw?'✓ 和 ○ 寫反了！':'')}
    if(q.t==='set'){const t=D.t;if(t===(q.h%12)*60+q.m)return right();const hOK=Math.floor(t/60)===q.h%12,mOK=t%60===q.m;return wrong(()=>{},mOK?'長針對了，再看看短針。':hOK?'短針的位置對了，再看看長針。':'')}}});
function right(){U.lock=true;tone(true);if(!U.tries)U.ok++;const q=U.qs[U.i];$('#uFb').className='fb ok';$('#uFb').textContent=pickOne(['答對了！','好棒！','太厲害了！','正確！']);if(q.lay)layOn();const me=U;setTimeout(()=>{if(U===me)next()},q.lay?1900:1000)}
function wrong(fix,extra){const q=U.qs[U.i];tone(false);U.tries++;if(U.tries===1)U.wrong.push(q.show);$('#uFb').className='fb no';
  if(U.tries===1){$('#uFb').innerHTML=`再想一想，再試一次${extra?`　${extra}`:''}<div class="tipb">💡 ${q.tip}</div>`;fix();see();return}
  U.lock=true;if(q.lay)layOn();if(q.t==='pick'){const b=$(`#uQ [data-o="${q.a}"]`);b.style.opacity=1;b.classList.add('good')}
  if(q.t==='multi')$$('#uQ [data-m]').forEach((x,i)=>{x.className=q.items[i].ok?'good':''});
  if(q.t==='bs')$$('#uQ [data-b]').forEach((x,i)=>{x.textContent=i===q.b?'✓':i===q.s?'○':'';x.className=''});
  if(q.t==='set'){D.t=(q.h%12)*60+q.m;D.draw()}
  $('#uFb').innerHTML=`正確答案：${q.show}<div class="tipb">💡 ${q.why||q.tip}</div><button type="button" class="btn" id="uNext">我看懂了，下一題 →</button>`;$('#uNext').onclick=next;see()}
const see=()=>$('#uFb').scrollIntoView({behavior:'smooth',block:'nearest'});
function next(){if(!U)return;U.i++;if(U.i<U.qs.length)return render();
  const me=U,pct=Math.round(me.ok/me.qs.length*100),p=PR();p[me.code]=Math.max(p[me.code]||0,pct);store.set('uprog',p);U=null;
  Q={kind:'u'+me.code,qs:me.qs,ok:me.ok,wrong:me.wrong,t0:me.t0};finish();
  $('#again').onclick=()=>play(me.idx);$('#again').textContent='再練一次（換新題目）';
  $('#again').insertAdjacentHTML('afterend',' <button class="btn" id="uBackU" type="button">回單元選單</button>');$('#uBackU').onclick=()=>unit(at.n)}

/* ================= 可以轉的時鐘 ================= */
let D=null;
const SETB='<div class="lb"><button type="button" class="btn" data-st="-60">− 1 小時</button><button type="button" class="btn" data-st="-5">− 5 分</button><button type="button" class="btn" data-st="5">＋ 5 分</button><button type="button" class="btn" data-st="60">＋ 1 小時</button></div><div class="note">用手指轉紅色長針，或按按鈕</div>';
function dial(el,t,snap,cb){t%=720;D={t,el,cb,draw(){el.innerHTML=clockSVG(Math.floor(D.t/60)||12,D.t%60);cb&&cb(D.t)}};D.draw();let drag=null;
  const ang=e=>{const r=el.querySelector('svg').getBoundingClientRect();return (Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2))*30/Math.PI+60)%60};
  el.onpointerdown=e=>{if(U&&U.lock)return;e.preventDefault();clearInterval(anim);el.setPointerCapture(e.pointerId);drag={m:ang(e),raw:D.t};};
  el.onpointermove=e=>{if(!drag)return;const m=ang(e);let d=m-drag.m;if(d>30)d-=60;if(d<-30)d+=60;drag.m=m;drag.raw+=d;const n=((Math.round(drag.raw/snap)*snap)%720+720)%720;if(n!==D.t){D.t=n;D.draw()}};
  el.onpointerup=el.onpointercancel=()=>{drag=null}}
function step(d){if(!D||U&&U.lock)return;clearInterval(anim);D.t=((D.t+d)%720+720)%720;D.draw()}

/* ================= 學一學 ================= */
function learn(){show('ulearn',`學一學：${at.t}`);const B=$('#uLes');
  if(at.learn==='clock'){B.innerHTML=`<h3>① 轉轉看，現在幾點幾分？</h3><div class="ck2 setc" id="lck"></div><div class="big2" id="lT"></div>${SETB}
    <div class="lb"><button type="button" class="btn" data-x="say">🔊 唸時間</button><button type="button" class="btn" data-x="round">▶ 看長針走一圈</button></div>
    <h3>② 記住這些</h3><ul><li><b>短針</b>看「幾點」，<b style="color:var(--red)">長針</b>看「幾分」。</li><li>長針走 <b>1 小格是 1 分鐘</b>，走 <b>1 大格是 5 分鐘</b>。</li><li>長針走 <b>1 圈是 60 分鐘，就是 1 小時</b>，這時短針走 1 大格。</li><li>短針在兩個數字中間，看它<b>走過</b>哪個數字。例如在 3 和 4 中間，是 3 點多。</li></ul>
    <h3>③ 經過多久？一格一格數</h3><p style="margin:0">從上午 9 時到下午 1 時，數箭頭有幾個：</p>${hops([9,10,11,12,13].map(ap))}<p style="margin:0">4 個箭頭，經過 4 小時。</p><p style="margin:0">從 2 點 10 分到 2 點 30 分，5 個 5 個數：</p>${hops(['10 分','15 分','20 分','25 分','30 分'])}<p style="margin:0">4 個箭頭，4 個 5 是 20，經過 20 分鐘。</p>`;
    dial($('#lck'),3*60,1,t=>{$('#lT').textContent=hmT(Math.floor(t/60)||12,t%60)})}
  else{const c1=[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],c2=[[0,0],[1,0],[0,1],[1,1],[2,1],[1,2],[2,2]];
    B.innerHTML=`<h3>① 什麼是平面？</h3><div class="figs">${[OBJ[1],OBJ[0],OBJ[6]].map(o=>`<div class="fig">${svg(140,130,o.s,'obj')}<b>${o.n}</b><span class="note">${o.why}</span></div>`).join('')}</div><p style="margin:0">摸起來平平的面就是平面。皮球整個都彎彎的，沒有平面。</p>
    <h3>② 可以拿起來：疊疊看</h3>${gLayFix()}<p style="margin:0">疊在一起，<b>有露出來的那一個比較大</b>。剛剛好蓋住就是一樣大。</p>
    <h3>③ 不能疊：排一樣大的小方格，再數一數</h3><div class="figs">${gridFig('ㄅ',c1,'',true)}${gridFig('ㄆ',c2,'',true)}</div><p style="margin:0">ㄅ 排了 9 個，ㄆ 排了 7 個。9 比 7 多，所以 <b>ㄅ 的面比較大</b>。</p>
    <h3>④ 小心看題目！</h3><ul><li>題目問「面<b style="color:var(--red)">最大</b>」：找格子<b>最多</b>的。</li><li>題目問「面<b style="color:var(--red)">最小</b>」：找格子<b>最少</b>的。</li><li>先把「最大」「最小」圈起來，再寫答案。</li></ul>`;layInit()}
  B.insertAdjacentHTML('beforeend','<p style="margin:0"><button type="button" class="go" data-x="go">我會了，開始練習</button></p>')}
const gLayFix=()=>{const p=PSH[0];return `<svg class="laybox" viewBox="-170 -90 340 180" data-rot="90"><g class="lay l0">${poly(p,'#ffb3c1')}<text y="10" text-anchor="middle" font-size="26" font-weight="700">ㄅ</text></g><g class="lay l1">${poly(p.map(([x,y])=>[x*.76,y*.76]),'#b2e06a')}<text y="10" text-anchor="middle" font-size="26" font-weight="700">ㄆ</text></g></svg><div class="lb"><button type="button" class="btn" data-x="lay">🔍 疊疊看</button><button type="button" class="btn" data-x="unlay">↩ 分開</button></div>`};
$('#uLes').addEventListener('click',e=>{const c=e.target.closest('[data-tick]');if(c){const x=c.querySelector('text');x.textContent=x.textContent?'':'✓';return}
  const b=e.target.closest('button');if(!b)return;if(b.dataset.st)return step(+b.dataset.st);const x=b.dataset.x;
  if(x==='go'){clearInterval(anim);return unit(at.n)}if(x==='lay')return layOn();if(x==='unlay')return layInit();if(x==='say')return say($('#lT').textContent);
  if(x==='round'){clearInterval(anim);D.t=Math.floor(D.t/60)*60;let n=0;say('長針走一圈，六十分鐘，就是一小時');anim=setInterval(()=>{if($('#ulearn').classList.contains('hidden')||++n>60){clearInterval(anim);return}D.t=(D.t+1)%720;D.draw()},110)}});
window.__mu={UN,play,unit,get U(){return U},get D(){return D},setU(i){at=UN[i-1]}};
})();
