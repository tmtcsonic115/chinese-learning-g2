import re,json,collections,os
from pypinyin import pinyin,Style
from pypinyin.constants import PHRASES_DICT
import sys
# 用法：python3 tools/build_grade.py <PDF資料夾> <輸出檔，例如 data-2b.json>
# PDF 資料夾裡放 J01.pdf…J12.pdf（教冊資料篇）、K01.pdf…（課本），會先轉成 J01.j 純文字。
G=sys.argv[1];OUT=sys.argv[2];HW=os.environ.get('HW_DATA','node_modules/hanzi-writer-data')
import fitz,glob
for f in sorted(glob.glob(G+'/*.pdf')):
    jf=f[:-4]+'.j'
    if not os.path.exists(jf):
        d=fitz.open(f);open(jf,'w').write(re.sub(r'[\s\x00-\x1f]+','','\n'.join(p.get_text() for p in d)))
cn={1:'一',2:'二',3:'三',4:'四',5:'五',6:'六',7:'七',8:'八',9:'九',10:'十',11:'十一',12:'十二'}
def bz(word):
    out=[]
    for p in pinyin(word,style=Style.BOPOMOFO,heteronym=False):
        z=p[0]
        if z.endswith('˙'):z='˙'+z[:-1]
        out.append(z)
    return ' '.join(out)
def isword(w):return w in PHRASES_DICT
POS='名動形副量介連助代嘆數'
num=re.compile(r'([一-鿿])([一-鿿])(\d{1,2})/(\d{1,2})')
def conv_path(d):
    toks=re.findall(r'[MLQCZ]|-?\d+(?:\.\d+)?',d);o=[];nums=[]
    def flush():pass
    res=[];i=0;cmd=None;buf=[]
    for t in toks:
        if t.isalpha():
            res.append(t);cmd=t
        else:buf.append(float(t))
        if len(buf)==2:
            x,y=buf;buf=[];res.append(f'{round(x*1000/1024)} {round((900-y)*1000/1024)}')
    s='';
    for r in res:
        s+=r if r.isalpha() else (r if s.endswith(tuple('MLQCZ')) else ' '+r)
    return s
