"""把「作業監視器家長設定」試算表的內容轉成 remote.json。
用法：python3 tools/sheet2remote.py sheet.json remote.json
sheet.json 的格式：{"獎勵":[[列],...], "規則":[...], "加減分":[...], "英語單字":[...], "數學題目":[...]}
（每張表用 get_values 讀 A1:D1000 的 values，第一列是標題列）
內容沒有變就不改寫 remote.json，並且結束代碼是 3。"""
import json,sys,hashlib,time,os
src,out=sys.argv[1],sys.argv[2]
S=json.load(open(src))
rows=lambda k:[r for r in (S.get(k) or [])[1:] if any(str(c).strip() for c in r)]
cell=lambda r,i:(str(r[i]).strip() if i<len(r) and r[i] is not None else '')
def num(x):
    try:return float(str(x).replace(',','').strip())
    except Exception:return None
R={'rewards':[],'rules':{},'adjust':[],'eng':[],'math':[]}
for r in rows('獎勵'):
    n=num(cell(r,2))
    if cell(r,1) and n and n>0:R['rewards'].append({'icon':cell(r,0) or '🎁','name':cell(r,1),'cost':int(n)})
for r in rows('規則'):
    k,n=cell(r,2),num(cell(r,1))
    if k and n is not None:R['rules'][k]=n if k in('actMin',) else int(n) if float(n).is_integer() else n
seen={}
for r in rows('加減分'):
    n=num(cell(r,1))
    if not n:continue
    base=f"{cell(r,0)}|{n:g}|{cell(r,2)}";seen[base]=seen.get(base,0)+1
    R['adjust'].append({'id':hashlib.sha1(f"{base}|{seen[base]}".encode()).hexdigest()[:12],'date':cell(r,0),'p':int(n),'why':cell(r,2)})
for r in rows('英語單字'):
    if cell(r,0):R['eng'].append([cell(r,0),cell(r,1),cell(r,2),cell(r,3) or '學校單字'])
for r in rows('數學題目'):
    a=num(cell(r,1))
    if cell(r,0) and a is not None:R['math'].append({'q':cell(r,0),'a':int(a) if float(a).is_integer() else a,'u':cell(r,2) or '其他'})
h=hashlib.sha1(json.dumps(R,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
old=None
if os.path.exists(out):
    try:old=json.load(open(out)).get('hash')
    except Exception:pass
if old==h:print('沒有變動');sys.exit(3)
R['hash']=h;R['updated']=int(time.time()*1000)
json.dump(R,open(out,'w'),ensure_ascii=False,indent=1)
print(f"已更新 remote.json：獎勵 {len(R['rewards'])}、規則 {len(R['rules'])}、加減分 {len(R['adjust'])}、英語 {len(R['eng'])}、數學 {len(R['math'])}")
