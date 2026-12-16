'use strict';
const $ = id => document.getElementById(id);
const clamp = (a,l,h)=>Math.max(l,Math.min(a,h));
const modes = [
  {name:'Arcade',length:'0:58',rounds:6,text:'Play the full track. Keep your streak through the breakdown and the drop.'},
  {name:'Quick play',length:'0:10',rounds:1,text:'Jump straight to a highlight of the song.'},
  {name:'Endless',length:'Survival',rounds:Infinity,text:'Keep playing with five lives. A miss costs a life. Earn one back every 20 hits.'}
];
const levels=['Easy','Normal','Expert'];
const songs=[
  {name:'Original',bpm:100,highlight:31.2},
  dubstep,
  {name:'Country',bpm:100,highlight:38.4},
  ...genres
];
const defaults={mode:0,level:1,muted:false,volume:80,guitar:88,fx:58,offset:0,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,scores:{}};
let prefs={...defaults,song:0};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('tomato-man/short-v2'))}}catch{}
function save(){
  try{localStorage.setItem('tomato-man/short-v2',JSON.stringify(prefs))}catch{}
}
const recordKey=(mode=prefs.mode,level=prefs.level,song=prefs.song)=>(song?song+'-':'')+mode+'-'+level;
const bestScore=()=>prefs.scores[recordKey()]||0;
const format=v=>String(v).padStart(6,'0');
const timeLabel=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const period=9.6,first=.035,trackLength=57.6;
let scene='home',modal='',session=null;
const stage=$('stage'),board=$('board'),pen=board.getContext('2d');
const keyNames=['D','F','J','K'];
const codes=['KeyD','KeyF','KeyJ','KeyK','ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
const activeKeys=new Map();
const colors=['#ff4eaa','#36e5fb','#ffda3a','#ab85ff'];
const accents=['#ffb5e6','#c1fdff','#ffffbd','#fbe1ff'];

// The Short repeats a pair of four-bar phrases at 100 BPM. Each row is two
// beats in sixteenths. Double the synth an octave below and answer longer
// notes with the inner voices of the chord. The drop adds a higher synth.
const melodyPart=[
  // Fm, Db, Cm, Cm, Fm, Db, G, G
  [60,53,56,60,65,60,63,65], [61,56,61,60,56,61,53,56],
  [55,51,55,60,55,51,56,55], [51,55,60,63,51,60,55,55],
  [60,53,56,60,65,60,56,55], [65,56,61,56,60,61,56,53],
  [59,55,62,59,59,55,60,59], [56,50,62,56,55,59,55,50],
  // Fm, Db, Cm, Bbm, Ab, Db, G, G
  [60,53,56,60,65,60,63,65], [61,56,65,61,56,53,56,61],
  [55,60,65,63,55,51,55,60], [65,53,61,58,65,61,53,58],
  [63,56,60,56,60,56,63,60], [65,56,61,65,56,61,65,56],
  [55,50,56,55,65,59,62,55], [59,55,62,55,59,50,55,59]
].flat();
// Chord tones for the second key of a pair, from low to high. G major
// resolves to F minor in the loop, so use B natural here.
const chords=[
  [53,56,60],[49,53,56],[48,51,55],[48,51,55],
  [53,56,60],[49,53,56],[43,50,59],[43,50,59],
  [53,56,60],[49,53,56],[48,51,55],[46,53,61],
  [44,51,60],[49,53,56],[43,50,59],[43,50,59]
];
function arrangement(game,n){
  const track=songs[game.song];
  const slot=Math.round((game.start+n.time-first)/(game.beat/4))%(track.chart?.length||384);
  const i=slot%128,lead=track.part?.[slot]??melodyPart[i],chord=chords[i>>3];
  const harmony=track.part?chord.find(m=>m%12!==lead%12&&Math.abs(m-lead)>=4)??lead+12:
    lead-chord[0]>=7?chord[0]:chord[2]===lead?chord[1]:chord[2];
  const section=slot>>6;
  const dynamics=game.song===1?1.11:game.song===3?.76:game.song?.89:[1,1,.64,.69+.29*(slot%64)/64,1.08,1.05][section];
  const emphasis=i%4===0?1:i%2===0?.85:.69;
  return {key:n.harmony?harmony:lead,accent:dynamics*emphasis*(n.harmony?.74:1),
    hold:n.end-n.time,layer:n.harmony,spacing:n.spacing};
}

// Playback, note timing and the countdown share a single Web Audio clock.
const sound = {
  init(){
    if(!this.ac){
      this.ac=new AudioContext({latencyHint:'interactive'});
      const ctx=this.ac;
      this.music=ctx.createGain();this.sfx=ctx.createGain();
      this.instrument=ctx.createGain();this.duck=ctx.createGain();
      // Leave the transients alone until a chord would overload the output.
      const mix=ctx.createGain(),limit=ctx.createWaveShaper();
      mix.gain.value=.25;
      limit.curve=Float32Array.from({length:8193},(_,i)=>{
        const x=(i-4096)/1024,d=Math.abs(x);
        return d<=.74?x:Math.sign(x)*(.74+.247*Math.tanh((d-.74)/.247));
      });
      this.music.connect(this.duck).connect(mix);
      this.instrument.connect(mix);
      // Short, dark stereo reflections sit behind the direct pick sound.
      // Both taps are shorter than a sixteenth, so they never suggest a hit.
      const room=ctx.createBiquadFilter();
      room.type='lowpass';room.frequency.value=2450;room.Q.value=.5;
      this.instrument.connect(room);
      for(const [side,delay] of [[-1,.023],[1,.037]]){
        const tap=ctx.createDelay(.05),level=ctx.createGain(),pan=ctx.createStereoPanner();
        tap.delayTime.value=delay;level.gain.value=.123;pan.pan.value=side;
        room.connect(tap).connect(level).connect(pan).connect(mix);
      }
      this.sfx.connect(mix);mix.connect(limit).connect(ctx.destination);
      this.voices=new Set();
      this.volume();
      this.buffers=[];this.pending=[];
    }
    if(this.ac.state==='suspended')this.ac.resume();
    if(this.patch!==instruments[prefs.song])this.prepare(prefs.song);
    return this.load(prefs.song);
  },
  prepare(song){
    if(!this.ac)return;
    this.voices.forEach(s=>s.stop());
    this.patch=instruments[song];
    const country=song===2;
    const samples=country?guitarSamples:this.patch.samples;
    const pitches={F2:41,C3:48,E3:52,G3:55,B3:59,E4:64,G4:67,C5:72};
    this.bank=Object.entries(samples).map(([name,encoded])=>{
      const data=new Int16Array(Uint8Array.from(atob(encoded),v=>v.charCodeAt(0)).buffer);
      const b=this.ac.createBuffer(1,data.length,country?32000:24000);
      const out=b.getChannelData(0);
      for(let i=0;i<data.length;i++)out[i]=data[i]/32768;
      return [country?pitches[name]:Number(name),b];
    });
  },
  load(song){
    if(this.pending[song])return this.pending[song];
    const bytes=Uint8Array.from(atob(song>=3?libraryAudio[song-3]:song?remixes[song-1]:recording),c=>c.charCodeAt(0));
    return this.pending[song]=this.ac.decodeAudioData(bytes.buffer).then(raw=>{
      // Trim codec padding and complete any missing fraction of the last bar.
      const sr=raw.sampleRate, frames=Math.round(trackLength*sr);
      const buf=this.ac.createBuffer(raw.numberOfChannels,frames,sr);
      for(let c=0;c<raw.numberOfChannels;c++)
        buf.copyToChannel(raw.getChannelData(c).subarray(0,frames),c);
      this.buffers[song]=buf;
      // Keep two decoded tracks handy without retaining the whole album in RAM.
      this.recent=[song,...(this.recent||[]).filter(i=>i!==song)];
      if(this.recent.length>2){
        const stale=this.recent.splice(this.recent.findLastIndex(i=>i!==prefs.song),1)[0];
        this.buffers[stale]=this.pending[stale]=null;
      }
      return buf;
    }).catch(e=>{this.pending[song]=null;throw e});
  },
  cancelPreview(){
    this.request=null;
    if(this.clip){this.clip.stop();this.clip.disconnect();this.clip=null}
    $('preview').textContent='▶ Preview';
  },
  async preview(){
    const song=prefs.song;
    this.cancelPreview();
    const request=this.request={};
    $('preview').textContent='■ Stop';
    try{
      const buf=await this.init();
      if(this.request!==request||scene!=='choice')return;
      const ctx=this.ac,clip=this.clip=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
      clip.buffer=buf;clip.connect(gain).connect(this.music);
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.87,t+.042);
      gain.gain.setValueAtTime(.87,t+7.25);gain.gain.linearRampToValueAtTime(0,t+8);
      clip.onended=()=>{if(this.request===request)this.cancelPreview()};
      clip.start(t,songs[song].highlight,8);
    }catch{if(this.request===request)this.cancelPreview()}
  },
  volume(){
    if(!this.ac)return;
    const t=this.ac.currentTime;
    this.music.gain.setTargetAtTime(prefs.muted?0:prefs.volume*.0094,t,.015);
    this.instrument.gain.setTargetAtTime(prefs.muted?0:prefs.guitar*.01,t,.012);
    this.sfx.gain.setTargetAtTime(prefs.muted?0:prefs.fx*.01,t,.015);
  },
  makeRoom(hold){
    if(!this.player||prefs.muted||!prefs.guitar)return;
    const gain=this.duck.gain,t=this.ac.currentTime;
    // A second string or fast repeat extends one dip, never stacks two dips.
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(1-.105*prefs.guitar/100,t,.017);
    gain.setTargetAtTime(1,t+.089+hold*.64,.136);
  },
  tone(hz,length=.075,vol=.13,delay=0,end=hz,pan=0,shape='sine'){
    if(!this.ac||prefs.muted||!prefs.fx)return;
    const ctx=this.ac,o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;
    o.type=shape;o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(end,t+length);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.004);
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(g);
    if(pan&&ctx.createStereoPanner){
      const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p).connect(this.sfx);
    }else g.connect(this.sfx);
    o.start(t);o.stop(t+length+.01);
  },
  // All playing voices stay in tune, including long notes and releases.
  playNote(midi,amp,length,pan=0,delay=0){
    if(!this.ac||prefs.muted||!prefs.guitar)return;
    const [key,buffer]=this.bank.reduce((a,b)=>Math.abs(a[0]-midi)<=Math.abs(b[0]-midi)?a:b);
    const ctx=this.ac,s=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner();
    const time=ctx.currentTime+delay,rate=2**((midi-key)/12);
    length=Math.min(length,1.21/rate);
    s.buffer=buffer;amp*=this.patch.level;s.playbackRate.setValueAtTime(rate,time);
    g.gain.setValueAtTime(0,time);
    g.gain.linearRampToValueAtTime(amp,time+Math.min(.008,length*.12));
    const release=time+length-Math.min(.15,length*.5);
    g.gain.exponentialRampToValueAtTime(amp*.46,release);
    g.gain.exponentialRampToValueAtTime(.0001,time+length);
    p.pan.value=pan;s.connect(g).connect(p).connect(this.instrument);
    this.voices.add(s);s.onended=()=>{this.voices.delete(s);s.disconnect();g.disconnect();p.disconnect()};
    s.start(time);s.stop(time+length+.003);
    return s;
  },
  hit(lane,q,part={key:[53,56,60,65][lane],hold:0,accent:1}){
    const {key,hold,accent,layer,spacing=2}=part,p=(lane-1.5)*.084;
    this.makeRoom(hold);
    const amp=accent*[.67,.61,.55][q];
    // Let sparse phrases ring out, and damp the strings on quick changes.
    const length=hold?hold+.15:Math.min(.565,.147+.119*spacing)*this.patch.gate;
    return this.playNote(key,amp,length,p,layer?.008:0);
  },
  streak(g,n){
    // Accent the same pitch class at the attack. Avoid an extra run of
    // unrelated notes over the next chord, especially on short Expert runs.
    const {key,accent}=arrangement(g,n);
    this.playNote(key<=60?key+12:key-12,.204*accent,.302,-.18,.009);
  },
  ui(){this.tone(523,.078,.116,0,698);this.tone(1046,.085,.055,.027)},
  stop(){
    if(this.duck){this.duck.gain.cancelScheduledValues(this.ac.currentTime);this.duck.gain.setValueAtTime(1,this.ac.currentTime)}
    this.voices?.forEach(s=>s.stop());
    if(this.player){this.player.stop();this.player.disconnect();this.player=null}
  },
  play(game){
    this.stop();
    const ctx=this.ac,source=this.player=ctx.createBufferSource();
    source.buffer=this.buffers[game.song];
    source.loop=game.mode===2;
    source.loopStart=0;source.loopEnd=trackLength;
    const fade=ctx.createGain();
    source.connect(fade).connect(this.music);
    const start=Math.max(ctx.currentTime,game.origin);
    const pos=Math.max(0,start-game.origin);
    // Preserve the exact playback phase after pausing, including a wrap.
    const offset=(game.start+pos)%trackLength;
    if(pos>=game.duration)return;
    if(pos>0){fade.gain.setValueAtTime(0,start);fade.gain.linearRampToValueAtTime(1,start+.012)}
    source.start(start,offset);
    if(Number.isFinite(game.duration)){
      const end=game.origin+game.duration;
      fade.gain.setValueAtTime(1,Math.max(start+.012,end-.081));
      fade.gain.linearRampToValueAtTime(0,end);
      source.stop(end);
    }
  }
};

