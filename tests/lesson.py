"""Exercise name lookup and both teaching modes in the 86 Wubi final-stroke course."""
from pathlib import Path
import os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

out = Path.cwd()
os.chdir(Path(__file__).resolve().parent.parent / 'assets')

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

http = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=http.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('BROWSER', '/usr/bin/chromium'),
                                 args=['--no-sandbox', '--disable-gpu'])
    page = browser.new_page(viewport=dict(width=680, height=1040), has_touch=True, locale='zh-CN')
    errors = []
    page.on('pageerror', lambda e: errors.append(e))
    page.set_default_timeout(5000)
    page.goto('http://127.0.0.1:%d' % http.server_port)
    ev = page.evaluate
    def tap(a):
        page.locator('[data-a="' + a + '"]').first.tap()
    def shot(name):
        if os.environ.get('SCREENSHOTS'):
            page.wait_for_timeout(420)
            page.screenshot(path=str(out / (name + '.png')))
    def size(w, h):
        page.set_viewport_size(dict(width=w, height=h))
        assert ev("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1"), (w,h,ev('document.documentElement.scrollHeight'))
    def status(kind, label):
        assert label in page.inner_text('.verdict.'+kind), page.inner_text('body')
    def submit(s):
        page.keyboard.type(s)
        if len(s) < 4:
            page.keyboard.press('Enter')

    assert ev("idRows.every((s,i)=>idCols.every((t,j)=>{const v=D[idExamples[3*i+j]];return v.i===s+'·'+t && v.f.endsWith(idKeys[i][j])}))")
    assert ev("all.every(c=>{let v=D[c];if(!v.i)return true;const [s,t]=v.i.split('·');return idKeys[idRows.indexOf(s)][idCols.indexOf(t)]===v.f.slice(-1)})")
    assert ev("all.length===27495 && [...nameSet].every(validChar)")
    tap('tab:find')
    page.fill('#lookup','雫')
    tap('lookup')
    page.wait_for_selector('#layer .ink path')
    assert page.locator('#layer .ink path').count()==11
    assert 'FGHU' in page.inner_text('.sheet')
    tap('part:2')
    shot('name12')
    tap('part:3')
    assert 'U' == page.inner_text('.active-id')
    tap('idBack:雫')
    tap('single:雫')
    submit('fghu')
    status('right','全码正确')
    tap('enter')
    tap('tab:find')
    page.fill('#lookup','fghu')
    page.wait_for_selector('[data-a="detail:雫"]')
    page.fill('#lookup','沢渡雫')
    assert page.locator('#matches .tile').all_text_contents()==['沢','渡','雫']
    tap('namePractice')
    assert ev("session.queue.join('')==='渡雫'")
    tap('leave')
    tap('tab:lesson')
    tap('example:雫')
    assert 'FGHU' in page.inner_text('#idCard')
    shot('course12')
    tap('drill:guide')
    shot('drill12')
    tap('idKey:F')
    assert ev("idRun.pick==='F' && db.idStats['明'].debt===2")
    assert '有误' in page.inner_text('.id-verdict')
    assert 'F 对应横、上下型' in page.inner_text('.drill-answer')
    page.keyboard.press('G')
    assert ev("db.idStats['明'].n===1")
    page.keyboard.press('Enter')
    page.keyboard.press('f')
    tap('idNext')
    assert ev("idRun.chars[idRun.at]==='雫'")
    tap('idKey:U')
    size(960,536)
    shot('drill-land12')
    tap('idNext')
    tap('idKey:T')
    tap('idNext')
    tap('idKey:I')
    tap('idNext')
    assert '4 / 5' in page.inner_text('body')
    assert ev("db.events.length===1 && q.c==='沢'")
    page.reload()
    tap('tab:lesson')
    tap('drill:recall')
    assert ev("idRun.chars[0]==='明' && !idRun.guided")
    assert page.locator('.recall-keys button').count()==15
    page.keyboard.press('g')
    assert ev("db.idStats['明'].debt===1")
    tap('tab:lesson')
    tap('drill:weak')
    tap('idKey:G')
    assert ev("db.idStats['明'].debt===0 && !idWeak().length")
    page.keyboard.press('Escape')
    assert ev("tab==='lesson'")
    ev("db.theme='dark';applyTheme()")
    page.set_viewport_size(dict(width=412,height=800))
    tap('drill:guide')
    tap('idKey:?')
    shot('dark12')
    assert ev('document.documentElement.scrollWidth===innerWidth')
    tap('tab:lesson')
    tap('tab:find')
    page.fill('#lookup','栞')
    tap('lookup')
    assert '仅提供编码' in page.inner_text('.sheet')
    tap('single:栞')
    tap('hint')
    assert page.inner_text('.parts').startswith('G')
    submit('gdfs')
    status('right','提示后正确')
    assert not errors,errors
    print('PASS name lookup, code lookup, strokes, 15-key matrix, both drills, retry priority, persistence, raw code hints')
    browser.close()
