"""Render the two alternate arrangements using the bundled recording and guitar.
Run with Python, NumPy, SciPy and FFmpeg including its Rubber Band filter.
The kit and electronic instruments below are synthesized at render time.
"""
from pathlib import Path
import base64, json, re, subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

work=Path('.work/remix')
work.mkdir(exist_ok=True,parents=True)
src=work/'source.m4a'
src.write_bytes(base64.b64decode(Path('assets/soundtrack.js').read_text().split("'")[1]))
rate=32000
n=round(57.6*rate)
tau=2*np.pi
rng=np.random.default_rng(2848)
rand=rng.uniform
hz=lambda m:440*2**((m-69)/12.)
def run(*args):
    subprocess.run(['ffmpeg','-v','error','-y',*args],check=True)
def backing(name,tempo):
    wav=work/(name+'.wav')
    run('-i',src,'-af',tempo,'-ar',str(rate),'-ac','2',wav)
    return wavfile.read(wav)[1].astype(float)/32768
def filt(x,f,mode='lowpass',order=2):
    return signal.sosfilt(signal.butter(order,f,btype=mode,output='sos',fs=rate),x,axis=0)
def time(t):
    return np.arange(round(rate*t))/rate
def fade(t,attack=.003,release=.023):
    return np.minimum(1,t/attack)*np.minimum(1,(t[-1]-t)/release)
def peak(a):
    return a/(abs(a).max()+1e-7)
def rms(a):
    return a/(np.sqrt(np.mean(a*a))+.000001)
def osc(t,f):
    return np.sin(tau*f*t)
def noise(d,band):
    t=time(d)
    return rms(filt(rng.normal(size=len(t)),band,'bandpass'))
def bus():
    return np.zeros((n,2),dtype=float)
def add(track,start,x,gain,pan=0):
    a=round(start*rate)
    b=min(n,a+len(x))
    if a>=b:return
    if x.ndim==1:x=x[:,None]
    track[a:b]+=gain*x[:b-a]*np.sqrt([1-pan,1+pan])
def room(track,decay=.53,wet=.19):
    t=time(decay)
    for c in range(2):
        ir=filt(rng.normal(size=len(t)),[360,4900],'bandpass')*np.exp(-6*t/decay)*(t>.018)
        ir/=np.linalg.norm(ir)
        track[:,c]+=signal.fftconvolve(track[:,c],ir)[:n]*wet
def echo(track,delay,gain):
    k=round(rate*delay)
    track[k:]+=track[:-k,::-1]*gain
def master(x,name):
    # Keep some headroom for the player's guitar.
    x=filt(x,29,'highpass')
    x=.91*np.tanh(.224*rms(x))
    x*=.174/np.std(x)
    x=np.clip(x,-.93,.93)
    x[-1200:]*=np.linspace(1,0,1200)[:,None]
    print(name,np.round(np.std(x.reshape(6,-1),axis=1),3),flush=True)
    wav=work/(name+'.wav')
    wavfile.write(wav,rate,(x*32767).astype('<i2'))
    run('-i',wav,'-ar','44100','-c:a','aac','-b:a','192k','-movflags','+faststart',name+'.m4a')

# Chords, picked hook and the order of the sixteenths in the original melody.
ch=[[53,56,60],[49,53,56],[48,51,55],[48,51,55],[53,56,60],[49,53,56],[43,50,59],[43,50,59],
    [53,56,60],[49,53,56],[48,51,55],[46,53,61],[44,51,60],[49,53,56],[43,50,59],[43,50,59]]
melody=np.array(list(map(int,re.findall(r'\b\d+\b',Path('game.js').read_text().split('const melodyPart=[')[1].split('].flat()')[0]))))
assert len(melody)==128
hooks=[[0,2,3,4,6,8,11,12,14],[0,6,7,8,14],[0,2,3,4,8,10,12,14],[0,6,7,8,12],
       [0,2,3,4,6,8,10,12],[0,2,3,4,8,10,11,12],[0,2,3,4,6,8,10,11,12,14],[0,2,3,4,6,8]]
strings=json.loads(Path('assets/guitar.js').read_text().split('guitarSamples=')[1].strip().strip(';'))
samples={note:np.frombuffer(base64.b64decode(data),'<i2')/32768. for note,data in zip([59,48,72,52,64,41,55,67],map(strings.get,['B3','C3','C5','E3','E4','F2','G3','G4']))}
def tele(m,d,bend=0):
    t=time(d)
    key=min(samples,key=lambda k:abs(k-m))
    x=samples[key]
    speed=2**((m-key+bend*np.maximum(1-t/.085,0)**2+.095*np.sin(tau*5.8*t)*np.minimum(1,2*t))/12)
    return np.interp(np.cumsum(speed),np.arange(len(x)),x,right=0)*fade(t,.002,min(.095,d*.37))