// Four bars per row, four sixteenths per beat. A digit indicates the first
// difficulty that plays the note. The fourth row leaves space before the drop.
const score=[
 '1.23 1.2. 1.33 1.2. 1.3. 1.23 1.3. 1.2. 1.23 1.23 1.2. 1.2. 1.3. 1.23 1.3. 1.2.',
 '1.23 1.2. 1.2. 1.2. 1.23 1.3. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1.23 1.2. 1.3. 1.2.',
 '1.3. 2.3. 1.2. 2... 1.2. 2.3. 1... 2.3. 1.2. 2.3. 1.3. 2.2. 1... 2.3. 1.2. 1.3.',
 '1.23 1.2. 1.3. 1.2. 1.23 1.2. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1323 1323 1.2. ....',
 '1.23 1.2. 1.33 1.2. 1.3. 1.2. 1.3. 1.2. 1.23 1.23 1.2. 1.2. 1.3. 1.23 1.3. 1.2.',
 '1.23 1.2. 1.2. 1.2. 1.23 1.3. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1.23 1.2. 1.3. 1...'
].map(row=>row.replaceAll(' ',''));
const steps=[
  '012321031203213021032130','320123103210230120321203','021312031032103201230132',
  '302132031201320321030213','102302132103012303120231','310201232013201203210320'
];
// The remix renderer exports the actual bass and picked melody onsets. Build
// nested charts from those and the kit, following the same 16-step bars.
function remixRound(g){
  const dub=g.song===1,step=g.beat/4,bars=g.beat===.4?6:4;
  const chart=songs[g.song].chart;
  const cycle=g.rounds++,start=cycle*period,initial=Math.round(g.start/step/16);
  const hits=[];
  for(let i=0;i<bars;i++){
    const b=(initial+cycle*bars+i)%(bars*6),k=b%8;
    const quiet=dub?b>=12&&b<16:b>=8&&b<12;
    const riff=chart?null:remixPatterns[g.song-1][k];
    for(let s=0;s<16;s++){
      // Leave the final judging window open before the result screen.
      if(start+first+(i*16+s)*step>g.duration-.1)continue;
      if(chart){
        const grade=chart[b*16+s];
        const pair=g.song===7?s===6||s===14:g.song===3||g.song===4?s===4||s===12:
          dub||g.song===15?s===8:s===8||s===0&&b%2===0;
        if(grade>=0&&grade<=g.level)hits.push({slot:16*i+s,s,k,quiet,pair});
        continue;
      }
      const pulse=s%4===0,hat=s%2===0;
      let level;
      if(pulse)level=0;
      else if(riff.includes(s)||!quiet&&s%8===6)level=1;
      else if(hat||!quiet&&[1,5,7,11,15].includes(s))level=2;
      if(level<=g.level)hits.push({slot:i*16+s,s,k,quiet,pair:s===4||s===12});
    }
  }
  const until=g.busy??=[-1,-1,-1,-1];
  const mirror=Math.floor(cycle/6)%2;
  hits.forEach(({slot,s,k,quiet,pair},i)=>{
    const time=first+start+slot*step;
    const gap=(hits[i+1]?.slot??16*bars)-slot;
    const length=g.level&&gap>=4&&!pair?Math.min(gap-1,5):0;
    const path=steps[g.song%6];
    const lead=chart?Number(path[(i+k+g.song)%path.length]):dub?(s===8?3:(i+k)%3):[0,1,2,3,2,1,3,0][(i+k)%8];
    const order=[lead,lead^1,3-lead,lead^2].map(v=>mirror?3-v:v).filter(l=>until[l]<=time);
    function put(lane,harmony){
      const end=time+step*length;
      g.notes.push({time,lane,end,harmony,spacing:gap,done:false,held:false});
      until[lane]=end+.249;
    }
    put(order[0],false);
    if(pair&&!quiet&&g.level===2&&order.length>=2)put(order.at(-1),true);
  });
}
function addRound(g){
  if(g.song)return remixRound(g);
  const cycle=g.rounds++, start=cycle*64+Math.round(g.start/.15);
  const sequence=[];
  for(let i=0;i<64;i++){
    const slot=(start+i)%384,row=Math.floor(slot/64),tick=slot%64;
    if(+score[row][tick]<=g.level+1)sequence.push({i,row,tick});
  }
  const path=steps[Math.floor(start/64)%6];
  const at=index=>{
    const lane=Number(path[index%path.length]);
    return Math.floor(cycle/6)%2?3-lane:lane;
  };
  const freeUntil=[-1,-1,-1,-1];
  sequence.forEach(({i,row,tick},index)=>{
    // Adjacent sixteenths stay on different keys, including the edges of chords.
    const time=first+cycle*period+.15*i;
    const candidates=[at(index),3-at(index),at(index)^1,(at(index)+2)%4];
    const lane=candidates.find(v=>time>=freeUntil[v]&&v!==at(index+1))??
      candidates.find(v=>time>=freeUntil[v]);
    const gap=(sequence[index+1]?.i??64)-i;
    const hold=g.level>0&&gap>=4&&([8,16,24,48,56].includes(tick)||row===2&&tick%8===0);
    const length=hold?Math.min(gap-1,4):0;
    g.notes.push({time,lane,end:time+length*.15,spacing:gap,done:false,held:false});
    freeUntil[lane]=time+.249;
    if(g.level===2&&row!==2&&!hold&&[0,12,20,28,44,52,60].includes(tick)){
      const possible=[(lane+2)%4,3-lane,lane^1].filter(v=>time>=freeUntil[v]);
      const other=possible.find(v=>v!==at(index+1)&&v!==at(index+path.length-1))??possible[0];
      g.notes.push({time,lane:other,end:time,spacing:gap,done:false,held:false,harmony:true});
      freeUntil[other]=time+.249;
    }
  });
}

