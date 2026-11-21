import sys, re, json
f, outdir = sys.argv[1], sys.argv[2]
data = open(f,'rb').read()
def lit(off, maxspan=60000):
    # enclosing backtick template literal
    s = data.rfind(b'`', max(0,off-maxspan), off)
    while s>0 and data[s-1:s]==b'\\': s = data.rfind(b'`', 0, s)
    e = data.find(b'`', off)
    while e>0 and data[e-1:e]==b'\\': e = data.find(b'`', e+1)
    return s, e
def find_all(p):
    out=[];i=0
    while True:
        i=data.find(p.encode(),i)
        if i<0: return out
        out.append(i); i+=1
phrases = json.loads(sys.argv[3])
for name, p, mode in phrases:
    offs = find_all(p)
    with open(f"{outdir}/{name}.txt","w") as o:
        for off in offs:
            if mode=="lit":
                s,e = lit(off)
                o.write(f"=== offset {off} literal [{s}:{e}] len {e-s}\n")
                o.write(data[s:e+1].decode('utf-8','replace')+"\n\n")
            else:
                w=int(mode)
                o.write(f"=== offset {off} context ±{w}\n")
                o.write(data[max(0,off-w):off+w].decode('utf-8','replace')+"\n\n")
    print(name, len(offs))
