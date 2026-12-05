"""Run the browser checks in an isolated server with temporary content."""
from pathlib import Path
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect

class Settings:
    password = "local-test-only-passphrase"
    preview = "https://preview.example.test"
    origin = "https://workshop.example.test"

def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]

def wait_for_server(url, server):
    for _ in range(80):
        if server.poll() is not None:
            raise RuntimeError("App exited during startup")
        try:
            with urlopen(url, timeout=0.5):
                return
        except OSError:
            time.sleep(.1)
    raise RuntimeError("App did not start")

def check_browser(base, browser):
    desktop = browser.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    desktop.on("pageerror", lambda e: errors.append(str(e)))
    sitemap = desktop.request.get(base + "/sitemap.xml")
    namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    routes = [node.text.removeprefix(Settings.preview) for node in ElementTree.fromstring(sitemap.text()).findall(".//s:loc", namespace)]
    assert len(routes) == 34
    for route in routes + ["/privacy", "/zh/privacy"]:
        response = desktop.goto(base + route)
        assert response.status == 200, route
        assert response.headers["x-robots-tag"] == "noindex, nofollow", route
        assert desktop.locator("h1").count() == 1, route
        assert desktop.locator("html").get_attribute("lang") == ("zh" if route.startswith("/zh") else "en")
        assert desktop.locator("meta[name=description]").get_attribute("content")
    assert desktop.goto(base + "/absent").status == 404
    desktop.goto(base + "/services/pdr")
    expect(desktop.locator(".pdr-photo img")).to_be_visible()
    slider=desktop.get_by_role("slider")
    slider.focus()
    slider.press("ArrowRight")
    expect(slider).to_have_value("51")
    assert desktop.locator(".compare").evaluate("(el) => el.style.getPropertyValue('--split')") == "51%"
    desktop.get_by_role("link",name="Get a quote").click()
    expect(desktop.locator("select[name=service]")).to_have_value("pdr")
    desktop.locator("select[name=service]").select_option("unsure")
    desktop.locator("select[name=damage]").select_option("dent")
    desktop.locator("input[name=vehicle]").fill("Test vehicle")
    desktop.get_by_role("button",name="Prepare enquiry").click()
    expect(desktop.locator("#draft")).to_have_value("Hi NEW SPEED WORKSHOP, I would like a repair assessment.\nService: Paintless Dent Repair\nDamage: Dent with paint apparently intact\nVehicle: Test vehicle\nI can share photos here.")
    assert desktop.locator("#quote-wa").count()==0
    for width in (320, 390, 768):
        mobile=browser.new_page(viewport={"width":width,"height":844},is_mobile=True,has_touch=True)
        for route in ("/", "/zh", "/paint-packages", "/zh/quote", "/services/pdr"):
            mobile.goto(base+route)
            assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width,route)
        mobile.goto(base)
        mobile.get_by_role("button",name="Menu").click()
        mobile.locator("#main-nav").get_by_role("link",name="Services",exact=True).click()
        expect(mobile.locator("h1")).to_have_text("Automotive paint & body services")
        mobile.close()
    assert desktop.request.get(base+"/admin/export").headers["content-type"].startswith("text/html")
    rejected=desktop.request.post(base+"/admin/save",form={"slug":"unauthorized"},headers={"Origin":base})
    assert rejected.status==403
    desktop.goto(base+"/admin")
    desktop.get_by_label("Username").fill("admin")
    desktop.get_by_label("Password").fill(Settings.password)
    desktop.get_by_role("button",name="Sign in").click()
    expect(desktop.get_by_text("No entries yet.")).to_be_visible()
    csrf=desktop.locator('input[name=csrf]').first.get_attribute("value")
    assert desktop.request.post(base+"/admin/save",form={"kind":"case"},headers={"Origin":base}).status==403
    uploaded=desktop.request.post(base+"/admin/upload",headers={"Origin":base,"X-CSRF-Token":csrf},data=Path("public/pdr-workshop.webp").read_bytes())
    assert uploaded.status==201
    private_asset=uploaded.json()["url"]
    assert desktop.request.get(base+private_asset).status==404
    desktop.get_by_label("URL slug").fill("test-fender")
    desktop.get_by_label("Title (English)").fill("Test fender")
    desktop.get_by_label("Case service").select_option("pdr")
    desktop.get_by_label("Primary image URL or case photo before repair").fill(private_asset)
    desktop.get_by_label("Case photo after repair").fill("/assets/hero.webp")
    desktop.get_by_role("button",name="Save entry").click()
    assert "Draft" in desktop.locator(".admin-record").first.inner_text()
    assert "Test fender" not in desktop.request.get(base+"/services/pdr").text()
    desktop.get_by_label("Published").check()
    desktop.get_by_role("button",name="Save entry").click()
    assert desktop.request.get(base+private_asset).status==200
    assert "Test fender" in desktop.request.get(base+"/services/pdr").text()
    desktop.get_by_role("button",name="Delete entry").click()
    assert desktop.request.get(base+private_asset).status==404
    desktop.get_by_label("Type").select_option("certificate")
    desktop.get_by_label("URL slug").fill("1")
    desktop.get_by_label("Title (English)").fill("Test diploma")
    desktop.get_by_label("Primary image URL or case photo before repair").fill("/assets/logo.webp")
    desktop.get_by_label("Published").check()
    desktop.get_by_role("button",name="Save entry").click()
    assert desktop.request.get(base+"/admin/export").json()["entries"][0]["title"]=="Test diploma"
    desktop.goto(base+"/certifications")
    desktop.get_by_role("button",name="Enlarge diploma").click()
    expect(desktop.locator("dialog")).to_be_visible()
    desktop.get_by_role("button",name="Close").click()
    expect(desktop.locator("dialog")).not_to_be_visible()
    desktop.goto(base+"/admin")
    desktop.get_by_role("button",name="Sign out").click()
    expect(desktop.get_by_role("button",name="Sign in")).to_be_visible()
    assert not errors, errors