function createSession(){
  const {mode,level,song}=prefs;
  const n=modes[mode].rounds;
  const g={mode,level,song,beat:60/songs[song].bpm,rounds:0,notes:[],start:mode===1?songs[song].highlight:0,duration:mode===0?trackLength:n*period,score:0,combo:0,max:0,lives:5,
    totals:[0,0,0,0],extras:0,press:[-5,-5,-5,-5],bursts:[],judge:null,glow:-5,milestone:null,
    moves:[],steps:[0,0,0,0],missRun:0,lastFall:-10,
    advance:[1.95,1.53,1.25][level],window:[.195,.163,.136][level],
    freeze:null,rejoin:null,lastCount:null,from:0};
  const initialRounds=Number.isFinite(n)?n:3;
  for(let i=0;i<initialRounds;i++)addRound(g);
  return g;
}
function accuracy(g){
  const [p,great,ok,miss]=g.totals;
  const count=p+great+ok+miss+g.extras;
  return count?100*(p+great*.8+ok*.5)/count:100;
}
function clock(g){
  if(g.freeze!==null)return g.freeze;
  const t=sound.ac.currentTime-g.origin;
  return g.rejoin===null?t:Math.max(t,g.rejoin);
}
const keyboardDelay=()=>prefs.offset*.001;
function multiplier(g){return Math.min(4,1+Math.floor(g.combo/10))}
function danceCue(g,n,quality,t,hold=0){
  g.moves=g.moves.filter(m=>m.t+m.length>t);
  const previous=g.moves.at(-1);
  const lane=n?.lane??g.lane??0;
  if(quality===3){
    if(previous?.move===10&&t-previous.t<1.06)return;
    if(previous?.move===9&&t-previous.t<.115)return;
    g.missRun++;
    const falls=t-g.lastFall>2.35&&(g.missRun>1||Math.random()<.31);
    if(falls){g.lastFall=t;g.missRun=0}
    g.moves.push({t,move:falls?10:9,dir:lane<2?-1:1,length:falls?1.22:.41,strength:1});
    return;
  }
  g.missRun=0;
  if(previous&&previous.beat===n.time&&previous.move<9){
    previous.move=8;
    previous.strength=1;
    return;
  }
  const variant=g.steps[lane]++%2;
  const move=lane+variant*4;
  const dir=(lane===0||lane===1)?-1:1;
  const strength=[1,.81,.47][quality];
  g.moves.push({t,beat:n.time,move,dir,length:.473+hold,strength,recover:previous?.move===10});
}
function judge(g,n,quality,delta=0){
  if(n){
    if(n.done)return;
    n.done=true;n.held=false;g.totals[quality]++;
  }else g.extras++;
  const t=clock(g);
  if(quality===3||n.end===n.time)danceCue(g,n,quality,t);
  let word=['Perfect','Great','Good','Miss'][quality];
  let points=0;
  if(quality===3){
    g.milestone=null;
    g.combo=0;
    if(g.mode===2)g.lives--;
    n?.voice?.stop();
    // Short palm mute on the current root.
    const bar=Math.floor((g.start+Math.max(0,t))/(2*g.beat))%chords.length;
    sound.playNote(chords[bar][0],.13,.056);
    if(!n)word='Extra';
  }else{
    g.combo++;g.max=Math.max(g.max,g.combo);
    points=[1000,800,500][quality]*multiplier(g);
    g.score+=points;
    if(g.mode===2&&g.combo%20===0)g.lives=Math.min(5,g.lives+1);
    flash(g,n.lane,t,quality,points);
    if(g.combo%10===0){
      g.milestone={t,count:g.combo};
      if(n.end===n.time)sound.streak(g,n);
    }
  }
  g.judge={word,time:t,quality,points,delta,detail:quality===1||quality===2?(delta>0?'Late':'Early'):''};
}
function flash(g,lane,t,quality=0,points=0){
  g.glow=t;g.lane=lane;g.color=colors[lane];g.press[lane]=t+.15;
  const sparks=[];
  if(!prefs.motion)for(let i=0;i<(quality===0?19:10);i++){
    const a=Math.random()*Math.PI*2,velocity=.4+Math.random()*.86;
    sparks.push({vx:Math.cos(a)*velocity,vy:Math.sin(a)*velocity-.53,r:1.9+Math.random()*4.1,a});
  }
  g.bursts.push({lane,t,quality,points,sparks});
}
function down(key,lane){
  const g=session;
  if(!g||scene!=='game'||g.freeze!==null||activeKeys.has(key))return;
  const already=[...activeKeys.values()].includes(lane);
  activeKeys.set(key,lane);
  const t=clock(g);
  g.press[lane]=t+.1;
  if(already||g.rejoin!==null)return;
  const when=t-keyboardDelay();
  if(when<first-g.window||when>g.duration-.10)return;
  let closest=null,dist=g.window;
  for(let i=g.from;i<g.notes.length;i++){
    const n=g.notes[i];
    if(n.time>when+g.window)break;
    if(n.done||n.held||n.lane!==lane)continue;
    if(Math.abs(when-n.time)<=dist){closest=n;dist=Math.abs(when-n.time)}
  }
  if(!closest){
    if(g.notes.some(n=>n.held&&n.lane===lane))return;
    if(g.from<g.notes.length)judge(g,null,3);
    return;
  }
  const q=dist<=.063?0:dist<=.112?1:2;
  const note=closest;
  const voice=sound.hit(lane,q,arrangement(g,note));
  if(note.end>note.time){
    danceCue(g,note,q,t,note.end-note.time);
    note.held=true;note.quality=q;note.delta=when-note.time;note.voice=voice;
    g.judge={word:'Hold',quality:1,time:t,detail:''};flash(g,lane,t,q);
  }else judge(g,note,q,when-note.time);
}
function up(key){
  const lane=activeKeys.get(key);
  activeKeys.delete(key);
  const g=session;
  if(lane==null||!g||g.freeze!==null||g.rejoin!==null||[...activeKeys.values()].includes(lane))return;
  for(const n of g.notes)if(n.held&&n.lane===lane){
    judge(g,n,clock(g)-keyboardDelay()>=n.end-.105?n.quality:3,n.delta);
  }
}
function update(g,t){
  if(g.freeze!==null)return;
  if(g.rejoin!==null&&sound.ac.currentTime>=g.origin+g.rejoin)g.rejoin=null;
  const count=countdown(g,t);
  if(count!==g.lastCount&&count){
    sound.tone(count==='Go!'?1047:698,.11,.16);
    g.lastCount=count;
  }
  if(g.rejoin!==null)return;
  if(g.mode===2&&g.rounds*period-t<4){
    addRound(g);
    g.notes.splice(0,g.from);g.from=0;
  }
  const now=t-keyboardDelay();
  for(let i=g.from;i<g.notes.length;i++){
    const n=g.notes[i];
    if(n.time>now)break;
    if(n.done)continue;
    if(n.held&&now>=n.end-.04)judge(g,n,n.quality,n.delta);
    else if(!n.held&&now>n.time+g.window)judge(g,n,3);
  }
  while(g.notes[g.from]?.done)g.from++;
  if(t>g.duration+.12||g.lives<=0)finish(g);
}
function countdown(g,t){
  const beat=g.beat;
  const lead=g.rejoin===null?first-t:g.origin+g.rejoin-sound.ac.currentTime;
  if(lead<=0||lead>beat*4+.05)return '';
  const n=Math.min(4,Math.ceil(lead/beat));
  return n===1?'Go!':String(n-1);
}

