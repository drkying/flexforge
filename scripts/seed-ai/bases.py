import json,base64,subprocess,sys,concurrent.futures as cf,time
import os
K=os.environ.get('XAI_API_KEY') or [l.split('=',1)[1].strip().strip('"') for l in open('../../.env') if l.startswith('XAI_API_KEY=')][0]
BASE=(os.environ.get('XAI_BASE_URL') or 'https://api.x.ai/v1').rstrip('/')
COMMON=("Photorealistic full-body photo of a fictional, ordinary-looking adult {who}, average untrained build, standing relaxed facing the camera, "
 "wearing {outfit}, neutral friendly expression, {scene}, soft even lighting, vertical portrait framing with the whole body visible from head to shoes. "
 "Fictional person, not a celebrity or real individual.")
B=[
 ("base1","man in his early 30s with short black hair","a plain navy t-shirt, grey knee-length jogger shorts and white sneakers","in a bright minimal studio with a light grey backdrop"),
 ("base2","woman in her late 20s with a dark brown ponytail","a loose coral t-shirt, black full-length leggings and grey running shoes","in a sunny park with soft green trees in the background"),
 ("base3","man in his late 30s with curly dark hair and a short beard","a white crew-neck t-shirt, dark blue long track pants and black sneakers","in a modern gym with blurred equipment in the background"),
 ("base4","woman in her mid 30s with shoulder-length black hair","a light blue loose t-shirt, navy knee-length shorts and white sneakers","on a rooftop terrace with a soft evening sky"),
 ("base5","man in his mid 20s with short blond hair","an olive green t-shirt, black long joggers and grey sneakers","in front of a plain warm beige wall"),
 ("base6","woman in her early 40s with short auburn hair","a lavender t-shirt, charcoal full-length yoga pants and white trainers","in a bright indoor studio with wooden floor and large windows"),
]
def gen(b):
    name,who,outfit,scene=b
    body={"model":"grok-imagine-image","prompt":COMMON.format(who=who,outfit=outfit,scene=scene),"n":1,"response_format":"b64_json","aspect_ratio":"3:4"}
    t=time.time()
    r=subprocess.run(["curl","-s","-m","200",BASE+"/images/generations","-H","Authorization: Bearer "+K,"-H","Content-Type: application/json","-d","@-"],input=json.dumps(body).encode(),capture_output=True)
    try:
        j=json.loads(r.stdout); open(name+'.jpg','wb').write(base64.b64decode(j['data'][0]['b64_json'])); return name,'ok',round(time.time()-t,1)
    except Exception as e: return name,'ERR',r.stdout[:200]
with cf.ThreadPoolExecutor(6) as ex:
    for x in ex.map(gen,B): print(x)