def kit(dub):
    t=time(.46)
    kick=np.sin(tau*((49 if dub else 64)*t+3.7*(1-np.exp(-t*59))+.35*(1-np.exp(-t*460))))
    kick*=np.exp(-t*(10 if dub else 14))
    kick+=.22*noise(.46,[1350,6700])*np.exp(-t*174)
    kick=np.tanh(kick*1.54)*fade(t,.00021)
    t=time(.39)
    snare=(.84*osc(t,181+41*np.exp(-t*62))+.39*osc(t,331))*np.exp(-t*22)
    snare+=.48*noise(.39,[950,9200])*np.exp(-t*14)
    if dub:
        snare+=.46*noise(.39,[650,3600])*sum(np.exp(-np.abs(t-a)*160) for a in [.009,.019,.034])
    snare=np.tanh(snare*1.64)*fade(t,.00025)
    t=time(.19)
    rim=(osc(t,433)+.55*osc(t,1434)+.85*noise(.19,[790,3900]))*np.exp(-t*52)
    return kick,snare,peak(rim)
def hat(d=.11):
    t=time(d)
    return noise(d,[6400,14500])*np.exp(-t*5.6/d)*fade(t,.0006,.01)
def crash():
    t=time(1.63)
    return noise(1.63,[4700,14900])*np.exp(-t*3.5)*fade(t)
def sweep(d):
    t=time(d)
    return noise(d,[1200,11700])*(t/d)**2*fade(t,.01,.034)
def pump(track,onsets,strength):
    e=np.ones(n)
    t=time(.243)
    for a in onsets:
        k=round(rate*a)
        z=e[k:k+len(t)]
        z*=1-strength*np.exp(-t[:len(z)]*14)
    return e[:,None]*track

# Frequency-modulated bass plus a moving formant, under a clean sub.
def growl(m,d,kind):
    t=time(d)
    f=hz(m)
    u=t/d
    rate1=min([1,2,1,3,4,1][kind],max(1,round(d*8)))
    wob=.5-.5*np.cos(tau*(u*rate1+.15))
    if kind==2:wob=(1-u)**2
    if kind==5:wob=u**1.5
    phase=tau*np.cumsum(f*2**(((kind==5)*u**2*7+1.4*np.exp(-t*86))/12))/rate
    mod=np.sin([2,3,1.5,4,2,2][kind]*phase+.56*np.sin(phase*2.016))
    x=np.tanh(2*np.sin(phase*2+(.7+wob*6)*mod)+.78*np.sin(phase*3.02))
    x+=.28*signal.sawtooth(phase*2.016)
    dark=filt(x,[108,362],'bandpass')
    mid=filt(x,[490,1200],'bandpass')
    grit=filt(x,[1600,3610],'bandpass')
    y=np.tanh(1.9*(dark+mid*(.24+1.3*wob)+grit*1.43*wob**2))
    return (.86*np.sin(phase)+.56*y*(.41+.71*wob))*fade(t,.004,.034)
def saw(m,d,spread):
    t=time(d)
    x=sum(signal.sawtooth(tau*t*hz(m+v)+rand(0,6)) for v in [0,spread,-.07,spread*1.8])
    return filt(x,3300)*fade(t,.008,.062)
# Each tuple marks syncopated slots in a 16-step bar.
drops=[[0,3,6,8,10,12,14],[0,2,5,7,8,11,14],[0,3,4,6,8,10,13,15],[0,2,4,7,8,12,13,14],
       [0,2,3,4,6,8,10,12,14],[0,3,5,6,8,11,12,14],[0,3,6,7,8,10,12,15],[0,2,4,6,8,12,14,15]]
