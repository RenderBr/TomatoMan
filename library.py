"""Render additional selectable arrangements and their note charts after remix.py."""
import sys
from functools import lru_cache
from remix import *
from scipy.ndimage import maximum_filter1d,uniform_filter1d

out=Path('.work/tracks')
out.mkdir(exist_ok=True)
def vocals():
    dry,back=bus(),bus()
    for i in range(48):
        sr,x=wavfile.read('.work/vocals/%d.wav'%i)
        x=x.astype(float)/32768
        # Shorten punctuation gaps and land stressed phrases on alternating beats.
        x=x[maximum_filter1d(abs(x),int(sr*.094))>.008]
        speed=max(len(x)/(sr*1.13),1.15+(.078 if i%2 else 0)+.055*np.sin(i))
        length=round(rate*len(x)/sr/speed)
        t=np.arange(length)/rate
        speedCurve=1+.084*np.sin(t*tau/0.3+.3)+.13*(.5-t/t[-1])
        if i in (1,8,9,33,40,41):
            speedCurve+=np.interp(t/t[-1],[0,.35,.48,.67,1],[.08,.08,.19,-.11,-.16])
        x=np.interp(np.cumsum(speedCurve)*len(x)/sum(speedCurve),np.arange(len(x)),x)
        x=filt(x,[118,8300],'bandpass')
        x=np.tanh(.41*rms(x))*fade(t,.008,.021)
        pickup=[0,.147,0,-.072,0,.071,0,-.11][i%8]
        pos=.043+i*1.2+min(1.12-t[-1],pickup)
        # Double the hook with a second lower voice and short, wide replies.
        add(dry,pos,x,.62)
        if i<16 or i>=32 or i in (21,31):
            add(back,pos+.021,signal.resample(x,round(length*1.065)),.194,-.60)
            add(back,pos+.036,signal.resample(x,round(length*.94)),.138,.57)
        if i%2 and t[-1]<.79:add(back,pos+.451,x,.078,.45)
    env=uniform_filter1d(abs(dry[:,0]),int(rate*.044))
    lips=np.clip(env[::800]*6.2,0,1)
    echo(back,.30,.15)
    room(dry,.31,.108)
    return dry+back,np.round(lips*255).astype(int).tolist()

def output(name,a,chart,tempo=100,lips=None):
    x=.92*np.tanh(.227*rms(filt(a,30,'highpass')))
    x=np.clip(x*(.173/np.std(x)),-.94,.94)
    x[-1300:]*=np.linspace(1,0,1300)[:,None]
    wav=out/(name+'.wav')
    wavfile.write(wav,rate,(x*32767).astype('<i2'))
    file=out/(name+'.m4a')
    run('-i',wav,'-ar','44100','-c:a','aac','-b:a','132k','-movflags','+faststart',file)
    (out/(name+'.json')).write_text(json.dumps(dict(name=name,chart=chart,bpm=tempo,highlight=38.4,lips=lips)))
    print(name,len(chart),flush=True)

