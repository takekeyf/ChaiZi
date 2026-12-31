"""Five-zone lesson, touch, hardware and local mistake history."""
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
    tap('tab:lesson')
    assert page.locator('.zone-board .zone-cap').count()==26
    assert ev('zoneKeys.join(" ")')=='GFDSA HJKLM TREWQ YUIOP NBVCX'
    shot('zones13')
    for i, row in enumerate(['GFDSA','HJKLM','TREWQ','YUIOP','NBVCX']):
        tap('zone:'+str(i))
        assert page.locator('.zone-board .zone-lit').count()==5
        assert page.locator('.zone-strip b').all_text_contents()==list(row)
        for j, key in enumerate(row):
            page.locator('.zone-board [data-a="zoneKey:'+key+'"]').tap()
            assert page.locator('.zone-cap[aria-pressed=true] small').inner_text()==str(i+1)+str(j+1)
            assert page.inner_text('.zone-strip .z-selected b')==key
            if j<3:
                assert page.inner_text('#idTable .active-id b')==key
                assert ev('D[chosenExample].f.slice(-1)')==key
            else:
                assert '可用来取字根' in page.inner_text('.zone-case')
    page.keyboard.press('u')
    assert '42' in page.inner_text('.zone-case') and '雫' in page.inner_text('.zone-case')
    shot('zone-u13')
    tap('example:男')
    assert page.inner_text('.zone-cap[aria-pressed=true] small')=='52'
    for w,h in [(360,720),(412,800),(680,1040),(850,520),(960,536),(1100,700)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert ev('document.documentElement.scrollWidth<=innerWidth')
        assert ev("[...document.querySelectorAll('.zone-cap,.zone-strip button,.zone-tabs button')].every(b=>b.scrollWidth<=b.clientWidth+1)")
    ev("db.theme='dark';applyTheme();scrollTo(0,0)")
    page.set_viewport_size(dict(width=412,height=800))
    shot('zone-mobile13')
    page.locator('[data-a="drill:step"]').first.tap()
    assert ev('idRun.step && idRun.zone===-1')
    tap('zoneTry:1')
    tap('resetZone')
    tap('zoneTry:0')
    tap('idKey:S')
    assert ev("!idRun.pick && !db.idStats['明']")
    tap('idKey:G')
    assert ev("idRun.score===1 && db.idStats['明'].hits===1")
    page.keyboard.press('Enter')
    page.keyboard.press('1')
    page.keyboard.press('f')
    assert ev("idRun.pick==='F' && db.idStats['打'].debt===2")
    assert '应选竖区' in page.inner_text('.drill-answer')
    tap('idNext')
    page.keyboard.press('3')
    page.keyboard.press('t')
    tap('idNext')
    size(960,536)
    tap('zoneTry:3')
    shot('zone-step13')
    tap('idKey:U')
    assert '42 → U' in page.inner_text('.drill-answer')
    tap('idNext')
    tap('zoneTry:4')
    tap('idKey:B')
    tap('idNext')
    assert '4 / 5' in page.inner_text('body')
    assert ev('db.events.length===0')
    page.reload()
    tap('tab:lesson')
    tap('drill:weak')
    assert ev('idRun.chars[0]==="打"')
    assert not errors, errors
    print('PASS 25 zone positions, 15 examples, guided drill, touch, physical keys, dark, six widths and review')
    browser.close()
