"""Six alternate scores. Render with GeneralUser GS from the upstream main branch."""
from library import *
import struct
folder=Path('.work/sessions')
folder.mkdir(exist_ok=True)
sf=Path('.work/GeneralUser-GS.sf2').read_bytes()
hdr=sf.rindex(b'shdr')
samples=list(struct.iter_unpack('<20sIIIIIBbHH',sf[hdr+8:hdr+8+int.from_bytes(sf[hdr+4:hdr+8],'little')]))
wave=np.frombuffer(sf,'<i2',offset=sf.index(b'smpl')+8)
names=['Rock','Metal','Reggae','Trap','Rap','Dubstep']
@lru_cache(None)
def sample(i):
    _,a,b,_,_,sr,*_=samples[i]
    y=wave[a:b].astype(float)
    return peak(np.interp(np.arange(0,len(y)-1,sr/rate),np.arange(len(y)),y))
groups={'lead':range(450,471),'heavy':range(188,198),'bright':range(143,152),'horn':[67,68,71,72,73],'sax':range(18,31),'harp':[428,429,430,427],'pluck':range(489,493)}
def play(track,pos,kind,m,d,amp,pan=0,bend=0,mute=False):
    idx=min(groups[kind],key=lambda i:abs(samples[i][6]-m))
    x=sample(idx)
    t=time(d)
    pitch=m-samples[idx][6]+samples[idx][7]/100
    if bend:pitch=pitch+bend*np.maximum(0,1-t/.103)**2+.115*np.sin(33*t)
    u=t*rate*2**(pitch/12) if not bend else np.cumsum(2**(pitch/12))
    y=np.interp(u,np.arange(len(x)),x,right=0)*fade(t,.0015,min(.059,d*.27))
    if mute:y=filt(y,1350)*np.exp(-11*t)
    add(track,pos,y,amp,pan)
def drum(pos,i,level,pan=0,d=None,speed=1):
    x=sample(i)
    if speed!=1:x=np.interp(np.arange(0,len(x),speed),np.arange(len(x)),x)
    if d:x=x[:int(d*rate)]*fade(time(min(d,len(x)/rate)),.00015,.019)
    add(kitbus,pos,x,level,pan)
def mark(s,diff,m=None):
    i=b*16+s
    chart[i]=min(chart[i],diff)
    if m!=None:notes[i]=int(m)
