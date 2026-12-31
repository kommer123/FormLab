"""Browser smoke test, with synthetic ratings in a new ephemeral context only."""
from pathlib import Path
import os
import json
import tempfile
from playwright.sync_api import sync_playwright

URL = os.getenv("CHECK_URL", "http://127.0.0.1:3000/whole.html")
SCREEN = os.getenv("CHECK_SHOTS")


def check(browser, width):
    ctx = browser.new_context(viewport={"width": width, "height": 930}, accept_downloads=True)
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(4500)
    loc = p.locator

    def do(action):
        loc('[data-do="' + action + '"]:visible').last.click()

    def verify(name):
        assert not errors, errors
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), name
        body = loc("body").inner_text()
        assert "undefined" not in body and "NaN" not in body, name
        if SCREEN:
            p.screenshot(path=str(Path(SCREEN) / (name + str(width) + ".png")))

    p.goto(URL)
    assert loc(".choice").count() == 5
    verify("home")
    do("tab:paths")
    assert loc(".pathway").count() == 10
    verify("paths")
    do("route:clean-rail")
    assert "低位" in loc(".picked").inner_text()
    do("pick:4")
    for action in ["view:side", "view:front", "door:0.5", "view:iso", "door:1", "zoom", "door:0", "close"]:
        do(action)
    for tab in ["cut", "why", "source", "rule"]:
        do("info:" + tab)
        verify(tab)
    do("task")
    assert "固定条件" in loc("#task").input_value()
    do("close")
    do("tab:ref")
    assert loc(".library article").count() >= 10
    do("lib:paper")
    assert loc(".library article").count() >= 12
    do("tab:compare")
    loc("[data-duo='0']").select_option("1")
    assert loc("[data-duo='1']").input_value() == "0"
    verify("compare")
    do("tab:home")
    do("settings")
    loc("#topic").fill("轻盈")
    do("match")
    assert loc("#intent").input_value() == "weight"
    for el in loc(".limits input").all():
        el.fill("0")
    do("apply")
    assert loc(".choice").count() == 0
    do("reject")
    assert loc(".reject").count() == 8
    do("close")
    do("settings")
    do("restoreDefault")
    p.goto(URL+"?review=1")
    assert loc(".steps button").count() == 5 and loc(".choice").count() == 0
    verify("first")
    assert "走近时，变小了" not in loc("main").inner_text()
    do("step:4")
    do("phase")
    assert loc("[data-answer='read']").count() == 1
    for i in range(5):
        do("step:" + str(i))
        loc("[data-answer='read']").fill("第一印象 " + str(i))
        loc("[data-answer='group']").fill("合并" if i < 2 else "")
    p.reload()
    assert loc("[data-answer='read']").input_value() == "第一印象 0"
    do("step:4")
    do("phase")
    do("mark:mass")
    loc(".locator svg").scroll_into_view_if_needed()
    r = loc(".locator svg").bounding_box()
    p.mouse.move(r["x"]+r["width"]*.45, r["y"]+r["height"]*.35)
    p.mouse.down()
    p.mouse.move(r["x"]+r["width"]*.57, r["y"]+r["height"]*.72)
    p.mouse.up()
    assert loc(".locator .box rect").count() == 1
    loc("#effect").select_option("shallower")
    verify("mark")
    loc("#comment").fill("仅用合成意见 <img> & 甲乙")
    loc("#transfer").check()
    do("saveMark:mass")
    assert loc(".annotate img").count() == 0
    loc("#star").check()
    verify("second")
    do("comparevote")
    do("vote:left")
    loc("[data-answer='pair']").fill("测试理由")
    do("vote:right")
    do("backvote")
    for i in range(5):
        do("step:"+str(i))
        do("concept:4")
        do("form:"+str(5-i))
    do("finish")
    do("win:none")
    do("lock")
    verify("report")
    assert "本轮没有首选" in loc("main").inner_text()
    assert "1 对符合" in loc("main").inner_text()
    do("record")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "data.json"
        with p.expect_download() as handle:
            do("download")
        handle.value.save_as(path)
        data = json.loads(path.read_text(encoding="utf-8"))
        assert not data["draft"] and len(data["history"]) == 1
        review = data["history"][0]["review"]
        mark = review["ratings"][review["order"][0]]["local"]["mass"]
        assert mark["box"]["w"] > 0 and mark["effect"] == "shallower"
        assert review["phase"] == 3 and len(review["pairs"]) == 1
        assert review["pairs"][0]["note"] == "测试理由"
        p.evaluate("localStorage.clear()")
        p.goto(URL)
        do("record")
        loc("#load").set_input_files(path)
        do("import")
        do("tab:judge")
        do("round:0")
        verify("imported")
        do("tab:home")
        seen = False
        for i in range(5):
            do("pick:"+str(i))
            do("task")
            seen |= all(word in loc("#task").input_value() for word in ("仅用合成意见", "减浅四分之一"))
            do("close")
        assert seen, "A highly ranked, approved local note did not transfer"
    other = ctx.new_page()
    other.goto(URL)
    do("start")
    other.locator('[data-do="refresh"]').wait_for(timeout=3500)
    other.close()
    do("discard")
    do("confirmDiscard")
    verify("done")
    p.goto(URL.rsplit("/", 1)[0]+"/trial.html")
    verify("trial")
    assert "3.2" not in loc("#main").inner_text()
    for task in range(5):
        loc(f'[data-task="{task}"]').click()
        for i in range(4):
            loc('[data-field=read]').nth(i).fill("初看" + str(i))
            loc('[data-field=group]').nth(i).select_option("ABCD"[i])
    p.reload()
    assert loc('[data-field=read]').first.input_value() == "初看0"
    loc("#next").click()
    for task in range(5):
        loc(f'[data-task="{task}"]').click()
        for i in range(4):
            loc('[data-field=concept]').nth(i).select_option("3")
            loc('[data-field=form]').nth(i).select_option("4")
            loc('[data-field=deepen]').nth(i).select_option("yes")
    loc("#winner").select_option("none")
    loc("#lock").click()
    verify("trial-report")
    with p.expect_download() as handle:
        loc("#export").click()
    saved = json.loads(handle.value.path().read_text(encoding="utf-8"))
    assert saved["phase"] == 3 and len(saved["ratings"]) == 20
    assert all(r["count"] == 10 and r["yes"] == 10 for r in saved["results"]["paths"])
    p.reload()
    assert "首选" in loc("#main").inner_text() and "3.2" in loc("#main").inner_text()
    ctx.close()
    print("Passed", width, flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
        for size in [1366, 390]:
            check(chrome, size)
        chrome.close()
