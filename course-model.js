// One ordered lesson uses the same textbook, word bank and scene recordings as the notebook.
window.CourseModel=(()=>{
  const stages=[
    ['words','第一组词'],['gate','词汇通行测'],['talk','第一段对话'],['grammar','读懂句子'],['write','用自己的话说'],
    ['words','第二组词'],['gate','词汇通行测'],['talk','第二段对话'],['grammar','读懂句子'],['write','用自己的话说'],
    ['exam','课末测验'],['review','收尾复习']
  ];
  const shuffle=items=>{
    const a=[...items];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  const bank=(name,id,key)=>({name,id,key});
  const media=(text,bank)=>({text,bank});
  const wordAudio=(id,w)=>media(w[1],bank('words',id,w[1]));
  const clipKey=(id,side,kind,i)=>'course-'+id+'-'+side+'-'+kind+'-'+i;
  function segment(id,side){
    const l=LESSONS[id-1],task=WORD_TASKS[id][side],unit=COURSE_UNITS[id][side];
    const focus=COURSE_UNITS[id].map(a=>a.focus[0]);
    const others=l.points.map((_,i)=>i).filter(i=>!focus.includes(i));
    const cut=Math.ceil(others.length/2);
    const points=[focus[side],...(side?others.slice(cut):others.slice(0,cut))];
    const turns=task.turns.map(t=>({jp:t.line.full,kana:t.phonetic.full,zh:t.zh,
      sound:media(t.line.full,bank('errands',id,t.clip)),term:t.word,surface:t.line.focus,termId:id}));
    unit.more.forEach(([jp,kana,zh],i)=>turns.push({jp,kana,zh,sound:media(jp,bank('course',id,clipKey(id,side,'line',i)))}));
    const models=unit.write.slice(2,4).map(([jp,kana,zh],i)=>({jp,kana,zh,sound:media(jp,bank('course',id,clipKey(id,side,'model',i)))}));
    return {id,side,unit,title:task.title,decision:task.decision,words:task.turns.map(t=>t.word),turns,points,models};
  }
  const clean=s=>String(s||'').normalize('NFKC').replace(/[\s。．.、，,！!？?「」『』]/gu,'').trim();
  const canon=s=>clean(s).replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const jpText=s=>clean(s).length>=2&&!/[□＿]/u.test(s)&&/[ぁ-ヿ]/u.test(s);
  const slotText=s=>/[\p{L}\p{N}]/u.test(s)&&!/[□＿]/u.test(s);
  let adjectiveForms;
  function needsAdjectiveStem(slot){
    adjectiveForms ||= [...new Set(Object.values(VOCAB).flat().filter(w=>w[3]==='い形容词').flatMap(w=>w.slice(0,2).map(canon)))];
    return adjectiveForms.some(form=>slot.endsWith(form));
  }
  function frameCheck(text,frame){
    const answer=canon(text),chunks=canon(frame).split('□');
    if(!jpText(text)||chunks.length<2)return {ok:false};
    // Match fixed phrases in order, keeping at least one meaningful character in each slot.
    const escape=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
    const match=new RegExp('^'+chunks.map(escape).join('(.+?)')+'$','u').exec(answer);
    if(match){
      for(const [i,slot] of match.slice(1).entries()){
        const tail=chunks[i+1]||'';
        if(/に□(?:ほしい|欲しい)/u.test(canon(frame))&&/^(?:ほしい|欲しい)/u.test(tail)&&!/[てで]$/u.test(slot))
          return {ok:false,tip:'希望朋友做某件事时，动词要用て形或で形。例如来る要说来てほしい。'};
        if(/^(ければ|くて|くない)/u.test(tail)&&needsAdjectiveStem(slot))
          return {ok:false,tip:'这里要先去掉い形容词词尾的い。例如弱い变成弱ければ。'};
      }
    }
    return {ok:!!match&&match.slice(1).every(slotText),missing:chunks.filter(Boolean).find(c=>!answer.includes(c))||''};
  }
  function sampleSlots(text,frame){
    const cleanFrame=clean(frame),escape=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
    const captures=new RegExp('^'+cleanFrame.split('□').map(escape).join('(.+?)')+'$','u').exec(clean(text));
    return captures?captures.slice(1):[];
  }
  function score(answers){
    const right=answers.filter(v=>v===true).length,total=answers.length;
    return {right,total,percent:total?Math.round(100*right/total):0,
      passed:total>0&&answers.every(v=>typeof v==='boolean')&&right*100>=80*total};
  }
  function wordQuestion(id,side,w,mode,pool,tag){
    const k=JSON.stringify([w[0],w[1]]),item={origin:id,w:w.slice(0,3)};
    const base={id:tag+'-'+side+'-'+mode+'-'+k,concept:'w-'+k,word:item,topic:'词汇回想',
      explain:w[0]+'（'+w[1]+'）表示「'+w[2]+'」。',feedbackAudio:wordAudio(id,w)};
    if(mode==='type')return {...base,kind:'type',prompt:'把「'+w[2]+'」写成学过的日语。',solution:w[0],forms:w.slice(0,2),reading:w[1]};
    const choices=[w[2]],forms=new Set([w[0]]),sounds=new Set([canon(w[1])]);
    for(const other of [...shuffle(pool),...VOCAB[id]]){
      if(forms.has(other[0])||sounds.has(canon(other[1]))||choices.includes(other[2]))continue;
      forms.add(other[0]);sounds.add(canon(other[1]));choices.push(other[2]);if(choices.length===3)break;
    }
    return {...base,kind:'choice',topic:'听词辨义',prompt:'听发音，选出意思。',solution:w[2],choices:shuffle(choices),audio:wordAudio(id,w)};
  }
  function choice(id,topic,row,audio){
    return {id,concept:id,kind:'choice',topic,prompt:row[0],solution:row[1],choices:shuffle(row.slice(1,4)),explain:row[4],audio};
  }
  function quiz(id,kind){
    const sides=[segment(id,0),segment(id,1)],all=sides.flatMap(s=>s.words);
    if(kind!=='exam'){
      const side=kind==='gateB'?1:0,group=sides[side].words;
      return shuffle([...group.map(w=>wordQuestion(id,side,w,'type',group,'gate')),
        ...shuffle(group).slice(0,2).map(w=>wordQuestion(id,side,w,'listen',group,'gate'))]);
    }
    const questions=[];
    for(const s of sides){
      const selected=shuffle(s.words),tag='final-'+s.side;
      questions.push(wordQuestion(id,s.side,selected[0],'listen',all,tag),wordQuestion(id,s.side,selected[1],'type',all,tag));
      questions.push({...choice(tag+'-scene','对话理解',s.decision),playlist:s.turns.slice(0,3).map(t=>t.sound)});
      questions.push(choice(tag+'-grammar','语法应用',s.unit.check));
    }
    const s=sides[1],old=s.unit.back;
    const oldWord=VOCAB[old[0]].find(w=>w[0]===old[4]);
    questions.push({...wordQuestion(old[0],1,oldWord,'type',all,'revisit'),topic:old[0]===id?'前半课的词':'第 '+old[0]+' 课的词'});
    const t=s.turns[old[2]],translations=[...new Set(s.turns.map(x=>x.zh))].filter(z=>z!==t.zh);
    const p=LESSONS[old[0]-1].points[old[1]];
    questions.push(choice('revisit-line','听懂旧句型',['听这一句，选出说话人的意思。',t.zh,...shuffle(translations).slice(0,2),
      '「'+old[3]+'」用到了「'+p[0]+'」。'+t.zh],t.sound));
    return shuffle(questions);
  }
  function defaultReview(id){
    return [0,1].map(side=>{
      const s=segment(id,side);
      return wordQuestion(id,side,s.words[0],'type',s.words,'review');
    });
  }
  function kanaTiles(reading){
    const chars=Array.from(String(reading).normalize('NFKC'));
    return shuffle([...chars,...shuffle(Array.from('あおいかくきけこさしすせそたちつてとなにのまみりれんー').filter(c=>!chars.includes(c))).slice(0,2)]);
  }
  return {stages,segment,quiz,wordQuestion,choice,defaultReview,score,frameCheck,sampleSlots,jpText,shuffle,kanaTiles,wordAudio,clipKey};
})();
