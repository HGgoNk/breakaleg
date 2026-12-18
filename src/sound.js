let ac,master,motor,engine,noise
export function sound(on){
  if(!window.AudioContext)return
  if(!ac){
    ac=new AudioContext()
    master=ac.createGain();master.connect(ac.destination)
    motor=ac.createOscillator();motor.type='triangle'
    engine=ac.createGain();engine.gain.value=0;motor.connect(engine).connect(master);motor.start()
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
    let v=0
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=v=v*.68+(Math.random()-.5)*.6
  }
  ac.resume().catch(()=>{})
  master.gain.value=on?.52:0
}
export function drive(g){
  if(!ac)return
  const t=ac.currentTime
  engine.gain.setTargetAtTime(g?.car?(g.boosting?.33:.16):0,t,.08)
  motor.frequency.setTargetAtTime(g?.car?46+Math.min(100,Math.abs(g.speed)*2)+Math.abs(g.speed*5)%42:45,t,.06)
}
function tone(pitch,volume,duration){
  const t=ac.currentTime,g=ac.createGain(),s=pitch?ac.createOscillator():ac.createBufferSource()
  if(pitch){
    s.frequency.value=pitch
    s.frequency.exponentialRampToValueAtTime(pitch*.38,t+duration)
  }else s.buffer=noise
  g.gain.value=volume;g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  s.connect(g).connect(master);s.start();s.stop(t+duration)
}
export function fx(kind){
  if(!ac)return
  if(kind==='click')tone(770,.19,.11)
  if(kind==='tick')tone(740,.36,.26)
  if(kind==='go')tone(1450,.38,.6)
  if(kind==='gate')tone(1080,.14,.18)
  if(kind==='lap')tone(1320,.3,.65)
  if(kind==='crash'){tone(0,.65,.31);tone(87,.5,.38)}
  if(kind==='finish')for(const [i,n] of [660,830,990,1320].entries())setTimeout(()=>tone(n,.32,.75),i*135)
}
