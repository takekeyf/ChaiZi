"""Play the 明 / 线 example with the touch and physical keyboards."""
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

    ev("startRound(['明','线','拆'], '今日练习')")
    submit('jeg')
    status('right','全码正确')
    tap('enter')
    for k in 'XGY':
        tap('key:'+k)
    tap('enter')
    status('wrong','输入错误')
    assert page.locator('.comparison em').all_inner_texts() == ['Y','T']
    assert ev("getComputedStyle($('.comparison em')).fontSize === getComputedStyle($('.comparison b')).fontSize")
    assert '第 3 码（识别码）应为 T' == page.inner_text('.difference')
    shot('line-wrong')
    for wh in [(850,520),(960,536),(740,510),(412,800),(360,720),(600,900),(1100,700)]:
        size(*wh)
    ev("db.theme='dark';applyTheme()")
    size(960,536)
    shot('line-dark')
    tap('enter')
    submit('xgy')
    assert '输入错误' in page.inner_text('.retry-error .prompt')
    assert 'XGT' not in page.inner_text('body') and ev('q.code')=='XGY'
    shot('line-retry')
    page.keyboard.press('Backspace')
    assert not page.locator('.retry-error').count() and ev('q.code')=='XG'
    submit('y')
    submit('xgt')
    status('right','重打正确')
    assert ev("db.cards['线'].n === 1 && db.cards['线'].weak && db.events.length===2")
    shot('line-right')
    tap('enter')
    submit('rryz')
    status('wrong','输入错误')
    tap('enter')
    submit('rrrr')
    assert ev('q.retryError')
    tap('hint')
    assert ev("!q.retryError && q.code === ''")
    submit('rryy')
    status('right','重打正确')
    ev("startRound(['线','明','拆'], '单字练习')")
    submit('xg')
    status('right','简码正确')
    tap('enter')
    tap('hint')
    submit('je')
    status('right','提示后正确')
    tap('enter')
    tap('key:J')
    tap('forget')
    status('reveal','未提交')
    assert not page.locator('.wrong,.right').count()
    tap('enter')
    submit('jegz')
    tap('forget')
    status('reveal','未提交')
    ev("startRound(['明','明','线'], '今日练习')")
    submit('j')
    status('wrong', '全码还差 EG')
    tap('enter')
    submit('je')
    tap('enter')
    submit('jega')
    status('wrong', '全码末尾多了 A')
    tap('enter')
    submit('je')
    tap('enter')
    submit('xy')
    status('wrong', '简码')
    assert page.locator('.comparison em').all_inner_texts() == ['Y','G']
    assert not errors, errors
    print('PASS tap, hardware keyboard, full/short/assisted codes, correction, repeat, reveal, study history and layout')
    browser.close()