function showScene(s){
  sound.cancelPreview();
  scene=s;document.body.dataset.scene=s;
  for(const name of ['home','choice','result'])$(name).hidden=name!==s;
  board.hidden=s!=='game';
  $('best').textContent=format(Math.max(0,...Object.values(prefs.scores)));
  $('records').hidden=s!=='home';
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(s==='choice')updateChoice();
}
function updateChoice(){
  const m=modes[prefs.mode];
  $('instrumentName').textContent=instruments[prefs.song].name;
  $('timbre').textContent='▶  '+instruments[prefs.song].name;
  $('nowTrack').textContent='♫  '+songs[prefs.song].name;
  $('mode').textContent=m.name;$('length').textContent=m.length+'   •   '+songs[prefs.song].bpm+' BPM';
  Array.from($('songs').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(prefs.song===i)));
  $('desc').textContent=m.text;$('modeBest').textContent='Best  '+format(bestScore());
  $('noteCount').textContent=prefs.mode===2?'5 lives':createSession().notes.length+' notes';
  Array.from($('difficulty').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(prefs.level===i)));
  save();
}
function shift(step){
  prefs.mode=(prefs.mode+step+modes.length)%modes.length;updateChoice();
}
function showModal(kind){
  sound.cancelPreview();
  modal=kind;
  for(const elem of document.querySelectorAll('dialog>div'))elem.hidden=elem.id!==kind;
  if(kind==='scores'){$('scoreSong').value=String(prefs.song);paintScores()}
  if(kind==='library')Array.from($('trackGrid').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(prefs.song===i)));
  if(!$('modal').open)$('modal').showModal();
  $('modal').scrollTop=0;
  if(kind==='paused')$('resume').focus();
}
function hideModal(){
  if($('modal').open)$('modal').close();
  modal='';
}
function closeModal(){
  if(modal==='paused'){resume();return}
  if(scene==='game'&&modal==='options'){showModal('paused');return}
  hideModal();
}
function menu(){
  sound.stop();activeKeys.clear();session=null;
  hideModal();showScene('home');
}
let launching=false;
async function start(){
  if(launching)return;
  launching=true;
  sound.cancelPreview();
  $('choice').inert=true;
  try{
    await Promise.all([sound.init(),Stage.ready]);
    if(sound.ac.state==='suspended')await sound.ac.resume();
    hideModal();activeKeys.clear();
    const g=session=createSession();
    g.origin=sound.ac.currentTime+4*g.beat-first;
    showScene('game');
    sound.play(g);
  }catch(err){
    menu();
    console.error(err);
    showScene('choice');$('desc').textContent='Could not load the recording. Reopen the game in Chrome or Edge.';
  }finally{launching=false;$('choice').inert=false}
}
function pause(){
  const g=session;
  if(!g||g.freeze!==null||scene!=='game')return;
  g.freeze=clock(g);g.rejoin=null;
  sound.stop();activeKeys.clear();
  $('pauseSummary').textContent=songs[g.song].name+' • '+modes[g.mode].name+' • '+levels[g.level]+' • '+format(g.score);
  showModal('paused');
}
function resume(){
  const g=session;
  if(!g||g.freeze===null)return;
  hideModal();sound.init();g.lastCount=null;
  if(g.freeze<0){
    g.origin=sound.ac.currentTime+4*g.beat-first;
  }else{
    g.rejoin=g.freeze;
    g.origin=sound.ac.currentTime+g.beat*3-g.freeze;
  }
  g.freeze=null;
  sound.play(g);
}
function finish(g){
  sound.stop();session=null;activeKeys.clear();const acc=accuracy(g);
  const full=!g.totals[3]&&!g.extras&&g.combo>0;
  const high=g.score>bestScore();
  if(high){prefs.scores[recordKey()]=g.score;save()}
  $('rank').textContent=acc>=97?'S':acc>=90?'A':acc>=80?'B':acc>=65?'C':'D';
  $('score').textContent=format(g.score);
  $('played').textContent=songs[g.song].name+' • '+modes[g.mode].name+' • '+levels[g.level];
  $('headline').textContent=g.mode===2?'Game over':full?'Full combo!':acc>=65?'Stage clear!':'Try again';
  $('recordLine').textContent=high?'New best score!':'Best '+format(bestScore());
  const rows=[['Accuracy',acc.toFixed(1)+'%'],['Max combo',g.max],['Perfect',g.totals[0]],['Great',g.totals[1]],['Good',g.totals[2]],['Miss / Extra',g.totals[3]+' / '+g.extras]];
  $('stats').innerHTML=rows.map(([name,val])=>'<div><strong>'+val+'</strong>'+name+'</div>').join('');
  if(g.score>0)(full?[41,48,53,56,60,65,72]:[41,48,53,60,65]).forEach((key,i)=>sound.playNote(key,.35,.96,-.27+i*.09,i*.061));
  document.body.dataset.clear=full?'full':high?'best':'normal';
  showScene('result');
}

