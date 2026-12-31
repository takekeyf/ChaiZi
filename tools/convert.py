# Run from ChaiZi with ../raw/v prepared as described in README.
from pathlib import Path
import json,collections,re,csv
raw=Path('../raw')
out=Path('assets')
p=raw/'v/public/data'
R=json.load(open(p/'roots.json'))
ds={c:v for f in (p/'c').glob('*.json') for c,v in json.load(open(f)).items()}
rime=collections.defaultdict(list)
for ln in open(raw/'rime'):
 t=ln.strip().split('\t')
 if len(t)>=2 and len(t[0])==1 and re.fullmatch('[a-y]{1,4}',t[1]):rime[t[0]].append(t[1])
freq={row['char']:int(row['freq'] or '0') for row in csv.DictReader(open(raw/'v/data-src/data-chars.tsv'),delimiter='\t') if row['level']=='一级'}
d={};shards=collections.defaultdict(dict)
alias=dict(x.split() for x in open('tools/names.txt'))
def root(k):
 r=R[k]
 return r['n'] or r.get('a') or alias.get(k,'部件')
for c,v in sorted(ds.items()):
 f=v['full']
 if f not in rime[c] or not v['r'] or not re.fullmatch('[一-鿿]',c):continue
 flag=v.get('flag','').split('〔')[0].replace('丿','撇').replace('捺','点捺')
 t=v['t']
 names=[root(k) for k in v['r']]
 if t==1:names=[c]*4
 elif t==2:names=[c]+[{'g':'横','h':'竖','t':'撇','y':'点捺','n':'折'}.get(x,'笔画') for x in f[1:]]
 elif t==3:names=[c,c,'补码','补码']
 if len(names)+bool(flag)!=len(f):continue
 valid={x for x in v['codes']+rime[c] if re.fullmatch('[a-y]{1,4}',x) and x!=f and (len(x)<len(f) or x in rime[c])}
 codes=sorted(valid,key=lambda x:(len(x),x))
 seg=v.get('seg',[])
 if t and v.get('s'):
  n=len(v['s'])
  seg=[list(range(n))]*4 if t==1 else ([list(range(n)),[0],[1],[n-1]][:len(f)] if t==2 else [[0],[0],[],[]])
 # Reviewed visually against the actual stroke vectors (2026-12-30).
 reviewed=c in '为这应办协临苏延冷梁贯惯睡卧垂橡'
 if c=='卧':seg=[[0,5],[1],[2,3],[6,7]]
 if c=='惯':names[1]='贯框'
 if c=='橡':names[2]='口形'
 if c=='临':names[3]='日变形'
 if c=='冷':names[3]='令底'
 if c=='应':names[1]='应内'
 if c=='骤':names[3]='水变形'
 if c=='读':names[2]='横钩'
 if not t and seg:
  for j,idx in enumerate(seg):
   if len(idx)==1 and names[j]=='撇横':names[j]='撇'
 if not seg or (v.get('q')=='approx' and not reviewed) or not v.get('s') or any(i>=len(v['s']) for g in seg for i in g):seg=[]
 if seg:
  shards[ord(c)%128][c]=[v['s'],seg]
 d[c]=dict(f=f.upper(),a=[x.upper() for x in codes],r=names,i=flag,t=t,p=v.get('py','').split(' / ')[0],g=(2 if v.get('q')=='exact' else 1) if seg else 0)
def write(path,x,prefix=''):
 path.write_text(prefix+json.dumps(x,ensure_ascii=False,separators=(',',':')))
(out/'ink').mkdir(exist_ok=True)
for k,sh in shards.items():write(out/'ink'/('%s.json'%k),sh)
common=''.join(sorted((c for c in d if c in freq),key=lambda c:-freq[c]))
write(out/'book.js',dict(dict=d,common=common),'const BOOK=')
print('matched',len(d),len(common),'graphs',sum(map(len,shards.values())))
print('missing roots',collections.Counter(x for v in d.values() for x in v['r']).get('部件'))
print('missing common',''.join(c for c in freq if c not in d)[:100])
for c in '明装骤的好字手早机机关我开工一林林中电赢读忘根拆五笔黄飞成国':print(c,d.get(c))
