import re,glob,os,json,collections,urllib.parse,struct
def dims(p):
    try:
        f=open(p,'rb').read()
        if f[:8]==b'\x89PNG\r\n\x1a\n': return list(struct.unpack('>II',f[16:24]))
        if f[:2]==b'\xff\xd8':
            i=2
            while i<len(f):
                if f[i]!=0xFF: break
                m=f[i+1]
                if m in (0xC0,0xC1,0xC2):
                    h,w=struct.unpack('>HH',f[i+5:i+9]); return [w,h]
                i+=2+struct.unpack('>H',f[i+2:i+4])[0]
    except Exception: pass
    return None
routes={}
for f in glob.glob('.next/server/pages/**/*.html',recursive=True):
    r='/'+f.split('pages'+os.sep)[-1].replace('.html','').replace(os.sep,'/')
    r='/' if r=='/index' else r
    t=open(f,encoding='utf-8',errors='ignore').read()
    srcs=set()
    for m in re.finditer(r'<img\b[^>]*?\bsrc="(/[^"]+)"',t):
        if '_next/image' not in m.group(1): srcs.add(m.group(1))
    for m in re.finditer(r'<source\b[^>]*?srcSet="(/[^"]+)"',t): srcs.add(m.group(1))
    for m in re.finditer(r'<link[^>]+rel="preload"[^>]+as="image"[^>]+href="(/[^"]+)"',t): srcs.add(m.group(1))
    routes[r]=srcs
inv=collections.defaultdict(list)
for r,s in routes.items():
    for src in s: inv[src].append(r)
rows=[]
for src,rs in inv.items():
    p='public'+urllib.parse.unquote(src)
    if os.path.exists(p):
        rows.append({'src':src,'bytes':os.path.getsize(p),'format':p.rsplit('.',1)[-1].lower(),'dimensions':dims(p),'routeCount':len(rs),'routes':sorted(rs)[:6]})
rows.sort(key=lambda x:-x['bytes']*x['routeCount'])
tot=sum(r['bytes'] for r in rows)
print('raw (non-_next/image) distinct local images in built HTML:',len(rows),'total MB',round(tot/1e6,1))
for r in rows[:12]: print(round(r['bytes']/1e6,2),'MB',r['dimensions'],r['format'],'x',r['routeCount'],r['src'][:70])
json.dump({'note':'Distinct local images referenced by plain <img>/<source>/<link rel=preload> in built HTML (NOT via /_next/image), with source bytes on disk. Not a transfer measurement; lazy images are included.','count':len(rows),'totalBytes':tot,'images':rows},open('docs/seo/phase-4/image-inventory.json','w'),indent=1)
per={r:sum(os.path.getsize('public'+urllib.parse.unquote(s)) for s in ss if os.path.exists('public'+urllib.parse.unquote(s))) for r,ss in routes.items()}
print([(k,round(v/1e6,1)) for k,v in sorted(per.items(),key=lambda x:-x[1])[:6]])
