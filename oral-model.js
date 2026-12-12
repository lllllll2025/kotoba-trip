// Use the lesson and row to preserve homographs and separate textbook senses in old saves.
window.OralLex=(()=>{
  const fold=s=>String(s||'').normalize('NFKC').replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const identity=w=>JSON.stringify([w[0],fold(w[1])]);
  const records=new Map(),byForm=new Map();
  function add(id,index,w,extra=false){
    const key=(extra?'x':'w')+id+'-'+index,item={id,index,w,key,extra};
    records.set(key,item);
    const form=identity(w);
    if(!byForm.has(form))byForm.set(form,[]);
    byForm.get(form).push(item);
  }
  for(const [id,rows] of Object.entries(VOCAB))rows.forEach((w,i)=>add(+id,i,w));
  const extras=new Map();
  for(const l of LESSONS)for(const w of l.words){
    const key=identity(w);
    if(!byForm.has(key)&&!extras.has(key)){
      extras.set(key,w);
      add(l.id,extras.size,w,true);
    }
  }
  function resolve(w,id){
    if(!Array.isArray(w))return null;
    const found=byForm.get(identity(w))||[];
    return found.find(e=>e.id===id&&e.w[2]===w[2])||found.find(e=>e.w[2]===w[2])||found.find(e=>e.id===id)||found[0];
  }
  const cache=new Map(),authored=new WeakSet();
  function cases(item){
    if(cache.has(item.key))return cache.get(item.key);
    const lessonDialogue=window.OralDialogues?.(item.w,item.id);
    if(lessonDialogue){
      lessonDialogue.forEach(row=>authored.add(row));
      cache.set(item.key,lessonDialogue);
      return lessonDialogue;
    }
    if(!window.OralNouns&&window.START_PRACTICE)return window.START_PRACTICE[item.key]||[];
    let rows=window.ORAL_EXTRA_CASES?.[item.w[0]]||[];
    if(rows.length){cache.set(item.key,rows);return rows;}
    if(item.extra){
      for(const source of [window.OralVerbs,window.OralNouns]){
        rows=source?.extra?.(item.w,item.id)||[];
        if(rows.length){cache.set(item.key,rows);return rows;}
      }
      if(!rows.length&&window.TravelRecall?.sample){
        const refs=(TRAVEL_SAMPLES[identity(item.w)]||[]).filter(r=>r[0]<=Math.max(item.id,typeof state==='undefined'?0:state.lesson)).slice(0,5);
        return refs.map(ref=>{
          const sample=TravelRecall.sample(ref);
          return {scene:['把刚听见的原话转告同伴','聞いた言葉を仲間に伝える'],ask:['何と言っていましたか。','刚才对方说了什么？'],say:[sample.jp,sample.zh],original:sample.bank};
        });
      }
    }else{
      for(const source of [window.OralVerbs,window.OralNouns,window.OralExpressions]){
        if(!source)continue;
        rows=source.cases(item.w,item.id)||[];
        if(rows.length)break;
      }
    }
    if(rows.length)cache.set(item.key,rows);
    return rows;
  }
  // Stable bank assignments avoid one large download when a single voice is played.
  function sound(item,row,role){
    const text=row[role][0];
    if(role==='say'&&row.original)return {text,bank:row.original};
    let spoken=row[role][2]||text;
    if(!row[role][2]){
      const [head,kana]=item.w;
      if((item.w[3]==='专有名词'||['方','明日','昨日','一日','何日','何人','生','市場','人気','十分','私','家','間'].includes(head))&&head.length&&spoken.includes(head)){
        const pieces=OralLex.segmenter?.segment(spoken);
        if(pieces)spoken=Array.from(pieces,part=>part.segment===head?kana:part.segment).join('');
      }
      spoken=spoken.replaceAll('美咲','みさき').replaceAll('小野さん','おのさん').replaceAll('李さん','りさん');
    }
    const pronKey=item.w[3]==='专有名词'||['方','明日','昨日','一日','何日','何人','生','市場','人気','十分','私','家','間'].includes(item.w[0]);
    const signature=role+'|'+(row[role][2]||text)+(pronKey&&text.includes(item.w[0])?'|'+item.w[1]:'');
    let hash=2166136261;
    for(const c of signature)hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
    const guide=role==='echo'||authored.has(row);
    return {text,spoken,bank:{name:guide?'oralguide':'oral',id:guide?hash%4:hash%80,key:hash.toString(36)}};
  }
  const echo=(item,index)=>window.OralEchoes?.[item.w[0]]?.[index];
  return {echo,get:key=>records.get(key),all:()=>records.values(),resolve,cases,sound,identity,
    segmenter:typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null};
})();