def check_production_mode(base, browser):
    page=browser.new_page()
    outgoing=[]
    def intercept(route):
        outgoing.append(route.request.url)
        route.fulfill(status=200,body="")
    page.route("https://www.googletagmanager.com/**",intercept)
    page.route("https://connect.facebook.net/**",intercept)
    page.goto(base+"/quote?utm_source=campaign")
    assert page.locator("link[rel=canonical]").get_attribute("href")==Settings.origin+"/quote"
    assert page.locator("meta[name=robots]").get_attribute("content")=="index,follow"
    assert outgoing==[]
    page.get_by_role("button",name="Decline").click()
    expect(page.locator(".consent")).to_have_count(0)
    assert outgoing==[]
    page.goto(base+"/privacy?utm_source=campaign")
    page.get_by_role("button",name="Allow").click()
    page.wait_for_function("window.dataLayer?.length > 0 && window.fbq?.queue.length > 0")
    assert len(outgoing)==2
    page.goto(base+"/quote")
    page.locator("select[name=service]").select_option("pdr")
    page.locator("select[name=damage]").select_option("dent")
    page.locator("input[name=vehicle]").fill("Test vehicle")
    page.get_by_role("button",name="Prepare enquiry").click()
    assert page.locator("#quote-wa").get_attribute("href").startswith("https://wa.me/60100000000?text=")
    page.locator("#quote-wa").evaluate("(el)=> el.addEventListener('click',e=>e.preventDefault())")
    page.locator("#quote-wa").click()
    assert page.evaluate("dataLayer.some(e=>e[1]==='whatsapp_click' && e[2].campaign_source==='campaign')")
    assert page.evaluate("fbq.queue.some(e=>e[1]==='WhatsAppClick')")
    page.goto(base+"/privacy")
    page.get_by_role("button",name="Decline").click()
    page.wait_for_function("window.dataLayer === undefined")
    assert page.evaluate("sessionStorage.getItem('nsw-attribution')") is None

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    for live,test in [(False,check_browser),(True,check_production_mode)]:
        port=free_port()
        base=f"http://127.0.0.1:{port}"
        env={**os.environ,"PORT":str(port),"DATA_DIR":str(Path(tmp)/str(live)),"ADMIN_PASSWORD":Settings.password,"SESSION_SECRET":"s"*40,"ADMIN_USER":"admin","INSECURE_LOCAL_COOKIES":"true","PREVIEW_URL":Settings.preview,"PUBLIC_SITE":str(live).lower(),"SITE_URL":Settings.origin if live else "","TRACKING_APPROVED":str(live).lower(),"GA4_ID":"G-TEST123","META_PIXEL_ID":"100000000000000","WHATSAPP_VERIFIED":str(live).lower(),"WHATSAPP_NUMBER":"60100000000"}
        server=subprocess.Popen(["node","src/server.mjs"],env=env)
        try:
            wait_for_server(base,server)
            test(base,browser)
        finally:
            server.terminate()
            server.wait(5)
    print("PASS: 36 routes, 3 mobile widths, PDR slider, quote, CMS auth/upload/draft/publish/delete/export, diploma zoom, SEO, consent/UTM/WhatsApp tracking with mocked analytics.")
