import json,subprocess,time,re,traceback,os
from appium import webdriver
from appium.options.ios import XCUITestOptions
sh=lambda c:subprocess.run(c,shell=True,capture_output=True,text=True).stdout
J=json.loads(sh('xcrun simctl list devices available -j'))['devices']; rt=sorted([k for k in J if 'iOS' in k and any(d['name'].startswith('iPhone') for d in J[k])],key=lambda k:[int(x) for x in re.findall(r'\d+',k)])[-1]
c=[d for d in J[rt] if d['name'].startswith('iPhone')]; dev=next((d for d in c if d['name'] in('iPhone 17','iPhone 16','iPhone 18')),c[0]); print(rt,dev['name'],flush=True)
sh(f"xcrun simctl boot {dev['udid']}; xcrun simctl bootstatus {dev['udid']} -b")
o=XCUITestOptions(); o.udid=dev['udid']; o.platform_version='.'.join(re.findall(r'\d+',rt)); o.device_name=dev['name']; o.browser_name='Safari'; o.new_command_timeout=600; o.set_capability('appium:wdaLaunchTimeout',480000); o.set_capability('appium:wdaStartupRetries',3); o.set_capability('appium:webviewConnectTimeout',30000); o.set_capability('appium:includeSafariInWebviews',True); o.set_capability('appium:additionalWebviewBundleIds',['*']); o.set_capability('appium:safariInitialUrl','http://localhost:8000/ci/probe.html')
D=webdriver.Remote('http://127.0.0.1:4723',options=o); D.implicitly_wait(2); n=[0]
def shot(t): n[0]+=1; D.get_screenshot_as_file(f'out/{n[0]:02d}_{t}.png'); print('shot',n[0],t,flush=True)
def web():
    for _ in range(6):
        cs=[x for x in D.contexts if 'WEBVIEW' in x]
        if cs: D.switch_to.context(cs[-1]); return True
        time.sleep(2)
def nat(): D.switch_to.context('NATIVE_APP')
def js(s,*a): web(); r=D.execute_script(s,*a); return r
def step(name):
    def w(f):
        t=time.time()
        try: print('==',name,flush=True); f()
        except Exception as e: print('!!',name,str(e)[:600],flush=True)
        try: nat(); shot(name)
        except Exception as e: print('shot fail',str(e)[:200])
        print('   %.0fs'%(time.time()-t),flush=True)
    return w
def drag(x1,y1,x2,y2,d=.25): nat(); D.execute_script('mobile: dragFromToWithVelocity',{'fromX':x1,'fromY':y1,'toX':x2,'toY':y2,'pressDuration':.05,'holdDuration':.05,'velocity':1400})
def size(): nat(); s=D.get_window_size(); return s['width'],s['height']
def up():
    w,h=size(); drag(w*.5,h*.72,w*.5,h*.22); time.sleep(1.5)
exec(open('ci/plan.py').read())
D.quit()
