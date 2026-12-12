// The index measures uncompressed samples, not a browser's estimate of an MP3
// timestamp. Each network play is cut to one line, so a suspended tab, slow
// network, rapid double-click or a late response cannot play a neighbour.
const dialogueVoices=(()=>{
  const delay=1105/22050,frame=576/22050,parts=new Map(),ready=new Map(),inFlight=new Map();
  let currentUrl=null,decoder=null,watchdog,prompt,source,loading=0;
  const online=()=>/^https?:$/u.test(location.protocol)&&window.AbortController&&window.fetch;
  function details(bank){
    const name=bank.split('-')[0];
    if(['oral','oralguide'].includes(name))return [227,4000];
    if(['story','talk'].includes(name)&&window.PUBLIC_NARRATIVE_48)return [227,6000];
    if(['travel','course','recall','story','talk','short','retake'].includes(name))return [253,8000];
    return [0,6000];
  }
  function remember(cache,key,val,limit){
    if(cache.size>=limit&&!cache.has(key))cache.delete(cache.keys().next().value);
    cache.set(key,val);return val;
  }
  function stop(){
    clearTimeout(watchdog);clearTimeout(prompt);loading=0;
    const hint=document.querySelector('.toast');
    if(hint?.textContent==='正在加载这句日语…')hint.hidden=true;
    if(source){source.onended=null;try{source.stop()}catch{}source=null;}
    if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null;}
  }
  function bytesFor(bank,start,duration){
    const [header,bps]=details(bank),from=start+delay;
    const first=Math.max(0,Math.floor(from/frame)-20);
    return {left:header+Math.floor(first*frame*bps),right:header+Math.ceil((from+duration+.13)*bps),at:from-first*frame};
  }
  function fromBytes(bytes,at){
    const skip=bytes[0]===255&&bytes[1]===243?0:1;
    if(bytes[skip]!==255||bytes[skip+1]!==243)throw Error('Invalid MP3 frame');
    return {blob:new Blob([bytes.subarray(skip)],{type:'audio/mpeg'}),start:at};
  }
  function url(bank){
    const version=window.VOICE_TAGS?.[bank];
    return 'audio/'+bank+'.mp3'+(version?'?v='+version:'');
  }
  async function retrieve(bank,start,duration,signal){
    const {left,right,at}=bytesFor(bank,start,duration),embedded=window.START_VOICES?.[bank+'@'+start];
    if(embedded)return fromBytes(Uint8Array.from(atob(embedded),ch=>ch.charCodeAt(0)),at);
    const backup=window.VOICE_BACKUP,size=backup?.size?.[bank];
    async function read(src,abort,isBackup=false){
      const response=await fetch(src,{headers:{Range:'bytes='+left+'-'+right},signal:abort,
        priority:'high',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('No recording');
      const bytes=new Uint8Array(await response.arrayBuffer());
      const expected=size&&Math.min(size,right+1)-left;
      if(response.status===200){
        if(size&&bytes.length!==size)throw Error('Incomplete bank');
        return fromBytes(bytes.subarray(left,right+1),at);
      }
      // Cross-origin Range responses do not always expose Content-Range.
      // The fallback URL is pinned to the exact file checked at build time.
      const header=response.headers.get('Content-Range');
      if(response.status!==206||(header?!header.startsWith('bytes '+left+'-'):!isBackup)
         ||(size&&bytes.length!==expected))throw Error('Unexpected recording range');
      return fromBytes(bytes,at);
    }
    if(!size||!Promise.any||signal?.aborted)return read(url(bank),signal);
    const ctrl=new AbortController();
    const cancel=()=>ctrl.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    let timer,go;
    const wait=new Promise(resolve=>{go=resolve;timer=setTimeout(resolve,navigator.connection?.saveData?2550:950);});
    const main=read(url(bank),ctrl.signal).catch(err=>{go();throw err;});
    const alternative=wait.then(()=>{
      if(ctrl.signal.aborted)throw Error('Already fetched');
      return read(backup.base+bank+'.mp3',ctrl.signal,true);
    });
    try{return await Promise.any([main,alternative]);}
    finally{
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
      cancel();go();
    }
  }
  async function slice(bank,start,duration,signal){
    const key=bank+'@'+start;
    if(parts.has(key))return parts.get(key);
    const raw=await retrieve(bank,start,duration,signal);
    return remember(parts,key,raw,40);
  }
  function wave(audio,offset,duration){
    const rate=audio.sampleRate,x=audio.getChannelData(0),a=Math.max(0,Math.floor((offset-.031)*rate));
    const b=Math.min(x.length,Math.ceil((offset+duration+.03)*rate)),pad=Math.round(.06*rate),n=b-a+pad*2;
    if(b-a<duration*rate*.95)throw Error('Incomplete audio');
    const bytes=new ArrayBuffer(44+n*2),v=new DataView(bytes);
    function str(pos,s){for(let i=0;i<s.length;i++)v.setUint8(pos+i,s.charCodeAt(i));}
    str(0,'RIFF');v.setUint32(4,36+2*n,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);
    v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);
    v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*2,true);
    for(let i=a;i<b;i++)v.setInt16(44+(i-a+pad)*2,Math.max(-32767,Math.min(32767,Math.round(x[i]*32767))),true);
    return {blob:new Blob([bytes],{type:'audio/wav'}),start:0,length:n/rate};
  }
  function context(){
    if(!decoder){
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)return null;
      try{decoder=new Ctx({sampleRate:22050});}catch{try{decoder=new Ctx();}catch{}}
    }
    return decoder;
  }
  async function line(clip){
    const [bank,start,duration]=clip,key=bank+'@'+start;
    if(ready.has(key))return ready.get(key);
    if(inFlight.has(key))return inFlight.get(key);
    const retrieveLine=(async()=>{
      let raw;
      for(const ms of [3400,6200]){
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
        try{raw=await slice(bank,start,duration,ctrl.signal);break;}
        catch(e){if(ms===6200)throw e;}
        finally{clearTimeout(timer);}
      }
      const ctx=context();
      if(ctx){
        try{
          const decoded=await ctx.decodeAudioData(await raw.blob.arrayBuffer());
          return remember(ready,key,wave(decoded,raw.start,duration),24);
        }catch{/* Older Safari may only decode the original MPEG stream. */}
      }
      return remember(ready,key,{...raw,start:Math.max(0,raw.start-.03),length:duration+.06},24);
    })();
    inFlight.set(key,retrieveLine);
    try{return await retrieveLine;}finally{inFlight.delete(key);}
  }
  function warm(key,hint){
    if(!online()||inFlight.size>=3||navigator.connection?.saveData)return;
    const clip=lookup(key,hint);if(clip)line(clip).catch(()=>{});
  }
  function speak(key,rate,clip,done){
    stopAudio();activeKey=key;
    const ticket=playId,alive=()=>ticket===playId;
    const finish=()=>{if(!alive())return;stopAudio();done?.();};
    function failed(){
      if(!alive())return;
      stopAudio();notify('这句语音暂时没能加载。请点重听再试一次。');
    }
    let usingSystem=false;
    function system(){
      if(!alive()||usingSystem)return;
      usingSystem=true;stop();
      if(player){player.onerror=player.onended=player.onplaying=null;player.pause();player=null;}
      const voices=window.speechSynthesis?.getVoices().filter(v=>/^ja(-|_)/i.test(v.lang))||[];
      const v=voices.find(v=>/Kyoko|Nanami|Haruka|O-Ren|Mizuki/iu.test(v.name))||voices[0];
      if(!v){failed();return;}
      const read=clip?.[3]||key;
      utter=new SpeechSynthesisUtterance(read);utter.lang='ja-JP';utter.voice=v;utter.rate=rate*.92;
      utter.onend=finish;utter.onerror=failed;showPlaying(true);speechSynthesis.speak(utter);
    }
    if(!clip){system();return;}
    const [bank,start,duration]=clip;
    const directStart=Math.max(0,start+(details(bank)[0]?0:delay)-.033);
    const ctx=online()?context():null;
    if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
    loading=ticket;
    prompt=setTimeout(()=>{if(alive()&&loading===ticket)notify('正在加载这句日语…');},1700);
    function begin(){
      if(!alive())return;
      clearTimeout(prompt);clearTimeout(watchdog);loading=0;showPlaying(true);
      const el=document.querySelector('.toast');
      if(el?.textContent==='正在加载这句日语…')el.hidden=true;
    }
    // Safari may require a user gesture for HTML audio after an async fetch.
    async function webAudio(part){
      if(!ctx||ctx.state!=='running'||!part){failed();return;}
      try{
        const buffer=await ctx.decodeAudioData(await part.blob.arrayBuffer());if(!alive())return;
        source=ctx.createBufferSource();source.buffer=buffer;source.playbackRate.value=rate;
        source.connect(ctx.destination);source.onended=finish;source.start(0,part.start,part.length);begin();
      }catch{failed();}
    }
    function launch(part){
      if(!alive())return;
      const offset=part?part.start:directStart,length=part?part.length:duration+.068;
      const src=part?(currentUrl=URL.createObjectURL(part.blob)):url(bank);
      const audio=new Audio();player=audio;audio.preload='auto';
      const live=()=>alive()&&player===audio;
      const watch=()=>{if(!live())return;if(audio.currentTime>=offset+length){finish();return;}raf=requestAnimationFrame(watch);};
      function unavailable(){
        if(!live())return;
        audio.onerror=audio.onended=audio.onplaying=null;audio.pause();player=null;clearTimeout(watchdog);
        if(part){if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null;}launch(null);}
        else system();
      }
      watchdog=setTimeout(unavailable,part?2500:5500);
      audio.onloadedmetadata=()=>{if(live()&&offset>0&&Math.abs(audio.currentTime-offset)>.025)audio.currentTime=offset;};
      audio.onplaying=()=>{if(!live())return;begin();cancelAnimationFrame(raf);watch();};
      audio.onended=finish;audio.onerror=unavailable;
      audio.src=src;audio.playbackRate=rate;audio.preservesPitch=true;
      if(offset>0)try{audio.currentTime=offset;}catch{}
      audio.play().catch(err=>{
        if(!live())return;
        if(err.name==='NotAllowedError'){
          clearTimeout(watchdog);
          if(part&&ctx?.state==='running')webAudio(part);
          else{stopAudio();notify('请点播放按钮收听。');}
        }else unavailable();
      });
    }
    if(!online()){launch(null);return;}
    const hit=ready.get(bank+'@'+start);
    if(hit)launch(hit);else line(clip).then(launch,()=>launch(null));
  }
  return {stop,speak,slice,warm,bytesFor};
})();
function voiceSlice(...args){return dialogueVoices.slice(...args);}
function warmVoice(key,hint){dialogueVoices.warm(key,hint);}
function playText(key,rate=1,bankHint,onComplete){
  if(!key)return;
  dialogueVoices.speak(key,rate,lookup(key,bankHint),onComplete);
}