def dubstep():
    cut=backing('fast','rubberband=tempo=1.5:transients=crisp')
    hook=filt(cut,[330,11500],'bandpass')
    wash=filt(cut,[170,1650],'bandpass')
    kick,snare,rim=kit(True)
    drums,sub,chops,air,synth=bus(),bus(),bus(),bus(),bus()
    pumps=[]
    for b in range(36):
        at=.035+1.6*b
        k=b%8
        drop=4<=b<12 or 24<=b<32
        build=b in [2,3,20,21,22,23]
        pause=b in [3,23,35]
        source=k+(16 if drop else 8 if 12<=b<20 else 0)
        a=round((.021+source*1.6)*rate)
        clip=hook if drop or build else wash
        length=1.21 if pause else 1.6
        section=clip[a:a+round(rate*length)]
        add(chops,at,section*fade(time(len(section)/rate),.004,.034)[:,None],.48 if drop else .88)
        if b in [4,12,16,24,32]:
            add(air,at,crash(),.082)
        if b in [3,11,23,31]:
            add(air,at-1.60,sweep(2.85 if pause else 3.2),.132)
        if drop:
            seq=drops[k]
            for j,tick in enumerate(seq):
                start=at+tick*.10
                root=ch[2*k+tick//8][0]
                if tick==8:
                    for m in ch[2*k+1]:
                        add(synth,start,saw(m+12,.193,.073),.035,rand(-.7,.7))
                    continue
                d=((seq+[16])[j+1]-tick)*.1-.004
                kind=(b+tick+j*2+(2 if b>=24 else 0))%6
                if d<.18:kind=2
                add(sub,start,growl(root-(12 if root>=46 else 0),d,kind),.37)
                if (j%3==0 or d>=.37) and tick!=0:
                    sl=hook[a+tick*3200:a+tick*3200+2680]
                    add(air,start,sl*fade(time(len(sl)/rate))[:,None],.60,(-1)**j*.53)
            kicks=[0,seq[2],seq[-2]] if b%2==0 else [0,seq[1],seq[-2]]
        else:
            kicks=[0,6,12] if build else [0,10] if b<12 or b>=16 else [0]
            for beat in [0,1]:
                chord=ch[k*2+beat]
                t0=at+beat*.8
                d=.38 if pause and beat else .792
                t=time(d)
                bass=hz(chord[0]-12)
                add(sub,t0,(osc(t,bass)+.35*osc(t,2*bass))*fade(t,.014,.068),.232)
                for i,m in enumerate(chord):
                    add(synth,t0,saw(m+12,d,.075),.022 if build else .013,(i-1)*.62)
            if build:
                every=1 if b in [3,23] else 2 if b in [2,22] else 4
                for step in range(0,12 if pause else 16,every):
                    add(drums,at+step*.1,snare[:3100],.106+.011*step)
        for i in kicks:
            if pause and i>=12:continue
            pumps.append(at+.1*i)
            add(drums,pumps[-1],kick,.59)
        if not build:add(drums,at+.8,snare,.435 if drop else .29)
        for i in range(12 if pause else 16):
            if i%2 and not (drop and i>12):continue
            add(drums,at+.10*i,hat(.26 if i%8==6 else .095),.044 if i%4==2 else .024,(-1)**(i//2)*.41)
        if pause:
            # Cut to silence for the last quarter beat before impact.
            add(air,at+1.20,tele(melody[16*k+8]+12,.19),.47)
    room(synth,.76,.21)
    echo(synth,.30,.21)
    room(drums,.29,.095)
    master(drums+air+pump(sub+synth+chops,pumps,.81),'Dubstep')


# A bank of damped string modes. Picking close to the bridge and a shorter
# decay changes an acoustic rhythm string into a bright banjo roll.
def string(m,d,banjo=False):
    t=time(d)
    f=hz(m+rand(-.045,.045))
    x=np.zeros(len(t))
    pick=rand(.11,.18) if banjo else rand(.19,.31)
    for i in range(1,min(23,int(12000/f))):
        amp=np.sin(np.pi*i*pick)/(i**(.64 if banjo else 1.02))
        overtone=f*i*np.sqrt(1+.000034*i*i)
        x+=amp*osc(t,overtone)*np.exp(-t*((6.9 if banjo else 2.55)+.47*i))
    x+=noise(d,[1800,9500])*.115*np.exp(-t*125)
    if banjo:
        x+=.32*np.sin(tau*618*t)*np.exp(-t*64)
    return peak(x*fade(t,.001,min(.065,d*.35)))

voicings=[[41,48,53,56,60,65],[49,53,56,61,65],[48,55,60,63,67],[48,55,60,63,67],
          [41,48,53,56,60,65],[49,53,56,61,65],[43,47,50,55,59,67],[43,47,50,55,59,67],
          [41,48,53,56,60,65],[49,53,56,61,65],[48,55,60,63,67],[46,53,58,61,65],
          [44,51,56,60,63,68],[49,53,56,61,65],[43,47,50,55,59,67],[43,47,50,55,59,67]]
def country():
    original=backing('slow','anull')
    color=filt(original,[680,5200],'bandpass')
    kick,snare,rim=kit(False)
    drums,steel,wood,lead,low,roll=bus(),bus(),bus(),bus(),bus(),bus()
    for b in range(24):
        k=b%8
        at=.035+2.4*b
        quiet=b in [8,9,10,11]
        end=b in [7,15,23]
        if b in [4,12,16,20]:add(drums,at,crash(),.046)
        # Let the recording answer the guitar in the second verse.
        a=round(rate*(b*2.4+.035))
        originalBar=color[a:a+round(rate*2.38)]
        add(lead,at,originalBar*fade(time(len(originalBar)/rate),.011,.055)[:,None],.40 if quiet else .155)
        for beat in range(4):
            half=2*k+beat//2
            frets=voicings[half]
            start=at+beat*.6
            if end and beat==3:
                for j in range(4):
                    add(drums,start+.15*j, snare if j in [0,3] else rim,.19 if j==0 else .145, .2*j-.3)
                continue
            # Upright root and fifth, including the walk up to the next chord.
            m=frets[0]-12
            if m<32:m+=12
            if beat%2:m+=7 if m<=37 else -5
            if beat==3 and b%4==2:m=voicings[(half+1)%16][0]-14
            t=time(.495)
            f=hz(m)
            phase=tau*f*(t+.001*(1-np.exp(-90*t)))
            bass=np.sin(phase)+.36*np.sin(phase*2.004)+.15*np.sin(phase*3)
            add(low,start,bass*fade(t,.004,.11)*np.exp(-t*3.2),.32 if beat%2==0 else .24)
            if beat%2==0:
                add(drums,start,kick,.303 if quiet else .448)
            else:
                add(drums,start+.006,snare,.076 if quiet else .206)
                add(drums,start+.011,rim,.22,.18)
                add(drums,start+.018,hat(.29),.06,-.35)
            for i in [0,1]:
                add(drums,start+i*.3+rand(-.005,.005),hat(.136 if i else .105),.032 if i else .019,.48)
            if b>=4 and not quiet and beat in [0,2]:
                add(drums,start+.454,rim,.079,-.44)
            # Two strummed takes, upstrokes slightly behind the offbeat.
            for side in [-1,1]:
                for back in [False,True]:
                    if quiet and back:continue
                    run=frets if not back else frets[::-1][:3]
                    vel=(.048 if back else .108 if beat%2 else .076)*(.76 if quiet else 1)
                    dur=.24 if back else .44 if beat%2==0 else .27
                    for i,midi in enumerate(run):
                        when=start+(.31 if back else 0)+(.0058*i)+side*.006+rand(-.002,.002)
                        add(wood,when,string(midi,dur),vel*rand(.78,1.12),side*.82)
            if not quiet and b>=2:
                for j in range(4):
                    if j==0 and not beat%2:continue
                    midi=frets[-1-[2,1,0,1,3,0,1,0][(beat%2)*4+j]]
                    add(roll,start+.15*j+rand(-.004,.005),string(midi,.284,True),(.107 if b%4 in [1,3] else .073),.39)
        seq=hooks[k]
        for i,step in enumerate(seq):
            midi=int(melody[16*k+step])
            gap=(seq+[16])[i+1]-step
            length=min(1.05,.15*gap+.059)
            slur=-1.7 if gap>1 and (i==0 or step in [4,8,12]) else 0
            add(lead,at+.15*step,tele(midi+(12 if b>=16 or quiet else 0),length,slur),.68 if quiet else .632,-.07)
            if b>=16 and gap>1:
                add(lead,at+.15*step+.009,tele(midi,length),.278,.24)
        # Bent double stops sit behind the picked line.
        for h in [0,1]:
            harmony=voicings[2*k+h]
            if b%4==0 and not quiet:continue
            start=at+1.2*h+.15
            for i,m in enumerate(harmony[-2:]):
                add(steel,start+.016*i,tele(m,1.02,-2 if i==0 else 0),.261 if quiet else .188,-.46)
        if end:
            for i,m in enumerate([55,59,62,65]):
                add(lead,at+1.8+i*.15,tele(m,.21,-.45),.42,.28)
    wood=filt(wood,120,'highpass')
    room(wood,.53,.235)
    echo(steel,.3,.26)
    room(steel,.96,.37)
    echo(lead,.136,.139)
    room(lead,.67,.218)
    room(roll,.48,.19)
    room(drums,.408,.148)
    master(drums+low+1.48*wood+1.16*steel+1.83*roll+.92*lead,'Country')

if __name__=='__main__':
    dubstep()
    country()
    enc=lambda name:base64.b64encode(Path(name+'.m4a').read_bytes()).decode()
    patterns='const remixPatterns='+json.dumps([drops,hooks])+';\n'
    Path('assets/remixes.js').write_text(patterns+'const remixes='+json.dumps([enc('Dubstep'),enc('Country')])+';\n')

