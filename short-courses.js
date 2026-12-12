// The map and the textbook still use 48 places. A short lesson owns its
// cursor, drafts, assessments and voluntary extra conversation independently.
window.ShortCourses=(()=>{
  const M=CourseModel,count=96;
  const stages=[['words','认识三个词'],['gate','听词与拼写'],['talk','情景对话'],['grammar','拆解一句话'],
    ['write','自己造句'],['exam','课末小测'],['review','收尾复习']];
  const locate=n=>Number.isInteger(n)&&n>0&&n<=count?{id:Math.ceil(n/2),side:(n-1)%2}:null;
  const number=(id,side)=>2*id-1+side;
  const fresh=()=>({started:false,stage:0,steps:{},errors:{}});
  function upgrade(state){
    if(state.shortCourse?.version===1)return state.shortCourse;
    const book={version:1,lessons:{},here:{},finished:{},recalls:{}};
    for(let id=1;id<=48;id++){
      const c=state.guidedLessons?.[id],done=state.done?.includes(id);
      if(!c&&!done)continue;
      const stage=(c?.started||!done)?(Number(c?.stage)||0):12;
      book.here[id]=number(id,stage>=5?1:0);
      for(const side of [0,1]){
        const n=number(id,side),offset=side*5;
        if(stage<offset)continue;
        const r=book.lessons[n]=fresh(),steps=c?.steps||{};
        r.started=Boolean(c?.started||stage>offset||done);
        // A completed A segment has already met all old requirements for A.
        const finished=stage===12||(!side&&stage>=5);
        r.stage=finished?stages.length:stage-offset;
        r.extra=!!c?.extra;
        if(finished)book.finished[n]=true;
        for(let k=0;k<5;k++){
          const s=steps[offset+k];if(!s)continue;
          if(k===2){r.longTalk=s;if(stage===offset+2&&(s.pos||s.replies||s.replyDrafts))r.chat=true;}
          else r.steps[k]=s;
        }
        // Preserve an in-flight combined final (including its actual answers)
        // and keep old writings in their own lesson even when the user replays.
        if(side){
          if(steps[10])r.steps[5]=steps[10];
          if(steps[11])r.steps[6]=steps[11];
        }
        if(!finished)r.errors={...(c?.errors||{})};
        if(finished||stage>offset+2)r.legacyTalk=true;
      }
    }
    return state.shortCourse=book;
  }
  const current=(state,id=state.lesson)=>upgrade(state).here[id]||number(id,0);
  function record(state,n=current(state)){
    if(!locate(n))return;
    return upgrade(state).lessons[n]||=fresh();
  }
  const completed=(state,chapter)=>Object.keys(upgrade(state).finished)
    .filter(n=>!chapter||Math.ceil(n/8)===chapter).length;
  function finish(state,n){
    const pos=locate(n);if(!pos)return false;
    const book=upgrade(state),r=record(state,n),first=!book.finished[n];
    r.stage=stages.length;r.started=true;r.chat=false;book.finished[n]=true;
    if(book.finished[number(pos.id,0)]&&book.finished[number(pos.id,1)]&&!state.done.includes(pos.id))state.done.push(pos.id);
    return first;
  }
  function choose(state,n){
    const pos=locate(n);if(!pos)return;
    const book=upgrade(state);state.lesson=pos.id;book.here[pos.id]=n;
    if(state.storyJourneys?.[pos.id])state.storyJourneys[pos.id].active=false;
    const c=record(state,n);c.extra=false;
    return c;
  }
  function segment(n){
    const {id,side}=locate(n),s=SHORT_STORIES[n],long=M.segment(id,side);
    const turns=s.turns.map((t,i)=>({...t,sound:{text:t.jp,bank:{name:'short',id,key:'short-'+n+'-'+i}}}));
    const unit={...long.unit,back:null,focus:[long.points[0],s.line,s.focus]};
    const prompt={...s.prompt,sound:{text:s.prompt.jp,bank:{name:'short',id,key:'short-'+n+'-ask'}}};
    return {...long,...s,n,turns,prompt,unit,long};
  }
  // Split every textbook list in two. Put the words actually used in
  // each short exchange first, then balance the remaining words in book order.
  const packs=new Map();
  function pack(n){
    const {id,side}=locate(n);
    if(!packs.has(id)){
      const groups=[segment(id*2-1),segment(id*2)];
      const assigned=groups.map(s=>s.words.map(w=>VOCAB[id].find(v=>v[0]===w[0]&&v[1]===w[1])));
      const shared=assigned.flat(),max=Math.ceil(VOCAB[id].length/2);
      const rank=(w,s)=>{
        const term=w[0].replace(/(?:します|ます)$/u,'');
        if(!term||term.length<2)return 0;
        const has=turns=>turns.some(t=>t.jp.includes(term));
        return has(s.turns)?3:has(s.long.turns)?2:has(s.models)?1:0;
      };
      const pairs=VOCAB[id].filter(w=>!shared.includes(w)).map(w=>({w,rank:groups.map(s=>rank(w,s))}));
      pairs.sort((a,b)=>Math.abs(b.rank[0]-b.rank[1])-Math.abs(a.rank[0]-a.rank[1]));
      for(const {w,rank:[a,b]} of pairs){
        let i=a>b?0:b>a?1:Number(assigned[0].length>assigned[1].length);
        if(assigned[i].length>=max)i=1-i;
        assigned[i].push(w);
      }
      packs.set(id,assigned);
    }
    return packs.get(id)[side];
  }
  function gate(n){
    const {id,side,words}=segment(n);
    return M.shuffle([...words.map(w=>M.wordQuestion(id,side,w,'listen',words,'door'+n)),
      ...M.shuffle(words).slice(0,2).map(w=>M.wordQuestion(id,side,w,'type',words,'door'+n))]);
  }
  function exam(n){
    const s=segment(n),back=s.long.unit.back;
    const q=M.choice('short-listen-'+n,'听懂任务',s.check,s.turns[s.clue].sound);
    const g=M.choice('short-grammar-'+n,'语法应用',s.unit.check);
    // Use the first dialogue for another three-line inference, or reuse an
    // earlier expression in the longer conversation without assigning it all.
    let cross;
    if(back){
      const t=s.long.turns[back[2]],other=[...new Set(s.long.turns.map(t=>t.zh))].filter(x=>x!==t.zh);
      cross=M.choice('short-back-'+n,'旧句型听辨',['再听一句，哪项最符合原意？',t.zh,...M.shuffle(other).slice(0,2),
        '听「'+back[3]+'」。'+t.jp+'　'+t.zh],t.sound);
    }else cross={...M.choice('short-long-'+n,'听懂来访者',s.long.decision),playlist:s.long.turns.slice(0,3).map(t=>t.sound)};
    return [q,g,cross];
  }
  function review(n,errors,state){
    // One current retrieval, followed by a genuinely studied earlier word.
    // Rotate the latter across lessons, preferring weak or seldom revisited terms.
    const s=segment(n),book=upgrade(state);
    const missed=Object.values(errors||{}).filter(e=>e.question).sort((a,b)=>b.misses-a.misses);
    const first=missed[0]?.question||M.wordQuestion(s.id,s.side,M.shuffle(s.words)[0],'type',s.words,'now'+n);
    const choices=[];
    for(const [prev,r] of Object.entries(book.lessons)){
      if(+prev>=n||r.stage<2)continue;
      const {id,side}=locate(+prev);
      M.segment(id,side).words.forEach((w,i)=>{
        const key=prev+'.'+i;
        if(first.word?.w[0]===w[0]||s.words.some(v=>v[0]===w[0]))return;
        const memory=window.wordMemory?.identify?state.vocabLearning?.records?.[wordMemory.identify(w)]:null;
        choices.push({id,side,prev,w,key,score:(book.recalls[key]||0)*10+(memory?.status==='weak'?-4:0)+(n-1===+prev?-2:0)+Math.random()});
      });
    }
    const old=choices.sort((a,b)=>a.score-b.score)[0];
    if(old){
      const second=M.wordQuestion(old.id,old.side,old.w,'listen',s.words,'again'+n);
      second.topic='第 '+old.prev+' 课的词';second.recall=old.key;
      return [first,second];
    }
    return [first,missed[1]?.question||M.wordQuestion(s.id,s.side,M.shuffle(s.words).find(w=>w[0]!==first.word?.w[0]),'listen',s.words,'again'+n)];
  }
  return {count,stages,locate,number,upgrade,current,record,completed,choose,finish,segment,pack,gate,exam,review};
})();