def rap():
    drums,low,keys=bus(),bus(),bus()
    voice,lips=vocals()
    kick,snare,rim=kit(True)
    clip=filt(backing('rap','anull'),[470,4400],'bandpass')
    chart=[]
    for b in range(24):
        verse=8<=b<16
        at=b*2.4+.035
        kicks=[[0,3,6,10,14],[0,2,7,10,11],[0,3,6,9,14],[0,6,10,13]][b%4]
        for s in range(16):
            pos=at+s*.15
            grade=0 if s in (0,4,8,12) else 1 if s in kicks or s in [2,10] else 2 if s%2==0 or s in [7,15] else -1
            chart.append(grade)
            if s in kicks:add(drums,pos,kick,.57)
            if s in (4,12):
                add(drums,pos,snare,.264)
                add(drums,pos+.012,rim,.198,-.45)
            if s%2==0 or (s==15 and b%2):
                add(drums,pos,hat(.23 if s==6 else .096),.041 if s%4 else .024,.3)
                if s==15:add(drums,pos+.075,hat(.079),.027,-.32)
            if s in [0,6,8,14]:
                root=ch[2*(b%8)+s//8][0]
                t=time(.88 if s%8==0 else .287)
                f=hz(root-12)
                sub=np.sin(tau*f*(t+.003*(1-np.exp(-105*t))))
                add(low,pos,np.tanh(sub*1.4)*np.exp(-t*1.92)*fade(t,.013,.065),.373)
            if s%8==0:
                a=round(rate*pos)
                chop=clip[a:a+int(rate*(.43 if verse else 1.17))]
                add(keys,pos,chop*fade(time(len(chop)/rate))[:,None],.52 if verse else .76)
            if s in [0,3,6,8,11,14]:
                add(keys,pos,tele(melody[16*(b%8)+s],.31),.18 if verse else .285,-.28)
        if b in [7,15,23]:
            add(keys,at+1.88,sweep(.47),.086)
    echo(keys,.45,.22)
    room(keys,.4,.23)
    output('Rap',drums+low+keys+voice,chart,lips=lips)

if __name__=='__main__' and 'rap' in sys.argv:rap()

# name, bpm, lead, harmony, bass, kick, backbeat, subdivision, chord rhythm,
# and note positions for the second part of a measure. Hex digits are sixteenths.
styles=[
 ('Rock',100,'guitar','drive','pick','068a','4c','02468ace','068b','26ae'),
 ('Pop',100,'bell','pad','pulse','048c','4c','0268ae','038b','26ab'),
 ('Funk',100,'clav','wah','slap','036ad','4c','0135679bdef','1369be','36bd'),
 ('Reggae',100,'organ','chop','round','48c','4c','246ace','26ae','37ab'),
 ('Jazz',100,'reed','rhodes','walk','08','4c','03478bcf','03b','37bf'),
 ('Reggaeton',100,'flute','marimba','round','048c','36be','0268ae','036be','36be'),
 ('Metal',150,'shred','chug','pick','02346789acef','4c','02468ace','02368ace','36ad'),
 ('Disco',100,'strings','wah','slap','048c','4c','0123456789abcdef','26abe','269e'),
 ('Synthwave',100,'saw','pad','pulse','048c','4c','02468ace','08','26ae'),
 ('House',150,'pluck','piano','pulse','048c','4c','26ae','0368be','36ae'),
 ('Techno',150,'acid','rave','saw','048c','4c','1235679abdef','1369be','36be'),
 ('Trap',150,'bell','rhodes','sub','036ad','8','024678acef','08','67ae'),
 ('Lo-fi',100,'vibes','rhodes','round','06a','4c','0268ae','06b','36ab'),
 ('Blues',100,'slide','organ','walk','048b','4c','03478bcf','47cf','37bf'),
 ('Classical',100,'strings','strings','bow','08','c','048c','08','26ae'),
 ('Drum & Bass',150,'pluck','rave','reese','0a','4c','02346789abcef','06a','36ab'),
 ('8-Bit',150,'chip','square','triangle','068a','4c','02468ace','0123456789abcdef','369d'),
 ('R&B',100,'slide','rhodes','sub','037a','4c','0267ace','03a','37ae'),
 ('Piano',100,'piano','piano','piano','08','4c','48','0268ae','26ae'),
 ('Ambient',100,'vibes','pad','bow','08','c','48','08','6ae')
]
def sequence(string):
    return [int(i,16) for i in string]
@lru_cache(None)
def instrument(kind,m):
    t=time(1.3)
    freq=hz(m)
    phase=tau*t*freq
    def shape(x,attack=.01,decay=.8):
        return peak(x*fade(t,attack)*np.exp(-t*decay))
    if kind in ['guitar','slide','shred','drive','chug','wah','chop','pick']:
        x=tele(m,1.3,-1.65 if kind=='slide' else -.27 if kind=='guitar' else 0)
        if kind in ['shred','chug','drive']:
            x=filt(np.tanh(11*x+1.8*np.sin(phase)*np.exp(-3*t)),[96,4800],'bandpass')
        if kind in ['wah','chop']:x=filt(x,490,'highpass')
        return shape(x,.002,2 if kind in ['wah','chop','chug'] else .48)
    if kind in ['rhodes','bell','vibes','clav','marimba','piano']:
        ratio={'rhodes':2,'bell':3.51,'vibes':4.02,'clav':1,'marimba':3.98,'piano':2}[kind]
        amp={'rhodes':.82,'bell':1.45,'vibes':.42,'clav':3.4,'marimba':1.17,'piano':.38}[kind]
        x=np.sin(phase+amp*np.sin(phase*ratio)*np.exp(-t*(16 if kind in ['clav','marimba'] else 5)))
        x+=.15*np.sin(phase*2.003)*np.exp(-t*6)
        if kind=='piano':
            for h in [1,2,3,4,5,6,7,9]:
                x+=(.8*np.sin(h*phase*(1+h*.00053))+.49*np.sin(h*phase*.9983))/h*np.exp(-t*h*1.47)
            x+=.12*noise(1.3,[530,5200])*np.exp(-130*t)
        return shape(x,.0026,6.7 if kind in ['marimba','clav'] else 1.87)
    if kind in ['pad','strings','bow','saw','rave','pluck','reed','flute','reese']:
        a=phase+.17*np.sin(33*t)*np.minimum(1,t*6)
        tone=signal.sawtooth(a)
        if kind in ['strings','pad','bow','saw','rave','reese']:
            for delta in [-.007,.003,.009,-.002]:
                tone+=signal.sawtooth(phase*(1+delta)+.11*np.sin(33*t)+rand(0,4))
        if kind=='reed':
            tone+=np.sin(a)*1.15
        if kind=='flute':tone=np.sin(a)+.24*np.sin(2*a)+.049*noise(1.3,[700,5100])
        if kind=='pluck':
            tone+=.43*np.sin(a)
            return shape(filt(tone,3600),.002,8)
        if kind=='rave':tone+=signal.sawtooth(1.5*phase)*2
        slow=kind in ['strings','pad','bow']
        return shape(filt(tone,1560 if slow else 3200), .115 if slow else .015,.27)
    if kind in ['square','chip','triangle','pulse','acid']:
        x=signal.square(phase,.25 if kind=='chip' else .5)
        if kind=='triangle':x=signal.sawtooth(phase,.5)
        if kind=='acid':x=np.sin(phase*2+6*np.sin(phase)*np.exp(-t*9))+signal.sawtooth(phase)
        return shape(filt(x,410 if kind=='pulse' else 6500),.002,4 if kind=='acid' else .77)
    if kind=='organ':
        return shape(sum(np.sin(phase*i)/i**.74 for i in [1,2,3,4,6,8])*(.92+.08*osc(t,6)),.006,.23)
    if kind=='slap':
        return shape(np.sin(phase+np.sin(phase*2)*2*np.exp(-16*t))+.34*noise(1.3,[1700,6600])*np.exp(-141*t),.002,4)
    if kind=='sub':return shape(np.tanh(1.9*np.sin(phase+.9*(1-np.exp(-t*78)))),.004,1.3)
    return shape(np.sin(phase)+.36*np.sin(phase*2)+.19*np.sin(phase*3),.007,2.7 if kind=='walk' else 1.75)

def note(track,pos,kind,m,length,amp,pan=0):
    x=instrument(kind,int(m))[:round(length*rate)].copy()
    tail=min(round(rate*.091),len(x)//3)
    x[-tail:]*=np.linspace(1,0,tail)
    add(track,pos,x,amp,pan)

def render(style):
    name,bpm,mel,pad,bass,*patterns=style
    beat=60/bpm
    step=beat/4
    kicks,snares,ticks,stabs,fills=map(sequence,patterns)
    quiet=name in ['Ambient','Classical','Piano']
    jazzy=name in ['Jazz','Blues','Lo-fi','R&B']
    dance=name in ['Techno','Drum & Bass','House','Disco','Synthwave','Trap','Pop']
    rock=name in ['Metal','Rock']
    kick,snare,rim=kit(dance)
    rhythm,low,bed,lead=bus(),bus(),bus(),bus()
    pumps=[];chart=[]
    bars=36 if bpm==150 else 24
    for b in range(bars):
        k=b%8
        t0=b*beat*4+.035
        middle=bars//3<=b<bars//3+4
        last=b>=2*bars//3
        line=hooks[k]
        if name in ['Techno','8-Bit','Funk','House','Drum & Bass','Reggae'] and b%2:
            line=sorted(set([0,8]+fills))
        for s in range(16):
            pos=t0+step*s
            c=ch[2*k+s//8]
            down=s%4==0
            if down and not(middle and s%8):grade=0
            elif s in line or (not middle and (s in fills or s in snares)):grade=1
            elif s%2==0 or s in kicks+ticks+stabs or (last and s in [3,11]):grade=2
            else:grade=-1
            chart.append(grade)
            if not quiet:
                if s in kicks and (not middle or down):
                    pumps.append(pos)
                    add(rhythm,pos,kick,.328 if jazzy else .53)
                if s in snares:
                    add(rhythm,pos,rim if name in ['Reggae','Jazz'] else snare,.174 if jazzy else .332)
                    if rock or name in ['House','Disco','Reggaeton']:
                        add(rhythm,pos+.016,snare,.157,-.51)
                if s in ticks:
                    add(rhythm,pos,hat(.27 if s%4==2 and dance else .108),.033 if jazzy else .056,.47)
                if b%4==3 and s==15:add(rhythm,pos,rim,.148)
                if b%4==0 and s==0:add(rhythm,pos,crash(),.042)
            # Bass parts move differently under the same chord progression.
            root=c[0]-12
            if root<31:root+=12
            if bass=='walk' and down:
                offset=[0,7,0,3][s//4]
                if s==12:offset=ch[(k*2+2)%16][0]-12-root-1
                note(low,pos,bass,root+offset,4*step,.39)
            elif bass in ['pulse','slap','triangle','saw','pick'] and (s in kicks or s%4==2):
                note(low,pos,bass,root+(12 if s%4==2 and bass=='slap' else 0),1.85*step,.256)
            elif bass not in ['walk','pulse','slap','triangle','saw','pick'] and s%8==0:
                note(low,pos,bass,root,7.86*step,.267 if not quiet else .348)
            if s in stabs:
                chord=c.copy()
                if jazzy:chord.append(c[0]+10)
                if rock:chord=[c[0]-12,c[0]-5,c[0]]
                if name in ['8-Bit','Piano']:chord=[c[s%3]+12*(s%2)]
                for i,midi in enumerate(chord):
                    d=7.91 if pad in ['strings','pad'] else 4.7 if pad in ['rhodes','piano'] else 1.42 if pad in ['chop','wah','chug'] else 2.15
                    note(bed,pos+i*.006,pad,midi,d*step,.143 if not rock else .142,(-1)**i*.56)
            if s in line:
                idx=line.index(s)
                dur=(line+[16])[idx+1]-s
                high=12 if middle or last or mel in ['flute','strings','piano','vibes','reed','chip'] else 0
                midi=melody[16*k+s]+high
                d=dur*step+.04
                if quiet:d+=.39
                note(lead,pos,mel,midi,d,.278 if mel not in ['strings','guitar','shred','slide'] else .385,-.072)
                if last and dur>1:note(lead,pos+.017,mel,midi-12,d,.156,.39)
    if name=='Lo-fi':
        bed+=.009*rng.normal(size=bed.shape)
        rhythm=filt(rhythm,5300)
    if name!='8-Bit':
        room(bed,.51 if not quiet else 1.27,.34)
        room(lead,.7 if not quiet else 1.69,.28 if not quiet else .54)
        if not quiet:room(rhythm,.26,.09)
        echo(lead,3*step if not jazzy else .123,.16 if not quiet else .31)
    x=bed+lead+low
    if dance:x=pump(x,pumps,.73)
    output(name,rhythm+x,chart,bpm)

def pack():
    entries=[];audio=[]
    for name in ['Rap']+[s[0] for s in styles]:
        entries.append(json.loads((out/(name+'.json')).read_text()))
        audio.append(base64.b64encode((out/(name+'.m4a')).read_bytes()).decode())
    Path('assets/library.js').write_text('const genres='+json.dumps(entries)+';\nconst libraryAudio='+json.dumps(audio)+';\n')

if __name__=='__main__':
    for style in styles:
        if 'all' in sys.argv or style[0] in sys.argv:render(style)
    if 'pack' in sys.argv:pack()

