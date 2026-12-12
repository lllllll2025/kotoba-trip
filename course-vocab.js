// Only entries with a bundled recording are offered for listening and saving.
window.CourseVocab=(()=>{
  const normal=s=>String(s).normalize('NFKC');
  const kana=s=>normal(s).replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const segmenter=typeof Intl!=='undefined'&&typeof Intl.Segmenter==='function'
    ?new Intl.Segmenter('ja',{granularity:'word'}):null;
  let catalog;
  function recorded(w,id,bank){
    const banks={words:window.AUDIO_WORDS,scene:window.AUDIO_SCENE,gloss:window.AUDIO_GLOSS};
    return w?.[0]&&w[1]&&w[2]&&Object.hasOwn(banks[bank]?.[id]||{},w[1]);
  }
  function forms(spelling,pos,head){
    const out=[spelling];
    if(pos==='い形容词'&&spelling.endsWith('い')&&!['いい','よい'].includes(head)){
      const stem=spelling.slice(0,-1);
      return [...out,...['かった','くない','くなかった','くて','ければ'].map(end=>stem+end)];
    }
    if(!['一类动词','二类动词','三类动词','动 2'].includes(pos)||!spelling.endsWith('ます'))return out;
    const base=spelling.slice(0,-2);
    for(const ending of ['ました','ません','ませんでした','ましょう','たい','たくない'])out.push(base+ending);
    let plain,te,ta,negative;
    if(pos==='三类动词'){
      if(head.endsWith('来ます')){
        const prefix=base.slice(0,-1);
        const suffixes=base.endsWith('来')?['来る','来て','来た','来ない']:['くる','きて','きた','こない'];
        [plain,te,ta,negative]=suffixes.map(end=>prefix+end);
      }else if(base.endsWith('し')){
        [plain,te,ta,negative]=['する','して','した','しない'].map(end=>base.slice(0,-1)+end);
      }
    }else if(pos!=='一类动词'){
      [plain,te,ta,negative]=['る','て','た','ない'].map(end=>base+end);
    }else{
      if(/(?:くださ|いらっしゃ|おっしゃ|なさ)います$/u.test(head))return out;
      const endings={い:['う','って','った','わ'],き:['く','いて','いた','か'],ぎ:['ぐ','いで','いだ','が'],
        し:['す','して','した','さ'],ち:['つ','って','った','た'],に:['ぬ','んで','んだ','な'],び:['ぶ','んで','んだ','ば'],
        み:['む','んで','んだ','ま'],り:['る','って','った','ら']};
      const suffix=endings[base.slice(-1)];if(!suffix)return out;
      const stem=base.slice(0,-1),iku=head.endsWith('行きます');
      [plain,te,ta,negative]=[suffix[0],iku?'って':suffix[1],iku?'った':suffix[2],suffix[3]+'ない'].map(end=>stem+end);
    }
    if(plain)out.push(plain,te,ta,negative,negative.slice(0,-1)+'かった');
    return out;
  }
  function dictionary(){
    if(catalog)return catalog;
    const lookup=new Map(),original=new Map();let longest=0;
    function add(word,id,bank,pos){
      if(!recorded(word,id,bank)||pos==='接辞'||pos==='量词'||/[～〜~□]/u.test(word[0]))return;
      // Standalone kana of one character also occur as particles and verb endings.
      if(/^[ぁ-ヿ]$/u.test(word[0])||/^[0-9０-９一二三四五六七八九十百千]+$/u.test(word[0]))return;
      const w=word.slice(0,3);
      if(w[0]==='気をつけます')pos='二类动词';
      const texts=forms(w[0],pos,w[0]),readings=forms(w[1],pos,w[0]);
      const aliases={'わたし':'私','わたしたち':'私たち','いっしょに':'一緒に','かばん':'鞄','かぎ':'鍵'};
      if(aliases[w[0]]){texts.push(aliases[w[0]]);readings.push(w[1]);}
      if(['孫','客','子供','子ども'].includes(w[0])){
        texts.push('お'+w[0]+'さん');readings.push('お'+w[1]+'さん');
      }
      texts.forEach((form,i)=>{
        if(!readings[i])return;
        const key=normal(form),row={word:w,id,bank,spoken:kana(readings[i]),base:i===0};
        if(!lookup.has(key))lookup.set(key,[]);
        lookup.get(key).push(row);longest=Math.max(longest,key.length);
      });
    }
    for(const l of LESSONS){
      for(const w of VOCAB[l.id])add(w,l.id,'words',w[3]);
      for(const w of l.words)add(w,l.id,'scene','');
      l.dialogue.forEach((r,i)=>{
        const line=window.LINE_GLOSS?.[l.id]?.[i];
        if(!line)return;
        // These two standalone glossary entries keep the same sense across scenes.
        for(const w of line)if(w[0]==='美咲'||w[0]==='一度')add(w,l.id,'gloss','');
        const key=r[1]+'|'+kana(r[2]);
        if(!original.has(key))original.set(key,[]);
        original.get(key).push({id:l.id,line,zh:r[3]});
      });
    }
    return catalog={lookup,original,longest};
  }
  function fallbackBoundary(before,after){
    if(!before||!after)return true;
    if(/[\p{P}\p{Z}]/u.test(before)||/[\p{P}\p{Z}]/u.test(after))return true;
    const script=c=>/\p{Script=Han}/u.test(c)?'han':/[ァ-ヿー]/u.test(c)?'katakana':/[ぁ-ゖ]/u.test(c)?'hiragana':'other';
    return script(before)!==script(after);
  }
  function boundaries(text){
    if(!segmenter){
      const edges=new Set([0,text.length]);
      for(let i=1;i<text.length;i++)if(fallbackBoundary(text[i-1],text[i]))edges.add(i);
      // Fixed endings and a few complete polite expressions are safe landmarks in all-kana clauses.
      for(const m of text.matchAll(/(?:です(?:か|ね|よ)?|どうですか|こちらです|もちろんです)(?=$|[。！？、])/gu)){
        edges.add(m.index);edges.add(m.index+m[0].length);
        const copula=m[0].indexOf('です');if(copula>=0){edges.add(m.index+copula);edges.add(m.index+copula+2);}
      }
      return [...edges].sort((a,b)=>a-b);
    }
    return [...Array.from(segmenter.segment(text),part=>part.index),text.length];
  }
  function speaksHere(row,text,reading,start,end){
    // Literal kana adjoining this surface anchor the reading in the author's sentence.
    const left=kana(text.slice(0,start).match(/[ぁ-ヿー]{1,4}$/u)?.[0]||'');
    const right=kana(text.slice(end).match(/^[ぁ-ヿー]{1,4}/u)?.[0]||'');
    return reading.includes(left+row.spoken+right);
  }
  function sense(row,text,start,end,zh){
    const head=row.word[0],meaning=row.word[2],before=text.slice(0,start),after=text.slice(end);
    if(head==='します')return false;
    if(['そうです','でも'].includes(head)&&before&&!/[。！？、「」]$/u.test(before))return false;
    if(head==='こと'&&/^が(?:でき|あり|ない)/u.test(after))return false;
    if(head==='あります'&&/ことが$/u.test(before))return false;
    if(['気','つけます'].includes(head)&&(after.startsWith('をつけ')||before.endsWith('気を')))return false;
    if(head==='日'&&after.startsWith('なた'))return false;
    if(head==='そば'){
      if(/荞麦|蕎麥/u.test(zh))return /荞麦/u.test(meaning);
      if(before.endsWith('の')||/[旁边侧畔]|附近/u.test(zh))return /旁|边/u.test(meaning);
      return false;
    }
    if(head==='ずっと'){
      if(/一直|始终|从那|不断/u.test(zh))return /一直|始终/u.test(meaning);
      if(/多了|得多|相比/u.test(zh))return /得多/u.test(meaning);
      return false;
    }
    if(head==='いただきます'){
      return /开动|我吃了|开始吃/u.test(zh)?/开始吃/u.test(meaning):/自谦/u.test(meaning);
    }
    if(['います','あります','みます','見ます','おきます','しまいます','行きます','来ます','くれます','もらいます','あげます'].includes(head)&&/[てで]$/u.test(before))return false;
    // Counters, suffixes and grammatical endings can have the same spelling as a noun.
    if(/^[一-龯]$/u.test(head)&&/[0-9０-９一二三四五六七八九十百千]$/u.test(before))return false;
    return true;
  }
  function wordInContext(row,text,start,end,zh){
    const w=row.word,before=text.slice(0,start),after=text.slice(end);let gloss;
    if(w[0]==='ください'&&!before.endsWith('を'))gloss='请……（礼貌地请求）';
    if(w[0]==='こちら'&&/这位/u.test(zh))gloss='这位（介绍身边的人）';
    if(w[0]==='よく'&&/很清楚|很容易|清晰|仔细|清楚地/u.test(zh))gloss='清楚地；充分地';
    if(w[0]==='もう'&&/^(?:少し|一|ひと|二|ふた)/u.test(after))gloss='再，还要';
    if(w[0]==='木')gloss=/树下|树旁|树名|棵树/u.test(zh)?'树':/木头|木材|木雕|木料/u.test(zh)?'木头，木材':'树；木材';
    if(w[0]==='日'&&after.startsWith('が差'))gloss='太阳，日光';
    if(w[0]==='日'&&after.startsWith('が長'))gloss='白天，白昼';
    return gloss?[w[0],w[1],gloss]:w;
  }
  function preference(row,id){
    return (row.base?0:1000)+(row.id===id?0:row.id<id?10+id-row.id:100+row.id-id)+(row.bank==='words'?0:.1);
  }
  function entries(seg,index){
    const turn=seg?.turns?.[index];
    if(!turn?.jp||!turn.kana)return [];
    const text=turn.jp,reading=kana(turn.kana),dict=dictionary(),matches=[];
    function take(w,id,bank,surface,at){
      if(!surface||at<0||!recorded(w,id,bank))return;
      const end=at+surface.length;
      if(matches.some(m=>m.start<end&&m.start+m.surface.length>at))return;
      matches.push({word:w.slice(0,3),id,bank,surface,start:at});
    }
    // In a short lesson the three taught readings take precedence over the
    // browser's word boundaries, which split some compounds and verb endings.
    if(seg.n&&seg.words){
      for(const w of seg.words){
        const spellings=forms(w[0],w[3],w[0]),readings=forms(w[1],w[3],w[0]);
        const idx=spellings.findIndex((v,k)=>text.includes(v)&&readings[k]&&reading.includes(kana(readings[k])));
        if(idx!==-1)take(w,seg.id,'words',spellings[idx],text.indexOf(spellings[idx]));
      }
    }
    if(turn.term)take(turn.term,turn.termId||seg.id,'words',turn.surface,text.indexOf(turn.surface));
    const back=seg.unit?.back;
    if(back&&back[5]===index){
      const candidates=VOCAB[back[0]].filter(w=>w[0]===back[4]);
      const w=candidates.length===1?candidates[0]:candidates.find(w=>reading.includes(kana(w[1])));
      if(w)take(w,back[0],'words',back[6],text.indexOf(back[6]));
    }
    // Context-specific chunks from the original story only transfer with their original sentence.
    const old=dict.original.get(text+'|'+reading)?.find(s=>s.zh===turn.zh);
    if(old){
      let offset=0;
      for(const w of old.line){
        const at=text.indexOf(w[0],offset);if(at<0)continue;
        take(w,old.id,'gloss',w[0],at);offset=at+w[0].length;
      }
    }
    const edges=boundaries(text);
    for(let a=0;a<edges.length-1;a++){
      const start=edges[a];
      if(/[\p{P}\p{Z}]/u.test(text[start]))continue;
      const possible=[];
      for(let b=a+1;b<edges.length;b++){
        const end=edges[b],form=text.slice(start,end);
        if(form.length>dict.longest+2)break;
        const rows=dict.lookup.get(normal(form));if(!rows)continue;
        const found=rows.filter(row=>speaksHere(row,text,reading,start,end)&&sense(row,text,start,end,turn.zh));
        if(!found.length||new Set(found.map(row=>row.spoken)).size!==1)continue;
        found.sort((x,y)=>preference(x,seg.id)-preference(y,seg.id));
        possible.push({row:found[0],form});
      }
      if(possible.length){
        const {row,form}=possible[possible.length-1];
        take(wordInContext(row,text,start,start+form.length,turn.zh),row.id,row.bank,form,start);
      }
    }
    matches.sort((x,y)=>x.start-y.start);
    const seen=new Set();
    return matches.filter(e=>{
      const key=e.word[0]+'|'+kana(e.word[1])+'|'+e.word[2];
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
  }
  return {entries};
})();
