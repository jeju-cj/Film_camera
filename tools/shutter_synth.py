# 기계식 필름 카메라 셔터 소리를 직접 합성 (모드 합성: 금속 부품의 감쇠 진동 + 짧은 잡음 충격)
import numpy as np, wave
SR=44100; T=0.56; N=int(SR*T); t=np.arange(N)/SR; out=np.zeros(N)
rng=np.random.default_rng(7)
def modes(t0, fr, dec, amp, att=0.0004):
    s=np.zeros(N); i0=int(t0*SR); tt=t[i0:]-t0
    env_a=1-np.exp(-tt/att)
    for f,d,a in zip(fr,dec,amp):
        f=f*(1+rng.normal(0,.01)); s[i0:]+=a*env_a*np.exp(-tt/d)*np.sin(2*np.pi*f*tt+rng.uniform(0,6.28))
    return s
def burst(t0, dur, amp, color=0.0):
    s=np.zeros(N); i0=int(t0*SR); n=int(dur*SR*6); x=rng.normal(0,1,n)
    if color: # one-pole lowpass for darker noise
        y=np.zeros(n); a=color
        for k in range(1,n): y[k]=a*y[k-1]+(1-a)*x[k]
        x=y/np.std(y)
    env=np.exp(-np.arange(n)/(dur*SR)); m=min(n,N-i0); s[i0:i0+m]=(amp*x*env)[:m]; return s
# 1) 셔터 버튼 릴리즈 + 앞막: 밝은 금속 딸깍
out+=modes(0.0,[1870,2960,4420,6180,8350],[.010,.008,.006,.004,.003],[.55,.45,.35,.22,.12])
out+=burst(0.0,.0012,.55)
# 2) 미러가 올라가며 부딪히는 묵직한 '척'
out+=modes(0.003,[180,420,690,1150],[.018,.014,.010,.007],[.32,.30,.24,.15],att=.0012)
out+=burst(0.003,.004,.18,color=.85)
# 3) 뒷막 닫힘: 조금 낮고 부드러운 딸깍
out+=modes(0.072,[2120,3310,4980,7040],[.009,.007,.005,.003],[.42,.36,.24,.1])
out+=burst(0.072,.001,.35)
# 4) 미러가 내려오며 '착' + 완충 떨림
out+=modes(0.081,[160,380,640,1020],[.024,.016,.011,.008],[.34,.30,.22,.14],att=.0015)
out+=burst(0.081,.006,.16,color=.9)
for k,dt in enumerate([.012,.021,.029]):
    out+=modes(0.081+dt,[2600,4100],[.002,.0015],[.06/(k+1),.04/(k+1)])
# 5) 필름 감는 레버 래칫: 가볍게 '드르륵'
tt0=0.30; tick=tt0
for k in range(9):
    a=.13*(1-k/12)
    out+=modes(tick,[3480,5230,7610],[.0028,.0021,.0016],[a,.7*a,.4*a])
    out+=burst(tick,.0006,a*.5)
    tick+=0.022+rng.uniform(-.003,.004)
fr=np.zeros(N); i0=int(tt0*SR); x=rng.normal(0,1,N-i0); y=np.zeros_like(x)
for k in range(1,len(x)): y[k]=.97*y[k-1]+.03*x[k]
fr[i0:]=.022*y/np.std(y); env=np.clip((t-tt0)/.02,0,1)*np.clip((tt0+.24-t)/.06,0,1); out+=fr*env
out-=np.convolve(out,np.ones(64)/64,'same')*0.0  # (no DC filter needed)
out=np.tanh(out*1.1)/np.tanh(1.1)
out/=np.abs(out).max(); out*=0.9
fade=np.ones(N); fade[-int(.02*SR):]=np.linspace(1,0,int(.02*SR)); out*=fade
pcm=(out*32767).astype('<i2')
with wave.open('/home/claude/snd/shutter.wav','wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
np.save('/home/claude/snd/sh.npy',out); print('ok',len(pcm))