def root(s):
    return [41,37,36,36,41,37,43,43,41,37,36,34,32,37,43,43][2*k+s//8]
def boom(pos,m,d,gain,glide=0):
    t=time(d)
    f=hz(m)*2**(glide/12*np.clip(1-t/.103,0,1))
    ph=tau*(np.cumsum(f)/rate+.54*(1-np.exp(-125*t)))
    y=np.tanh(1.44*np.sin(ph)+.38*np.sin(ph*2)+.19*np.sin(ph*3))
    add(bass,pos,y*fade(t,.003,min(.062,d*.31))*np.exp(-1.33*t),gain)
def lick(kind,octave,amp,pan,pattern=None):
    seq=hooks[k] if pattern is None else pattern
    for j,s in enumerate(seq):
        m=int(melody[k*16+s])
        d=step*((seq+[16])[j+1]-s)
        play(lead,at+s*step,kind,m+octave,min(.8,d+.016),amp,pan,-1.4 if d>.27 else 0)
        mark(s,1,m)
def band(metal):
    breakdown=metal and 12<=b<20
    chorus=(metal and 24<=b<32) or (not metal and (4<=b<8 or b>=16))
    intro=not metal and b in (0,1,12,13)
    if b%4==0:drum(at,170,.245,.32)
    if metal:
        riff=([0,3,6,10,11,14] if b%2==0 else [0,2,5,8,11,13]) if breakdown else (
          [0,2,3,4,6,8,10,11,12,14] if b%2==0 else [0,1,2,4,5,6,8,10,12,13,14,15])
        if chorus:riff=[0,4,6,8,12,14]
        sn=[8] if breakdown else [4,12]
        kicks=riff if not chorus else [0,2,3,6,8,9,10,14]
    else:
        riff=[0,6,8,14] if chorus else [0,3,6,8,11,14]
        kicks=[0,6,8,10] if b%2==0 else [0,3,8,11,14]
        sn=[4,12]
    for s in range(16):
        pos=at+s*step
        r=root(s)
        if s in kicks:
            drum(pos,493 if metal else 538,.702 if metal else .736)
            drum(pos,608,.29)
            mark(s,0 if s%4==0 else 2)
        if s in sn:
            drum(pos+.006,494 if metal else 539,.605)
            drum(pos+.008,616,.293 if not intro else .15)
            mark(s,0)
        if s%2==0:
            drum(pos,536 if chorus else 339 if intro else 341 if s%4==0 else 338,.139 if s%4==0 else .089,-.36,.41 if chorus else .17)
            mark(s,2)
        if b%4==3 and s>=12:
            drum(pos,[619,620,621,622][s-12],.43,(s-13.5)*.42,.29)
            mark(s,1 if s%2==0 else 2)
        if s not in riff:continue
        d=((riff+[16])[riff.index(s)+1]-s)*step
        hit=s%8==0 or chorus or breakdown and s==6
        if metal and not hit and not breakdown and s%4==2:r+=([0,3,5,7][(s//2+b)%4])
        mark(s,0 if s%8==0 else 1 if hit or s%2==0 else 2,r+12)
        boom(pos,r-12 if r>=40 else r,d,.34)
        if metal:
            # Bridge the staccato picks with a low, saturated fifth.
            t=time(d+.022)
            for a in [-1,1]:
                w=tau*t*hz(r+.075*a)
                raw=signal.sawtooth(w)+.75*signal.sawtooth(1.5*w)+.45*np.sin(2*w)
                distortion=filt(np.tanh(raw*3.9),[80,2600],'bandpass')
                add(bed,pos,distortion*fade(t,.003,.025)*np.exp(-t*(1 if hit else 5)),.245,.74*a)
        for side in [-1,1]:
            start=pos+.007+side*.005
            if intro:
                chord=ch[2*k+s//8]
                play(bed,start,'bright',chord[(s//3)%3]+12,.42,.44,side*.66)
                continue
            v='heavy' if metal else 'lead'
            length=min(.79,d*(.82 if breakdown else .97 if hit else .91))
            for j,off in enumerate([0,7,12]):
                play(bed,start+j*.003,v,r+off+side*.056,length,[.34,.23,.172][j],side*.87,mute=metal and not hit)
    if chorus or intro or (not metal and b%4==3):
        lick('lead' if not intro else 'bright',12 if chorus else 0,.49,.04)
    elif metal and b%2 and not breakdown:
        lick('heavy',12,.42,.16,[8,10,11,12,14])
    elif not metal:
        play(lead,at+1.2,'lead',melody[k*16+8]+12,.87,.41,.11,-2)
def island():
    dub=8<=b<12
    # One-drop kick and side stick land together on beat three.
    drum(at+1.2,607,.61)
    drum(at+1.211,537,.44,.13)
    if b%4==3:
        for j in range(3):drum(at+1.95+j*.15,720,.31,.27,speed=1.25-.15*j)
    for s in range(0,16,2):
        pos=at+s*step
        drum(pos,342 if s%4==0 else 339,.137 if s%4 else .078,-.3)
        if s%4==2:
            mark(s,0 if s in [2,10] else 1)
            if dub and s==14:continue
            for j,m in enumerate(ch[2*k+s//8]):
                play(bed,pos+.004*j+.014,'bright',m+12,.103,.305,-.46)
                note(bed,pos+.009*j,'organ',m,.12,.112,.47)
                if not dub:note(bed,pos+.174,'organ',m,.074,.054,.62)
            drum(pos,294,.156,-.4)
        else:mark(s,0 if s==8 else 2)
    for s in [0,3,6,8,11,14]:
        r=root(s)+({3:7,6:12,11:7,14:3}.get(s,0))
        if r>45:r-=12
        note(bass,at+.15*s,'round',r,.47 if s%8==0 else .275,.585)
        mark(s,0 if s==0 else 1 if s%2==0 else 2,r+12)
    for s in [5,7,13,15]:
        drum(at+s*.15+.023,168 if s%8==7 else 167,.176,.45)
        mark(s,2)
    if not dub:
        if b%2==0 or b>=16:lick('sax',12,.30,.04)
        else:lick('horn',12,.265,.12,[0,3,6,8,11,14])
    if b%2 or dub:
        for s in [6,14]:
            for m in ch[k*2+s//8][1:]:play(lead,at+s*.15,'horn',m+12,.186,.21,-.17)

def street(trap):
    verse=8<=b<16 if not trap else 12<=b<24
    if trap:
        kicks=[[0,6,11,14],[0,3,10,13],[0,7,10,15],[0,5,11,12]][b%4]
        sn=[8]
    else:
        kicks=[[0,3,6,10],[0,6,9,11,14],[0,3,8,10],[0,7,10,14]][b%4]
        sn=[4,12]
    if b%8==0:drum(at,699 if trap else 170,.18)
    for s in range(16):
        pos=at+s*step+(.024 if not trap and s%2 else 0)
        if s in kicks:
            drum(pos,217 if trap else 608,.56)
            drum(pos,700 if trap else 538,.32,speed=.86)
            mark(s,0 if s==0 or s==kicks[-2] else 1)
            if trap:
                gap=(kicks+[16])[kicks.index(s)+1]-s
                r=root(s)
                m=r-12 if r>=42 else r
                gliss=-12 if s in (13,14,15) else 12 if s in [3,7] else 0
                boom(pos,m+12 if gliss<0 else m,gap*.1,.514,gliss)
                mark(s,1,r+12)
        if s in sn:
            drum(pos+.003,693 if trap else 610,.47)
            drum(pos+.012,701 if trap else 317,.289,.24)
            mark(s,0)
        if s%2==0:
            drum(pos,697 if trap else 339,.121 if s%4 else .08,-.19)
            mark(s,2)
        if trap and s in ([6,14] if b%2 else [12]):
            for j in range(1,6):
                drum(pos+j*step/3,698,.079+j*.011,j*.18-.45,speed=1.41-j*.139)
            mark(s+1,2)
        if not trap and s in [0,6,8,11,14]:
            boom(pos,root(s),.74 if s%8==0 else .272,.257)
            if s==11:drum(pos,362,.174)
            mark(s,1)
    if trap:
        # Submerged reverse harp swells, gaps for the 808 glides.
        seq=[0,6,10,14] if verse else [0,3,6,8,11,14] if b%2 else [0,4,7,10,12]
        for s in seq:
            m=int(melody[16*k+s])
            play(lead,at+step*s,'harp',m+(12 if b>=24 else 0),.54,.296,.37)
            note(lead,at+step*s,'bell',m+12,.42,.093,-.35)
            mark(s,0 if s in [0,6] else 1,m)
        for s in [0,8]:
            for m in ch[2*k+s//8]:
                note(bed,at+s*.1,'pad',m,.78,.069)
            add(bed,at+s*.1,instrument('vibes',root(s)+24)[:23000][::-1],.103,-.33)
    else:
        for s in ([0,7,10] if verse else [0,3,8,14]):
            m=int(melody[k*16+s])
            if verse:note(bed,at+step*s,'rhodes',m,.49,.194,-.33)
            else:play(bed,at+step*s,'horn',m+12,.144,.227,-.19)
            mark(s,1,m)
        for s in [2,10]:
            j=round((k*2.4+s*.15+.035)*rate)
            add(lead,at+step*s,clip[j:j+8200]*fade(time(8200/rate))[:,None],.36)
        if b%4==3:
            t=time(.318)
            u=(.163+.105*np.sin(tau*4.6*t))*rate
            add(lead,at+2.05,np.interp(u,np.arange(10000),clip[:10000,0])*fade(t),.74,.36)
def bassmusic():
    drop=4<=b<12 or 24<=b<32
    rise=b in [2,3,20,21,22,23]
    cut=b in [3,23,35]
    if b in [4,12,24,32]:drum(at,170,.32)
    if b in [2,21,31]:add(lead,at,sweep(2.79 if b==2 else 4.39 if b==21 else 1.54),.105)
    seq=[[0,3,6,10,12],[0,2,5,7,11,14],[0,6,9,12,14],[0,3,4,6,10,13,14]][b%4]
    for s in range(16):
        if cut and s>=12:continue
        pos=at+.1*s
        if s in ([0,seq[2],seq[-2]] if drop else [0,6,12]):
            drum(pos,493,.67)
            drum(pos,702,.498)
            pumps.append(pos)
            mark(s,0)
        if s==8 or rise and s%(1 if cut else 2 if b in [2,22] else 4)==0:
            drum(pos,705,.57 if s==8 else .19+.011*s)
            drum(pos+.008,494,.47 if s==8 else .1,.06)
            if s==8:add(kitbus,pos,noise(.28,[1350,10000])*np.exp(-time(.28)*14),.155)
            mark(s,0 if s==8 else 1 if s%2==0 else 2)
        if s%2==0:
            drum(pos,341 if s%4==2 else 338,.129,.3,.16)
            mark(s,2)
        if drop and s in seq:
            d=((seq+[16])[seq.index(s)+1]-s)*.1-.009
            m=root(s)
            mark(s,1,m+12)
            t=time(d)
            f=hz(m-12 if m>=41 else m)
            q=t/d
            # Alternate long vowel sweeps with syncopated metallic responses.
            motion=(b+s+(2 if b>=24 else 0))%4
            a=[q,1-q,np.sin(np.pi*q),.5+.5*np.cos(tau*q*max(1,round(d*5)))][motion]
            phase=tau*np.cumsum(f*2**((1.8*np.exp(-t*70)-4*(s>=13)*q**3)/12))/rate
            carrier=np.sin(phase*2+(2+9*a)*np.sin(phase*(2 if motion<2 else 3)+.3*np.sin(phase*4.02)))
            buzz=signal.sawtooth(phase*2)+.74*signal.sawtooth(phase*2.04)
            x=np.tanh(2.8*carrier+.84*buzz)
            form=filt(x,[270,645],'bandpass')*(1-a)+filt(x,[980,2270],'bandpass')*a
            y=.87*np.sin(phase)+(.31+.62*a)*np.tanh(2.9*form+.55*x)
            add(bass,pos,y*fade(t,.004,.028),.36)
            if motion==3:
                note(lead,pos,'rave',m+36,d,.155,.38)
        if not drop and s in [0,8]:
            d=.34 if cut and s else .78
            boom(pos,root(s),d,.24)
            for j,m in enumerate(ch[k*2+s//8]):note(bed,pos,'pad',m+12,d,.106,(j-1)*.69)
        if s in hooks[k] and (not drop or (b%2 and s>=8)):
            j=round((k*1.6+.02+.1*s)*rate)
            size=3080 if drop or cut else 5830
            add(lead,pos,clip[j:j+size]*fade(time(size/rate))[:,None],.81 if not drop else .54)
            mark(s,1)
def render_session(name):
    global b,k,at,step,kitbus,bass,bed,lead,chart,notes,clip,pumps
    kitbus,bass,bed,lead=bus(),bus(),bus(),bus()
    pumps=[]
    bpm=150 if name in ['Trap','Metal','Dubstep'] else 100
    step=15/bpm
    bars=36 if bpm==150 else 24
    chart=[3]*(bars*16)
    notes=[]
    lips=None
    if name in ['Rap','Dubstep']:
        clip=filt(backing('hook150' if bpm==150 else 'hook100','rubberband=tempo=1.5' if bpm==150 else 'anull'),[385,8100],'bandpass')
    for b in range(bars):
        k=b%8
        at=.035+16*b*step
        notes.extend([root(s)+12 for s in range(16)])
        if name in ['Rock','Metal']:band(name=='Metal')
        elif name=='Reggae':island()
        elif name=='Dubstep':bassmusic()
        else:street(name=='Trap')
    room(kitbus,.36,.167)
    room(lead,.82,.29)
    room(bed,.45,.18)
    echo(lead,.45 if bpm==100 else .30,.34 if name=='Reggae' else .205)
    if name=='Trap':echo(bed,.60,.28)
    if name in ['Rock','Metal']:
        bed=filt(np.tanh(2.8*bed),[90,6650],'bandpass')*.49
    x=kitbus*(1.23 if name=='Dubstep' else 1)+pump(bass+bed+lead,pumps,.86)
    if name=='Rap':
        vox,lips=vocals()
        x+=vox*1.05
    output(name,x,[a if a<3 else -1 for a in chart],bpm,lips)
    p=out/(name+'.json')
    p.write_text(json.dumps(dict(json.loads(p.read_text()),part=notes)))
if __name__=='__main__':
    for name in names:
        if 'all' in sys.argv or name in sys.argv:render_session(name)


def patch(kind,key):
    # Generate playable voices at several pitches, independent of the backing.
    t=time(1.3)
    w=tau*t*hz(key)
    x=np.zeros((len(t),2))
    if kind=='Rock':
        play(x,0,'lead',key+12,1.29,.72,bend=-1.95)
        play(x,.008,'bright',key,1.28,.28,bend=-1.9)
        y=x[:,0]
    if kind=='Metal':
        for off in [0,7,12]:
            play(x,0,'heavy',key-12+off,1.29,.46)
        y=np.tanh(x[:,0]*4+signal.sawtooth(w*.5)+.6*signal.sawtooth(w*.75))
        y=filt(y,[87,3250],'bandpass')*(.3+.7*np.exp(-t*8))
    if kind=='Reggae':
        # Percussive drawbars and rotary amplitude modulation.
        y=(np.sin(w)+.85*np.sin(2*w)+.33*np.sin(w*3)+.39*np.sin(w*4)+.19*np.sin(w*6))
        y*=np.exp(-t*4.5)*(.91+.09*np.cos(34*t))
        y+=.42*noise(1.3,[800,5100])*np.exp(-115*t)
    if kind=='Rap':
        play(x,0,'horn',key+12,1.28,.94,bend=-.52)
        y=x[:,0]*np.exp(-5*t)
    if kind=='Trap':
        play(x,0,'harp',key+12,1.29,.88)
        y=x[:,0]+.17*np.sin(2*w+np.sin(6*w)*np.exp(-t*19))*np.exp(-3*t)
    if kind=='Dubstep':
        a=.5+.5*np.cos(tau*t*5)
        bass=np.sin(w*.5+6*np.sin(w)*(1-a)+.56*np.sin(1.5*w))
        y=np.sin(w*.5)+np.tanh(3*filt(bass,[680,1980],'bandpass')+np.sin(w+np.sin(w)*a*4))
    y=filt(y,8450)*fade(t,.002,.035)
    def gain(y):return np.sqrt(np.mean((y*y+.8*filt(y,530,'highpass')**2)[:4608]))
    y=np.tanh(.52*y/gain(y))
    pcm=signal.resample_poly(y*.226/gain(y),3,4)
    return base64.b64encode((np.clip(pcm,-1,1)*32767).astype('<i2').tobytes()).decode()

def install():
    import shutil
    pack()
    extra=json.loads((out/'Dubstep.json').read_text())
    encoded=lambda p:base64.b64encode(p.read_bytes()).decode()
    for name,path in [('Rap','Tomato Man Rap.m4a'),('Dubstep','Dubstep.m4a')]:
        shutil.copyfile(out/(name+'.m4a'),audio_dir/path)
    remixes=[encoded(audio_dir/'Dubstep.m4a'),encoded(audio_dir/'Country.m4a')]
    Path('assets/remixes.js').write_text('const remixPatterns='+json.dumps([drops,hooks])+';\nconst dubstep='+json.dumps(extra)+';\nconst remixes='+json.dumps(remixes)+';\n')
    path=Path('assets/instruments.js')
    patches=json.loads(path.read_text().split('=',1)[1].strip().strip(';'))
    changes=[(4,'Lead guitar',.93,1.06),(10,'Muted guitar',1.03,.72),(7,'Rotary organ',.96,.64),
             (15,'Harp pluck',.86,1.23),(3,'Horn hits',.89,.72),(1,'Growl bass',1.05,.83)]
    for song,(i,label,level,gate) in zip(names,changes):
        patches[i]=dict(name=label,level=level,gate=gate,samples={key:patch(song,key) for key in [42,48,53,57,60,65,71]})
    path.write_text('const instruments='+json.dumps(patches)+';\n')
if __name__=='__main__' and 'install' in sys.argv:install()

