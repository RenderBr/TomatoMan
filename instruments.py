"""Print a small playable instrument bank for each arrangement, ready for Web Audio."""
from library import instrument, styles
from remix import hz, peak, noise, time, fade, growl, signal, tau, filt, np, Path, base64, json, rate

# Order matches the library. Conservative gain and gate values leave space
# for the same timbre in the backing arrangement, even on two-key hits.
voices=[
 ('Original','Synth pluck','pluck',12,.91,1.0),
 ('Dubstep','Wobble bass','wub',-12,1.16,.84),
 ('Country','Clean guitar','country',0,1,1),
 ('Rap','808 bass','808',-12,1.13,.84),
 ('Rock','Overdrive','drive',0,.89,.96),
 ('Pop','Glass keys','glass',12,.85,1.06),
 ('Funk','Slap bass','slap',-12,1.13,.87),
 ('Reggae','Offbeat organ','organ',0,.94,.63),
 ('Jazz','Muted trumpet','horn',0,.88,1.03),
 ('Reggaeton','Marimba','marimba',12,.95,1.06),
 ('Metal','Power chords','power',-12,.98,.78),
 ('Disco','String stabs','disco',12,.83,.77),
 ('Synthwave','Analog lead','saw',0,.84,1.10),
 ('House','Piano stabs','house',0,.93,.77),
 ('Techno','Acid synth','acid',-12,.93,.88),
 ('Trap','Trap bells','bell',12,.82,1.24),
 ('Lo-fi','Tape keys','tape',0,.93,1.18),
 ('Blues','Slide guitar','slide',0,.94,1.16),
 ('Classical','Pizzicato','pizz',0,.94,1.18),
 ('Drum & Bass','Reese bass','reese',-12,1.02,.84),
 ('8-Bit','Pulse lead','chip',12,.76,.67),
 ('R&B','Electric keys','rhodes',0,.93,1.13),
 ('Piano','Concert piano','piano',0,.99,1.20),
 ('Ambient','Vibraphone','vibes',12,.80,1.38)
]
assert [v[0] for v in voices[4:]]==[s[0] for s in styles]

def render(kind,m):
    t=time(1.3)
    f=hz(m)
    w=tau*t*f
    def voice(name,pitch=m):return instrument(name,pitch)
    if kind=='wub':
        x=growl(m,1.3,4)+.15*np.sin(2*w)
    elif kind=='808':
        p=w+3.6*(1-np.exp(-t*89))
        x=np.tanh(1.7*np.sin(p)+.42*np.sin(2*p)+.31*np.sin(3*p))
        x+=.56*noise(1.3,[850,6200])*np.exp(-t*133)
        x*=np.exp(-t*2.32)
    elif kind=='glass':
        x=voice('bell')+.36*voice('rhodes',m-12)+.25*np.sin(2*w)*np.exp(-10*t)
    elif kind=='power':
        x=filt(np.tanh(3.6*(voice('chug')+.75*voice('chug',m+7)+.55*voice('chug',m+12))),[78,3300],'bandpass')
    elif kind=='disco':
        # A short bow attack, doubled an octave below.
        x=(voice('strings')+.5*voice('strings',m-12))/np.maximum(.14,np.minimum(1,t/.115))
        x*=np.exp(-4*t)
    elif kind=='horn':
        phase=w-.56*(1-np.exp(-t*72))+.093*np.sin(t*32)
        x=sum(np.sin(i*phase)*i**(-.68)*(.73+.4*np.sin(i*1.4)) for i in range(1,12))
        x=filt(x,2840)*np.minimum(1,t/.017)+.07*noise(1.3,[1200,5100])*np.exp(-t*58)
    elif kind=='house':
        x=voice('piano')+.72*voice('piano',m+12)+.25*voice('clav',m+12)
        x*=np.exp(-t*3.5)
    elif kind=='tape':
        j=t*rate+5*np.sin(28*t)+1.3*np.sin(93*t)
        x=filt(np.interp(j,np.arange(len(t)),voice('rhodes')),1470)
        x=np.tanh(1.65*x+.07*voice('bell',m+12))
    elif kind=='pizz':
        x=sum(np.sin(w*i*(1+.000047*i*i))*np.sin(.82*i)*np.exp(-t*(1.95+1.8*i))/i**.6 for i in range(1,16))
        x+=.125*noise(1.3,[600,2500])*np.exp(-102*t)
    elif kind=='pluck':
        x=voice('pluck')+.29*voice('bell')+.15*np.sin(w*.5)*np.exp(-t*2.5)
    elif kind=='organ':
        x=(voice('organ')+.56*voice('organ',m+12))*np.exp(-t*2.3)
    elif kind=='vibes':
        x=voice('vibes')*(.86+.14*np.cos(t*32))+.23*np.sin(w*.5)
    else:
        x=voice(kind)
    # Calibrate the attack with a presence-weighted short-term energy measure.
    x=filt(x,8100)*fade(t,.002,.046)
    def energy(y):
        return np.sqrt(np.mean((y*y+.80*filt(y,530,'highpass')**2)[:5200]))
    x=np.tanh(.35*x/energy(x))
    x*=.236/energy(x)
    pcm=signal.resample_poly(x,3,4)
    return base64.b64encode((np.clip(pcm,-1,1)*32767).astype('<i2').tobytes()).decode()

data=[]
for song,name,kind,shift,level,gate in voices:
    bank={} if kind=='country' else {key:render(kind,key+shift) for key in [42,48,53,57,60,65,71]}
    data.append(dict(name=name,level=level,gate=gate,samples=bank))
Path('assets/instruments.js').write_text('const instruments='+json.dumps(data)+';\n')
print('Wrote',len(data),'instrument definitions')
