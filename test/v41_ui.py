"""Optional browser integration. Uses only temporary Chromium contexts."""
import os
import shutil
import json
from playwright.sync_api import sync_playwright

base = os.environ.get("CHECK_URL", "http://127.0.0.1:3000/lab41.html")
with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=shutil.which("chromium"), args=['--no-sandbox'])
    for width in (1280,390):
        context = browser.new_context(viewport={"width":width, "height":900})
        page = context.new_page()
        page.set_default_timeout(4500)
        page.on("dialog", lambda d: d.accept())
        errors = []
        page.on("pageerror", lambda e: errors.append(e))
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), page.url
        def act(value):
            page.locator('[data-action="'+value+'"]').first.click()
        def stored():
            return page.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('formlab.4.1.'))])")
        page.goto(base)
        fits()
        assert page.locator('.choice').count()==5, errors
        page.locator('a[href="#proof"]').first.click()
        page.wait_for_selector(".stats")
        initial = int(page.locator('.stats strong').first.inner_text())
        fits()
        act('toggle')
        assert "个人偏好已暂停" in page.inner_text("main")
        act('toggle')
        page.locator('a[href="#design"]').first.click()
        act("pick-"+page.locator(".choice").nth(1).get_attribute("data-action")[5:])
        act("jump")
        assert "按当前目标" in page.inner_text("#comparison + .duo + .verdict")
        page.select_option("#compare1",index=4)
        fits()
        act("configure")
        page.select_option("#theme","1")
        page.fill("#limit-entry","12")
        act("apply")
        assert '愿意靠近' in page.inner_text("h1")
        act("begin")
        page.wait_for_selector('.grading')
        fits()
        act('commit')
        assert stored()['draft']['review']['phase']==2
        act("local")
        page.fill('#comment','仅测试本部位 <b>浅一点</b>')
        page.select_option('#effect','shallower')
        page.check('#consent')
        page.select_option("#layer","surface")
        act("local")
        page.fill('#comment','测试不转给下一轮')
        act('vote-left')
        for i in range(5):
            act('go-'+str(i))
            act('rate-concept-'+str(i+1))
            act('rate-form-'+str(5-i))
        page.select_option('#winner','none')
        page.reload()
        page.wait_for_selector('.grading')
        assert stored()['history']==[]
        assert '测试本部位' in page.input_value('#comment')
        act('commit')
        page.wait_for_selector(".stats")
        assert int(page.locator('.stats strong').first.inner_text())==initial+5
        assert page.locator('.stats strong').last.inner_text()=='1'
        assert '测试不转给下一轮' not in page.inner_text('main')
        assert stored()['draft'] is None and len(stored()['history'])==1
        fits()
        with page.expect_download() as d:
            act('export')
        path=d.value.path()
        with open(path) as f:
            assert json.load(f)['schema']=='formlab.work.4.1'
        page.set_input_files('#import',path)
        page.wait_for_function("document.querySelector('#notice').textContent.includes('已核对')")
        page.reload()
        page.wait_for_selector('.stats')
        assert int(page.locator('.stats strong').first.inner_text())==initial+5
        page.locator('a[href="#design"]').first.click()
        act('configure')
        for k in ['entry','base','canopy','control','side']:
            page.fill('#limit-'+k,'0')
        act('apply')
        assert page.locator('.choice').count()==0 and page.locator('[data-action=begin]').is_disabled()
        assert not errors, errors
        print('PASS',width,initial,'reviews + 5 simulated, one approved change')
        context.close()
    browser.close()
