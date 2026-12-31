"""After convert.py, include the remaining BMP Han characters of the same Rime table."""
from pathlib import Path
import collections, json, re
assets=Path(__file__).resolve().parents[1]/'assets'
src=assets.parents[1]/'raw/rime'
book=assets/'book.js'
data=json.loads(book.read_text().split('=',1)[1])
d=data['dict']
codes=collections.defaultdict(list)
for line in src.read_text().splitlines():
    tokens=line.split('\t')
    if len(tokens)>1 and re.fullmatch('[\u3400-\u9fff]',tokens[0]) and re.fullmatch('[a-y]{1,4}',tokens[1]):
        codes[tokens[0]].append(tokens[1].upper())
for c,items in sorted(codes.items()):
    if c in d and not d[c].get('raw'): continue
    f=max(items,key=len)
    d[c]=dict(f=f,a=sorted(set(items)-{f}),r=[],i='',p='',t=0,g=0,raw=True)
for c,f,roots,flag in [
    ('雫','FGHU',['雨字头','一','卜'],'点捺·上下'),
    ('凪','MHD',['几','止'],'横·杂合'),
    ('桜','SIVG',['木','小字头','女'],'横·左右'),
    ('椛','SAWX',['木','艹','亻','匕'],''),
    ('蛍','IPJU',['小字头','冖','虫'],'点捺·上下'),
]:
    assert f in codes[c]
    d[c]=dict(f=f,a=[],r=roots,i=flag,p='nǎ' if c=='雫' else '',t=0,g=int(c=='雫'))
def file(c):
    return assets/'ink'/f'{ord(c)%128}.json'
def read(c):
    return json.loads(file(c).read_text())
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
# Reuse licensed vector paths of the upper 雨 in 雪 and lower 下, preserving stroke indices.
def fit(path,sx,sy,x,y):
    k=iter([sx,sy]*len(path))
    offsets=iter([x,y]*len(path))
    return re.sub(r'-?[0-9.]+',lambda m:str(round(float(m[0])*next(k)+next(offsets))),path)
top=[fit(p,1,.94,0,64) for p in read('雪')['雪'][0][:8]]
base=[fit(p,.84,.46,76,-52) for p in read('下')['下'][0]]
shard=read('雫')
shard['雫']=[top+base,[list(range(8)),[8],[9,10]]]
file('雫').write_text(compact(shard))
book.write_text('const BOOK='+compact(data))
print('total, codes only, strokes:',len(d),sum(1 for v in d.values() if v.get('raw')),sum(bool(v['g']) for v in d.values()))
