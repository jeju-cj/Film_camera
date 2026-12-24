# 기계식 카메라 셔터 소리 v2: 잡음 충격을 금속 공진 필터 묶음에 통과시키고(사인파 대신), 몸체 울림·작은 방 잔향을 더함
import numpy as np, wave, sys
from scipy.signal import lfilter, butter, sosfilt
SR = 48000
def rng(s): return np.random.default_rng(s)
def bp(f, q):  # 2차 공진(대역통과) 필터 계수
    w = 2*np.pi*f/SR; a = np.sin(w)/(2*q)
    b = np.array([a, 0, -a]); A = np.array([1+a, -2*np.cos(w), 1-a]); return b/A[0], A/A[0]
def exc(n, dur, r, color=None):  # 짧은 잡음 충격
    x = r.normal(0, 1, n); m = int(dur*SR); env = np.zeros(n); env[:m] = np.exp(-np.arange(m)/(dur*SR/4))
    x = x*env
    if color: x = sosfilt(butter(2, color, 'low', fs=SR, output='sos'), x)
    return x
def strike(T, t0, amp, modes, r, burst=.0015, noise=.25, tone=None):
    """금속 부품이 부딪히는 소리 한 번: modes = (최저Hz, 최고Hz, 개수, Q범위, 밝기기울기)"""
    n = len(T); i0 = int(t0*SR); L = n - i0; out = np.zeros(n)
    if L <= 0: return out
    e = exc(L, burst, r, tone)
    lo, hi, k, (q1, q2), tilt = modes; s = np.zeros(L)
    for j in range(k):
        f = np.exp(r.uniform(np.log(lo), np.log(hi))); q = r.uniform(q1, q2)
        b, a = bp(f, q); g = (f/lo)**(-tilt) * r.uniform(.5, 1.0)
        s += g*lfilter(b, a, e)
    s /= (np.abs(s).max()+1e-9)
    raw = e/(np.abs(e).max()+1e-9)
    out[i0:] = amp*((1-noise)*s + noise*raw)
    return out
def thump(T, t0, amp, f0, r, dec=.03):  # 몸체가 '툭' 울리는 낮은 소리
    n = len(T); i0 = int(t0*SR); L = n-i0; out = np.zeros(n)
    e = exc(L, .004, r, 900); s = np.zeros(L)
    for f, g in [(f0, 1), (f0*1.9, .55), (f0*3.1, .3)]:
        b, a = bp(f, 3.5); s += g*lfilter(b, a, e)
    s *= np.exp(-np.arange(L)/(dec*SR)); out[i0:] = amp*s/(np.abs(s).max()+1e-9); return out
def room(x, r, rt=.11, mix=.12, lp=5500):  # 작은 방 잔향
    n = int(rt*SR*1.5); ir = r.normal(0, 1, n)*np.exp(-6.9*np.arange(n)/(rt*SR))
    ir = sosfilt(butter(2, lp, 'low', fs=SR, output='sos'), ir); ir[:int(.004*SR)] = 0; ir /= np.sqrt((ir**2).sum())
    wet = np.convolve(x, ir)[:len(x)]; return x + mix*wet/ (np.abs(wet).max()+1e-9)*np.abs(x).max()
def ratchet(T, t0, k, gap, amp, r, lo=2500, hi=9000):
    out = np.zeros(len(T)); t = t0
    for j in range(k):
        out += strike(T, t, amp*(1-.25*j/k)*r.uniform(.8, 1), (lo, hi, 10, (12, 30), .4), r, burst=.0006, noise=.35)
        t += gap*r.uniform(.85, 1.15)
    return out
def friction(T, t0, dur, amp, r, f=3200):
    n = len(T); i0 = int(t0*SR); L = min(n-i0, int(dur*SR)); out = np.zeros(n)
    x = sosfilt(butter(2, [f*.6, f*1.6], 'band', fs=SR, output='sos'), r.normal(0, 1, L))
    env = np.sin(np.linspace(0, np.pi, L))**.7; out[i0:i0+L] = amp*x*env/(np.abs(x).max()+1e-9); return out
