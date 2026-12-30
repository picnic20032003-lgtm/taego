P='return JSON.stringify([S(),SA()])'
@step('probe_portrait')
def a(): js("location.href='http://localhost:8000/ci/probe.html?set=1#s=HELLO123'"); time.sleep(3); print(js(P))
@step('probe_portrait_swiped')
def a(): up(); print(js(P)); up(); print(js(P))
@step('probe_land')
def a(): nat(); D.orientation='LANDSCAPE'; time.sleep(3); print(js(P))
@step('probe_land_reload')
def a(): js('location.reload()'); time.sleep(3); print(js(P))
@step('probe_land_swiped')
def a(): up(); print(js(P)); up(); print(js(P))
@step('game_land')
def a():
    js("location.href='http://localhost:8000/index.html'"); t=time.time()
    while time.time()-t<150:
        time.sleep(3); s=js("return JSON.stringify([document.body.dataset.s,document.getElementById('err').textContent,document.getElementById('msg').textContent,innerWidth,innerHeight])"); print(s,flush=True)
        if '"title"' in s or (len(json.loads(s)[1])>3): break
    print(js("const g=window.game;return JSON.stringify([g&&g.qKey,g&&g.gpu,g&&g.pipe&&[g.pipe.w,g.pipe.h],document.body.className])"))
@step('game_play')
def a():
    js("game.noSave=true;game.god=true;game.start()"); time.sleep(12)
    print(js("const g=game;return JSON.stringify([g.state,document.getElementById('err').textContent,g.pipe.w,g.pipe.h,Object.keys(g.dinos.assets).length])"))
@step('game_land_swiped')
def a(): up(); print(js("return JSON.stringify([innerWidth,innerHeight])"))
@step('share_portrait')
def a():
    nat(); D.orientation='PORTRAIT'; time.sleep(2); js("location.href='http://localhost:8000/ci/probe.html?set=1#s=HELLO123'"); time.sleep(3); nat(); open('out/src_safari.xml','w').write(D.page_source)
@step('share_sheet')
def a():
    nat(); E=D.find_elements('-ios predicate string',"label CONTAINS 'Share' OR name=='ShareButton' OR label CONTAINS 'More'"); print([(e.get_attribute('name'),e.get_attribute('label')) for e in E]); (next((e for e in E if 'hare' in (e.get_attribute('name') or '')+(e.get_attribute('label') or '')),E[0])).click(); time.sleep(2); open('out/src_share.xml','w').write(D.page_source)
