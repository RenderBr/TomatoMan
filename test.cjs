// Run every chart against the real input and scoring code using a deterministic
// clock. Skip rendering and decoding, which require a browser with WebGL/audio.
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('game.js','utf8');
const patterns=fs.readFileSync('assets/remixes.js','utf8').split('const remixes=')[0];
const genres=fs.readFileSync('assets/library.js','utf8').split('const libraryAudio=')[0];
const simulate=new Function('document','matchMedia',patterns+genres+
  source.slice(0,source.indexOf('function showScene('))+`
  const keySet=new Set();
  const fakeClock=sound.ac={currentTime:0};
  sound.hit=sound.playNote=sound.tone=sound.streak=()=>{};
  prefs.motion=true;
  function check(song,mode,level){
    Object.assign(prefs,{song,mode,level});
    const g=session=createSession();
    g.origin=0;scene='game';
    keySet.add(recordKey());
    if(mode===2)for(let i=3;i<13;i++)addRound(g);
    const times=[],input=[];
    for(const n of g.notes){
      const part=arrangement(g,n);
      if(!(Number.isInteger(n.lane)&&n.lane>=0&&n.lane<4)||
        n.time-times[n.lane]<.243||!Number.isFinite(part.key)||!(part.accent>0)||
        n.end>=g.duration||n.time>g.duration-.1)throw Error('Invalid note '+JSON.stringify(n));
      times[n.lane]=n.end;
      input.push([n.time,n.lane,true],[Math.max(n.time+.045,n.end),n.lane,false]);
    }
    const count=g.notes.length;
    for(const [time,lane,press] of input.sort((a,b)=>a[0]-b[0])){
      fakeClock.currentTime=time;
      update(g,time);
      if(press)down(codes[lane],lane);else up(codes[lane]);
    }
    return {count,combo:g.combo,score:g.score,held:activeKeys.size};
  }
  return {songs,keySet,check}
`)({getElementById:()=>({getContext:()=>({})})},()=>({matches:false}));
let total=0;
for(const [i,song] of simulate.songs.entries()){
  for(const mode of [0,1,2]){
    let previous=0;
    for(const level of [0,1,2]){
      const g=simulate.check(i,mode,level);
      assert.equal(g.combo,g.count,song.name+' '+mode+' '+level);
      assert.equal(g.held,0);
      assert.ok(g.count>previous);
      previous=g.count;
      total+=g.count;
      if(!i&&!mode&&level===2)assert.equal(g.score,951000);
    }
  }
}
assert.equal(simulate.keySet.size,simulate.songs.length*9);
console.log(simulate.songs.length,'songs',simulate.keySet.size,'charts',total,'perfect notes');
