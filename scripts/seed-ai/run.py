import json,subprocess,time,concurrent.futures as cf,os,sys
import os
B=os.environ.get('APP_URL','http://localhost:3001')
jobs=json.load(open('jobs.json'))
only=set(sys.argv[1:])
if only: jobs=[j for j in jobs if j['out'] in only]
def run(j):
    ck=f"/tmp/ck-seed-{j['out']}"
    if os.path.exists(ck): os.remove(ck)
    t=time.time()
    r=subprocess.run(['curl','-s','-c',ck,'-b',ck,'-F',f"file=@{j['base']}.jpg",'-F',f"intensity={j['intensity']}",'-F','style=natural','-F','keepClothing=true','-F','consent=true','-F',f"preset={j['preset']}",B+'/api/jobs'],capture_output=True,text=True)
    try: jid=json.loads(r.stdout)['job']['id']
    except Exception: return j['out'],'SUBMIT-ERR',r.stdout[:200]
    for _ in range(150):
        s=json.loads(subprocess.run(['curl','-s','-b',ck,f'{B}/api/jobs/{jid}'],capture_output=True,text=True).stdout)['job']
        if s['status'] in ('SUCCEEDED','FAILED'): break
        time.sleep(2)
    if s['status']=='SUCCEEDED':
        subprocess.run(['curl','-s','-b',ck,f'{B}/api/jobs/{jid}/image?kind=output','-o',j['out']+'-after.png'])
    return j['out'],s['status'],s.get('durationMs'),s.get('error') or ''
with cf.ThreadPoolExecutor(4) as ex:
    for x in ex.map(run,jobs): print(*x, flush=True)
