import sys, os, time, threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
out=Path.cwd()
os.chdir(Path(__file__).resolve().parent.parent/'assets')
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
http=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=http.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('BROWSER','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
 p=b.new_page(viewport=dict(width=820,height=1100),device_scale_factor=1,locale='zh-CN')
 errors=[]
 def error(e):
  print('ERROR',e,flush=True);errors.append(e)
 p.on('pageerror',error)
 p.on('console',lambda msg: print(msg.text) if msg.type=='error' else None)
 p.set_default_timeout(3500)
 p.goto('http://127.0.0.1:%d'%http.server_port)
 ev=p.evaluate
 def shot(name):
  p.wait_for_timeout(200);p.screenshot(path=str(out/(name+'.png')),full_page=True)
 def click(a):
  p.locator('[data-a="'+a+'"]').first.click()
 def resize(w,h):
  p.set_viewport_size(dict(width=w,height=h))
 shot('home');click('tab:train');shot('study')
 assert ev("q.c")=='明'
 click('key:J');click('key:E');click('enter')
 assert ev("q.event.ok&&db.cards['明'].short===1")
 shot('short');click('enter')
 assert ev("q.c")=='拆'
 resize(1000,624);shot('land')
 for i in range(1,5):
  click('hint');shot('hint'+str(i))
 assert ev("q.event.hint")==4
 click('enter');p.keyboard.type('rryy');click('enter')
 assert ev("q.c")=='想'
 p.reload();click('tab:train')
 assert ev("q.c")=='拆'
 p.keyboard.type('rryy');assert ev("q.event.ok")
 click('enter');click('leave');click('tab:list');shot('list');click('collect')
 p.fill('#input','你好吗？好！');p.wait_for_timeout(340)
 click('pick:好');click('add')
 assert ev("db.cards['你'].mark&&!db.cards['好']")
 click('tab:home');click('article');p.fill('#input','工作，工作！电机。');p.wait_for_timeout(400);click('articleStart')
 assert ev("session.total===4&&q.c==='工'")
 p.keyboard.type('aaat');click('reason');click('why:手误');click('enter');p.keyboard.type('aaaa');click('enter')
 assert ev("!listed('工')")
 click('leave');click('tab:find');p.fill('#lookup','JEG');click('detail:明');shot('detail');click('close')
 click('tab:me');click('theme:dark');click('settings');shot('settings');click('close');resize(412,820);click('tab:train');shot('mobile')
 ev("shared('骤')");assert ev("db.cards['骤'].mark");click('close');click('forget');click('enter');p.keyboard.type(ev('D[q.c].f'));p.keyboard.press('Enter')
 assert not errors
 print('ok',ev("JSON.stringify({cards:db.cards,total:all.length})"))
 b.close()
