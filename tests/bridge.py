# Check the web application against a local substitute for the Android bridge.
# No real key, data transmission, or network-based AI responses.
from pathlib import Path
import os, threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parent.parent/'assets')
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
http=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('BROWSER','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
 p=b.new_page(viewport=dict(width=960,height=536),locale='zh-CN')
 errors=[]
 p.on('pageerror',lambda e:errors.append(e))
 p.add_init_script("""window.Phone={theme(t){},read(){return localStorage.saved}, save(j){localStorage.saved=j;return true},hasKey(){return localStorage.has==='y'},setKey(k){localStorage.has=k?'y':'n';return true},ask(id,m,task){window.lastRequest={id,m,task};setTimeout(()=>aiResult(id,'请留意识别码。\\n复习字明',''),50)},file(out){window.exported=out}}""")
 p.goto('http://127.0.0.1:%d'%http.server_port)
 p.set_default_timeout(5000)
 ev=p.evaluate
 def click(a):
  p.locator('[data-a="'+a+'"]').first.click()
 def key(k):
  p.keyboard.press(k)
 click('tab:me');click('settings')
 p.fill('#secret','dummy-local-only')
 p.locator('#auto').check()
 click('saveKey')
 ev("shared('明')");click('close');click('tab:list');click('review')
 click('forget');click('enter');click('forget');click('enter')
 assert ev("!q.result&&q.retry&&!q.retyped")
 p.keyboard.type('jeg');key('Enter');key('Enter')
 p.wait_for_function("() => db.focus==='明'")
 assert ev("lastRequest.task.includes('JEG')&&!lastRequest.task.includes('dummy-local-only')&&!localStorage.saved.includes('dummy-local-only')")
 click('tab:me');click('report:1');assert '请留意' in p.inner_text('.sheet')
 click('close');click('export');assert ev("exported")
 old=ev("localStorage.saved")
 ev("shared('工作，秘密 <script>bad()</script>')");click('pick:工');click('add')
 assert ev("db.cards['作'].mark&&!db.cards['工']")
 ev("restoreData('bad data')");assert ev("db.cards['作'].mark")
 ev("(s)=>restoreData(s)",old);click('restore')
 assert ev("!db.cards['作']&&!db.auto&&Phone.hasKey()")
 p.reload();assert ev("db.cards['明'].seen===1")
 click('tab:train');assert ev("q.c==='明'")
 click('forget');click('ai:明');click('question:明')
 p.wait_for_function("() => db.cache['c明']")
 assert ev("!lastRequest.task.includes('秘密')")
 click('close');click('enter');click('hint');click('hint');click('hint')
 assert ev("document.documentElement.scrollHeight<=innerHeight+1")
 for w,h in [(800,1100),(1100,700),(600,900),(1366,850),(412,800)]:
  p.set_viewport_size(dict(width=w,height=h))
  assert ev("document.documentElement.scrollWidth<=innerWidth"),(w,h)
  assert ev("document.documentElement.scrollHeight<=innerHeight+2"),(w,h)
 assert not errors,errors
 print('PASS simulated Android storage, AI, sharing, review, restore and 6 screen sizes')
 b.close()