function syncSettings(){
  $('instrumentName').textContent=instruments[prefs.song].name;
  document.body.classList.toggle('reduced',prefs.motion);
  for(const [id,out] of [['volume','vol'],['guitar','guitarVal'],['fx','fxVal'],['offset','delay']]){
    $(id).value=prefs[id];
    $(out).textContent=(id==='offset'&&prefs[id]>0?'+':'')+prefs[id]+(id==='offset'?' ms':'%');
  }
  $('motion').checked=prefs.motion;
  $('sound').querySelector('use').setAttribute('href',prefs.muted?'#i-muted':'#i-volume');
  const label=prefs.muted?'Unmute':'Mute';
  $('sound').title=label+' (M)';$('sound').setAttribute('aria-label',label);
  sound.volume();save();
}
for(const id of ['volume','guitar','fx','offset','motion'])$(id).oninput=()=>{
  prefs[id]=id==='motion'?$(id).checked:Number($(id).value);
  if(['volume','guitar','fx'].includes(id))prefs.muted=false;
  syncSettings();
};
$('fx').onchange=()=>sound.ui();
$('guitar').onchange=()=>sound.hit(2,0);
$('sound').onclick=()=>{sound.init();prefs.muted=!prefs.muted;syncSettings();sound.ui()};
$('settings').onclick=$('pauseSettings').onclick=()=>showModal('options');
$('records').onclick=()=>showModal('scores');
$('help').onclick=()=>showModal('instructions');
$('modal').oncancel=e=>{e.preventDefault();closeModal()};
for(const id of ['close','done','got','ok'])$(id).onclick=closeModal;
$('play').onclick=$('change').onclick=()=>showScene('choice');
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
function paintScores(){
  const k=Number($('scoreSong').value);
  const data=modes.map((m,i)=>'<tr><th>'+m.name+'</th>'+levels.map((v,j)=>
    '<td>'+format(prefs.scores[recordKey(i,j,k)]||0)+'</td>').join('')+'</tr>').join('');
  $('scoresList').innerHTML='<table><thead><tr><th>Mode</th><th>Easy</th><th>Normal</th><th>Expert</th></tr></thead><tbody>'+data+'</tbody></table>';
}
songs.forEach(({name,bpm},i)=>{
  const b=document.createElement('button');
  b.innerHTML='<strong>'+name+'</strong><small>'+instruments[i].name+'</small>';
  b.onclick=()=>{hideModal();pickSong(i);$('browse').focus()};
  $('trackGrid').append(b);
  $('scoreSong').add(new Option(name,i));
});
$('browse').onclick=()=>showModal('library');
$('scoreSong').onchange=paintScores;
function pickSong(i){
  if(launching)return;
  sound.cancelPreview();prefs.song=i;sound.prepare(i);updateChoice();
}
Array.from($('songs').children).forEach((el,i)=>el.onclick=()=>pickSong(i));
$('audition').onclick=()=>{
  sound.init();
  sound.voices.forEach(s=>s.stop());
  [60,56,65,63].forEach((key,i)=>sound.playNote(key,.65,.32,0,i*30/songs[prefs.song].bpm));
};
$('preview').onclick=()=>sound.request?sound.cancelPreview():sound.preview();
Array.from($('difficulty').children).forEach((el,i)=>el.onclick=()=>{prefs.level=i;updateChoice()});
$('start').onclick=$('again').onclick=$('retry').onclick=start;
$('pause').onclick=pause;$('resume').onclick=resume;
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=menu);
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{$('full').hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
  $('full').querySelector('use').setAttribute('href',document.fullscreenElement?'#i-shrink':'#i-expand');
  $('full').title=document.fullscreenElement?'Exit full screen':'Full screen';
  $('full').setAttribute('aria-label',$('full').title);
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b&&b.id!=='audition'&&b.id!=='sound'&&!b.closest('#demo')){sound.init();sound.ui()}
});
function tryLane(lane){
  const b=$('demo').children[lane];
  sound.init();sound.hit(lane,0);
  clearTimeout(b.timer);b.classList.add('lit');
  b.timer=setTimeout(()=>b.classList.remove('lit'),163);
}
Array.from($('demo').children).forEach((b,i)=>b.onclick=()=>tryLane(i));
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='KeyM'&&!e.repeat){$('sound').click();return}
  if(modal==='instructions'&&codes.includes(e.code)){
    e.preventDefault();if(!e.repeat)tryLane(codes.indexOf(e.code)%4);return;
  }
  if(modal)return;
  if(scene==='game'){
    if(e.code==='Escape'||e.code==='KeyP'||e.code==='Space'){
      e.preventDefault();if(!e.repeat)pause();return;
    }
    const i=codes.indexOf(e.code);
    if(i!==-1){e.preventDefault();if(!e.repeat)down(e.code,i%4)}
    return;
  }
  if(e.repeat)return;
  if(scene==='choice'&&codes.slice(0,4).includes(e.code)){
    e.preventDefault();sound.init();sound.hit(codes.indexOf(e.code),0);return;
  }
  if(scene==='choice'&&/^Digit[1234]$/.test(e.code)){pickSong(Number(e.code.at(-1))-1);return}
  if(e.code==='Escape'&&scene!=='home'){menu();return}
  if(scene==='choice'&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
    e.preventDefault();shift(e.code==='ArrowLeft'?-1:1);return
  }
  if(scene==='choice'&&(e.code==='ArrowUp'||e.code==='ArrowDown')){
    e.preventDefault();prefs.level=(prefs.level+(e.code==='ArrowUp'?1:2))%3;updateChoice();return
  }
  if((e.code==='Enter'||e.code==='Space')&&document.activeElement.tagName!=='BUTTON'){
    e.preventDefault();$(({home:'play',choice:'start',result:'again'})[scene]).click();
  }
});
document.addEventListener('keyup',e=>up(e.code));
board.addEventListener('pointerdown',e=>{
  if(!geo||e.button!==0)return;
  const lane=Math.floor((e.clientX-geo.x)/geo.lane);
  if(lane<0||lane>3||e.clientY<geo.top*.9)return;
  e.preventDefault();board.setPointerCapture(e.pointerId);
  down('p'+e.pointerId,lane);
});
for(const ev of ['pointercancel','lostpointercapture','pointerup'])board.addEventListener(ev,e=>up('p'+e.pointerId));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',pause);

let lastDraw=-1;
function loop(ms){
  requestAnimationFrame(loop);
  if(document.hidden)return;
  const game=session;
  if(!game&&ms-lastDraw<30)return;
  lastDraw=ms;
  const t=game?clock(game):0;
  if(game)update(game,t);
  const hit=game?clamp(1-(t-game.glow)/.28,0,1):0;
  const position=Math.max(0,t)+(game?.start||0);
  const lips=game&&t>=0?songs[game.song].lips:null;
  const syllable=position%trackLength*40,frame=Math.floor(syllable);
  const mouth=lips?(lips[frame]*(1-syllable+frame)+lips[(frame+1)%lips.length]*(syllable-frame))/255:0;
  Stage.draw(ms/1000,{scene,reduced:prefs.motion,position,hit,lane:game?.lane,color:game?.color,combo:game?.combo||0,started:!!game,reactions:game?{time:t,moves:game.moves,beat:game.beat,rap:!!lips,mouth}:null});
  if(session)drawBoard(game,t);
}
syncSettings();showScene('home');requestAnimationFrame(loop);
