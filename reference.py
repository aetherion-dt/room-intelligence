"""Local, read-only public reference feeds. No persisted events or credentials."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from datetime import datetime,timedelta,timezone
import urllib.request, json, re, threading,time,sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo
HOST='127.0.0.1'
PORT=18749
BASE=Path(__file__).resolve().parent
def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'AetherionLabs/1.0 (atrn@atrn.ai)'})
 with urllib.request.urlopen(req,timeout=10) as r:
  if not r.url.startswith('https://'):raise ValueError()
  return r.read(3000000).decode('utf-8')
def meetings():
 now=datetime.now(ZoneInfo('Europe/London'))
 start=(now.date()-timedelta(days=14)).isoformat()
 end=(now.date()+timedelta(days=30)).isoformat()
 url='https://committees-api.parliament.uk/api/Events?StartDateFrom='+start+'&StartDateTo='+end+'&Take=100&EventTypeId=6&ExcludeCancelledEvents=true&SortAscending=true&ShowOnWebsiteOnly=true'
 data=json.loads(get(url))
 values=[]
 for x in data['items']:
  if x.get('cancelledDate') or x['eventType']['id']!=6 or not x['startDate']:continue
  loc=x.get('location') or ''
  place=loc.split(',')[0] if re.search(r'\b(room|chamber|hall)\b',loc,re.I) else ''
  values.append([x['startDate'][:16],(x.get('endDate') or '')[:16],place[:65]])
 return dict(values=sorted(values),total=data['totalResults'])
sources={'reference':(meetings,900)}
last={};locks={k:threading.Lock() for k in sources}
def load(k):
 with locks[k]:
  fn,ttl=sources[k]
  item=last.get(k,{})
  if time.time()<item.get('retry',0):return item
  try:
   item={**fn(),'received':time.time(),'ok':True}
  except Exception as exc:
   print(k,type(exc).__name__,flush=True)
   item={**item,'ok':False}
  item['retry']=time.time()+(ttl if item['ok'] else 120)
  last[k]=item
  return item
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.headers.get('Host')!=HOST+':'+str(PORT) or self.headers.get('Sec-Fetch-Site','none') not in ('none','same-origin'):return self.send_error(403)
  import mimetypes
  name=self.path.split('?')[0][1:] or 'visitor.html'
  if name in ['editor.js', 'floor.js', 'index.html', 'model.js', 'routes.js', 'settings.js', 'visitor-state.js', 'visitor-ui.js', 'visitor.css', 'visitor.html', 'story.js', 'stories.css']:
   data=(BASE/name).read_bytes();mime=mimetypes.guess_type(name)[0]
  elif self.path=='/reference':
   data=json.dumps(load('reference'),allow_nan=False).encode();mime='application/json'
  else:return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type',mime+'; charset=utf-8')
  self.send_header('Cache-Control','no-store');self.send_header('X-Frame-Options','SAMEORIGIN');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
if __name__=='__main__':
 server=ThreadingHTTPServer((HOST,PORT),Handler)
 print('http://'+HOST+':'+str(PORT)+'/')
 server.serve_forever()