def motor(T, t0, dur, amp, r, f0=95, f1=135):
    n = len(T); i0 = int(t0*SR); L = min(n-i0, int(dur*SR)); out = np.zeros(n); t = np.arange(L)/SR
    f = f0 + (f1-f0)*np.clip(t/(dur*.25), 0, 1) - (f1-f0)*.6*np.clip((t-dur*.8)/(dur*.2), 0, 1)
    ph = 2*np.pi*np.cumsum(f)/SR; s = sum(np.sin(k*ph)/k**1.1 for k in range(1, 18))
    whine = .35*np.sin(ph*11.3)  # 기어 소리
    s = s + whine + .5*r.normal(0, 1, L)
    s = sosfilt(butter(2, [300, 4500], 'band', fs=SR, output='sos'), s)
    env = np.clip(t/.03, 0, 1)*np.clip((dur-t)/.05, 0, 1); out[i0:i0+L] = amp*s*env/(np.abs(s).max()+1e-9); return out

def make(kind, seed):
    r = rng(seed)
    if kind == 'half':   # 하프 카메라(렌즈 셔터): 가볍고 또렷한 '틱' + 엄지 휠로 필름 감기
        T = np.zeros(int(.62*SR))
        x = strike(T, .000, 1.0, (1400, 11000, 26, (10, 35), .35), r, burst=.0008, noise=.3)
        x += strike(T, .0045, .45, (2000, 12000, 18, (12, 40), .3), r, burst=.0005)   # 셔터 날개 닫힘
        x += thump(T, .000, .25, 210, r, dec=.012)
        x += ratchet(T, .26, 6, .034, .24, r, 3000, 10000) + friction(T, .25, .24, .025, r, 4200)
        return room(x, r, .09, .10)
    if kind == 'slr':    # 수동 SLR: 미러가 올라가는 묵직한 '찰-칵' + 레버로 필름 감기
        T = np.zeros(int(.78*SR))
        x = strike(T, .000, .8, (900, 9000, 28, (6, 22), .45), r, burst=.0016, noise=.3, tone=7000)
        x += thump(T, .002, .9, 120, r, dec=.035)
        x += strike(T, .0035, .35, (300, 2500, 14, (4, 12), .3), r, burst=.003, noise=.2)   # 미러 완충
        x += strike(T, .068, .75, (1100, 9500, 26, (8, 28), .4), r, burst=.0012, noise=.3)  # 뒷막 + 미러 내려옴
        x += thump(T, .070, .7, 105, r, dec=.03)
        for k, dt in enumerate([.011, .019]): x += strike(T, .07+dt, .12/(k+1), (2500, 9000, 8, (15, 30), .3), r, burst=.0004)
        x += ratchet(T, .36, 7, .03, .2, r, 1800, 8000) + friction(T, .35, .27, .04, r, 2600)
        x += strike(T, .62, .3, (800, 6000, 16, (6, 18), .4), r, burst=.0012)  # 레버가 돌아와 멈춤
        return room(x, r, .13, .14)
    if kind == 'auto':   # 90년대 자동 카메라: 작은 '찰칵' + 모터가 '위잉' 필름을 감음
        T = np.zeros(int(.95*SR))
        x = strike(T, .000, .85, (1600, 10000, 22, (10, 30), .35), r, burst=.0009, noise=.3)
        x += strike(T, .006, .35, (2200, 11000, 14, (12, 30), .3), r, burst=.0005)
        x += thump(T, .000, .3, 230, r, dec=.012)
        x += motor(T, .16, .62, .2, r) + ratchet(T, .2, 14, .039, .04, r, 3000, 9000)
        x += strike(T, .79, .25, (900, 7000, 14, (6, 18), .4), r, burst=.001)
        return room(x, r, .1, .1)
    if kind == 'soft':   # 조용한: 짧고 부드러운 '톡' 한 번
        T = np.zeros(int(.25*SR))
        x = strike(T, .0, .8, (700, 6000, 20, (5, 16), .55), r, burst=.0015, noise=.15, tone=5000)
        x += thump(T, .0, .55, 160, r, dec=.02)
        return room(x, r, .08, .1)
def save(x, path, peak=.89):
    x = x - np.mean(x); x = np.tanh(1.3*x/np.abs(x).max())/np.tanh(1.3); x *= peak
    f = int(.008*SR); x[-f:] *= np.linspace(1, 0, f)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
    return x
if __name__ == '__main__':
    import os; os.makedirs(sys.argv[1], exist_ok=True)
    for k, sd in [('half', 11), ('slr', 23), ('auto', 31), ('soft', 41)]:
        x = save(make(k, sd), f'{sys.argv[1]}/shutter_{k}.wav'); np.save(f'{sys.argv[1]}/{k}.npy', x); print(k, len(x)/SR)
