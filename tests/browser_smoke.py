"""Exercise real retained RFC metadata at a Pages project subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil,tempfile,threading,os
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def main():
 screenshots=ROOT/'browser-checks';screenshots.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory() as temp:
  shutil.copytree(ROOT/'dist',Path(temp)/'example-tool');server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temp));threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
   with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'));page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/');expect(page.locator('#record-title')).to_have_text('HTTP Semantics',timeout=20000)
    for width in (320,1280):
     page.set_viewport_size({'width':width,'height':900})
     page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/?paper=1149&update=6214#updates')
     expect(page.locator('#sequel')).to_have_value('6214')
     expect(page.locator('#sequel-note')).to_contain_text('IPv6')
     page.locator('[data-paper="2324"]').press('Enter')
     expect(page.locator('#sequel')).to_have_value('7168')
     page.locator('#leaders').click()
     expect(page.locator('#post-list button')).to_have_count(4)
     page.locator('[data-paper="1035"]').click()
     expect(page.locator('#sequel')).to_have_value('1876')
     assert page.get_attribute('#post-share','href')=='?paper=1035&update=1876#updates'
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
     page.locator('#sequel-open').click()
     expect(page.locator('#record-number')).to_have_text('RFC 1876')
     page.goto('about:blank')
    page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/')
    expect(page.locator('#record-title')).to_have_text('HTTP Semantics')
    page.locator('#query').fill('RFC-1883')
    page.locator('#query').press('Enter')
    expect(page.locator('#paths .step')).to_have_text(['RFC 1883','RFC 2460','RFC 8200'])
    page.locator('#paths button').last.click()
    expect(page.locator('#record-number')).to_have_text('RFC 8200')
    page.locator('#from').fill('2025')
    page.locator('#more-picks summary').click()
    page.locator('#reading a[href="#rfc=2324"]').click()
    expect(page.locator('#record-number')).to_have_text('RFC 2324')
    expect(page.locator('#reading-note')).to_contain_text('418')
    expect(page.locator('#from')).to_have_value('')
    expect(page.locator('#links a').first).to_have_attribute('href','https://www.rfc-editor.org/rfc/rfc2324.html')
    page.reload()
    expect(page.locator('#query')).to_have_value('2324')
    expect(page.locator('#record')).to_be_focused()
    page.locator('#query').fill('2324');expect(page.locator('#result-count')).to_have_text('1 matching RFC');page.locator('#results button').click();expect(page.locator('#record-number')).to_have_text('RFC 2324')
    with page.expect_download() as download:page.locator('#save').click()
    assert download.value.suggested_filename=='rfc-2324-trail.json'
    page.locator('#query').fill('9110');page.locator('#results button').click();page.locator('#relations button',has_text='RFC 7231').click();expect(page.locator('#record-number')).to_have_text('RFC 7231')
    page.locator('#depth').select_option('2');expect(page.locator('#trail-status')).to_contain_text('relationships')
    page.locator('#query').fill('<img src=x onerror=alert(1)>');expect(page.locator('#empty')).to_be_visible();assert page.locator('img').count()==0
    page.locator('#clear').click()
    with page.expect_download() as download:page.locator('#export').click()
    assert download.value.suggested_filename=='rfc-trail-results.csv'
    page.screenshot(path=str(screenshots/'desktop.png'),full_page=True);page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),page.evaluate('({page:document.documentElement.scrollWidth,viewport:innerWidth})');page.screenshot(path=str(screenshots/'mobile.png'),full_page=True);assert not errors,errors;browser.close()
   print('Browser checks passed: full capture, arbitrary RFC, relationships, exports and mobile')
  finally:server.shutdown()
if __name__=='__main__':main()