D={'lessons':[],'chars':{},'lex':{},'book':{},'words':{},'zy':{}}
warn=[]
LESSONS=sorted(int(re.search(r'J(\d+)',f).group(1)) for f in glob.glob(G+'/J*.j'))
for n in LESSONS:
    t=open(f'{G}/J{n:02d}.j').read()
    cnt=collections.Counter(re.findall(r'([^0-9。，、！？︶︵]{2,10})第'+cn[n]+r'課\d',t))
    title=cnt.most_common(1)[0][0]
    i=t.find('書寫提示');sec=t[i+4:];mk=re.search(r'三、[生形字]',sec);k=mk.start() if mk else sec.find('形近字')
    tab=sec[:k];tab=re.sub(re.escape(title)+'第'+cn[n]+r'課\d{1,3}','',tab)
    tab=re.sub(r'生字部首(?:扣除部首筆畫總筆畫)?解釋書寫提示','',tab)
    ms=list(num.finditer(tab));chars=[]
    for j,m in enumerate(ms):
        c,r,e,tot=m.group(1),m.group(2),int(m.group(3)),int(m.group(4))
        if c in D['chars']: 
            if c not in chars:chars.append(c)
            continue
        body=tab[m.end():ms[j+1].start() if j+1<len(ms) else len(tab)]
        chars.append(c)
        # strokes
        f=f'{HW}/{c}.json'
        if os.path.exists(f):
            h=json.load(open(f))
            s=[{'o':conv_path(p),'t':[[round(x*1000/1024),round((900-y)*1000/1024)] for x,y in md]} for p,md in zip(h['strokes'],h['medians'])]
            if len(s)!=tot:warn.append((n,c,'strokes',len(s),tot))
        else:s=[];warn.append((n,c,'nostroke'))
        D['chars'][c]={'r':r,'e':e,'n':tot,'s':s}
        # senses
        senses=re.split(r'⑴|⑵|⑶|⑷|⑸|⑹|⑺|⑻',body)
        senses=[x for x in senses if x]
        if len(senses)==1:  # no numbering
            pass
        last=senses[-1]
        # hint split: in last sense, after examples
        hint=''
        mm=re.search(r'例(.*)$',last)
        if mm:
            ex=mm.group(1)
            if re.match(r'[^、]{6,}?。',ex) and (ex.find('。')<ex.find('、') or '、' not in ex):
                q=ex.find('。');hint=ex[q+1:];ex_main=ex[:q+1]
            else:
                items=ex.split('、');keep=[];hint=''
                for idx,it in enumerate(items):
                    ok=len(it)<=6 and '﹁' not in it and '，' not in it and '。' not in it and not (idx==len(items)-1)
                    if ok and (isword(it) or c in it):keep.append(it);continue
                    cut=None
                    for L in range(min(6,len(it)),1,-1):
                        pre=it[:L]
                        if isword(pre) and (c in pre):cut=L;break
                    if cut is None:
                        mq=re.search(r'[﹁，。]|[上下左右中外內起首末第也](?:為|作|筆|半|﹁)',it)
                        cut=mq.start() if mq and mq.start()>=2 else min(len(it),4 if len(it)>=4 and c in it[:4] else 2)
                    keep.append(it[:cut]);hint=it[cut:]+('、'+'、'.join(items[idx+1:]) if idx+1<len(items) else '');break
                ex_main='、'.join(keep)
            senses[-1]=last[:mm.start()]+'例'+ex_main
        else:
            q=last.find('。');hint=last[q+1:];senses[-1]=last[:q+1]
        hint=re.split(r'字形辨析|●',hint)[0]
        mean=[];exw=[]
        for sx in senses:
            a,_,b=sx.partition('例')
            a=a.lstrip(POS)
            mean.append(a)
            for w in re.split('[、，]',b):
                w=w.strip('。')
                if c in w and 2<=len(w)<=4 and w not in exw:exw.append(w)
        hs=[x for x in re.split('(?<=。)',hint) if x and '﹁﹂' not in x]
        h=''.join(hs).lstrip('。，、').replace('﹁','「').replace('﹂','」')
        def short(x):
            x=x.rstrip('。')
            if len(x)>40:
                p=x.split('。');y=''
                for q in p:
                    if len(y)+len(q)>40 and y:break
                    y+=q+'。'
                x=y.rstrip('。')
            return x
        m_txt='；'.join(short(x) for x in mean[:2] if x)+'。'
        m_txt=m_txt.replace('﹁','「').replace('﹂','」')
        D['book'][c]={'m':m_txt,'w':exw[:3],'h':h}
        # lex: words w/ zhuyin: starts/ends
        st=[[w,bz(w)] for w in exw if w.startswith(c)][:4]
        en=[[w,bz(w)] for w in exw if not w.startswith(c)][:4]
        D['lex'][c]={'s':st,'e':en,'i':[]}
        D['words'][c]='|'.join(exw[:2]) if exw else c
        zz=None
        for w in exw:
            zs=bz(w).split(' ')
            if len(zs)==len(w):zz=zs[w.index(c)];break
        D['zy'][c]=zz or bz(c)
    D['lessons'].append({'n':n,'title':title,'chars':''.join(chars),'src':1})
    # sim / poly
    k2=sec.find('形近字、多音字');k2=k2 if k2>=0 else k
    s2=sec[k2:sec.find('語句練習',k2)]
    a=s2.find('㈠形近字');b=s2.find('㈡多音字')
    sim=[]
    for grp in re.split('[❶❷❸❹❺❻❼❽❾❿]',s2[a+4:b if b>0 else len(s2)])[1:]:
        grp=re.sub(r'[一二三四五六七八九十]、$','',re.sub(re.escape(title)+'第'+cn[n]+r'課\d{1,3}','',grp.strip()))
        sg=re.split(r'(..)：',grp)
        g=[[sg[x][0],sg[x+1].strip('、')] for x in range(1,len(sg)-1,2)]
        g=[x for x in g if x[1] and all(x[0] in w for w in x[1].split('、'))]
        if len(g)>=2:sim.append(g)
    poly=[]
    if b>0:
        for grp in re.split('[❶❷❸❹❺❻❼❽❾❿●]',s2[b+4:])[1:]:
            grp=re.sub(r'[一二三四五六七八九十]、$','',re.sub(re.escape(title)+'第'+cn[n]+r'課\d{1,3}','',grp.strip()))
            if len(grp)<4:continue
            c=grp[0];segs=re.split(r'(.)：',grp);rows=[]
            for x in range(1,len(segs)-1,2):
                wl=[w for w in segs[x+1].split('、') if w]
                if not wl or not all(c in w for w in wl):continue
                z=None
                for w in wl:
                    zs=bz(w).split(' ')
                    if len(zs)==len(w):z=zs[w.index(c)];break
                if z and not any(r[0]==z for r in rows):rows.append([z,'、'.join(wl)])
            if len(rows)>=2:poly.append([c,rows])
    D['lessons'][-1]['sim']=sim;D['lessons'][-1]['poly']=poly
for c,v in D['chars'].items():
    if len(v['s'])!=v['n']:v['x']=1
D['rzy']={v['r']:bz(v['r']) for v in D['chars'].values()}
json.dump(D,open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
for L in D['lessons']:print(L['n'],L['title'],len(L['chars']),L['chars'],'sim',len(L['sim']),'poly',[(p[0],[r[0] for r in p[1]]) for p in L['poly']])
print('warn',warn)
print(os.path.getsize(OUT))
