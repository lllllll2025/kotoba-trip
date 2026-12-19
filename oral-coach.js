// One speaking turn at a time. Only the learner's self-reported spoken attempt advances a context.
window.OralCoach=(()=>{
  const T=(zh,ja)=>Immersion.pair(zh,ja,2);
  const storyText=(pair)=>Immersion.html(pair[0],pair[1],2);
  const data=()=>state.oralPractice||={tick:0,turns:0,words:{},stops:{}};
  const day=()=>SpacedWords.calendarDay();
  const button=(op,zh,ja,cls='btn',glyph='')=>'<button type="button" class="'+cls+'" data-oral="'+op+'">'+(glyph?icon(glyph,15):'')+E(T(zh,ja))+'</button>';
  function enroll(w,id){
    const item=OralLex.resolve(w,id);
    if(!item||!OralLex.cases(item).length)return null;
    const d=data();
    if(!d.words[item.key]){
      d.words[item.key]={origin:id,contexts:0,spoken:0,independent:0,last:0,due:d.tick,retry:false};
    }
    return item;
  }
  function recoverKnown(lesson){
    for(const e of Object.values(state.immersion?.learned||{}))if(e.id<=lesson)enroll(e.w,e.id);
    for(const e of Object.values(state.vocabLearning?.records||{}))if(e.id<=lesson&&e.status&&e.status!=='new')enroll(e.w,e.id);
    for(const [n,r] of Object.entries(state.shortCourse?.lessons||{})){
      const {id,side}=ShortCourses.locate(+n);
      if(id<=lesson&&r.stage>=2)for(const row of WORD_TASKS[id][side].turns)enroll(row.word,id);
    }
    for(const [id,c] of Object.entries(state.guidedLessons||{})){
      if(+id>lesson)continue;
      for(const side of [0,1])if(c.stage>=(side?7:2))for(const row of WORD_TASKS[id][side].turns)enroll(row.word,+id);
    }
  }
  function count(bits){let n=0;while(bits){n+=bits&1;bits>>=1;}return n;}
  function fresh(id,heard=[]){
    if(!window.TRAVEL_SAMPLES)return null;
    const d=data(),known=d.words;
    const inScene=new Set(heard.map(w=>OralLex.identity(w)));
    const nounTurn=(d.newWords||0)%2===0;
    const candidates=VOCAB[id].map(w=>OralLex.resolve(w,id)).filter(e=>e&&!known[e.key]);
    const rank=e=>{
      const identity=OralLex.identity(e.w),pos=e.w[3]||'';
      const oldLines=(TRAVEL_SAMPLES[identity]||[]).length;
      return (inScene.has(identity)?100:0)+(/动词|动 2/u.test(pos)?nounTurn?5:20:/名词/u.test(pos)?nounTurn?20:5:0)+Math.max(0,5-oldLines);
    };
    candidates.sort((a,b)=>rank(b)-rank(a)||a.index-b.index);
    return candidates[0];
  }
  function introduce(id,heard=[]){
    const item=fresh(id,heard);if(!item)return null;
    const d=data();
    d.newWords=(d.newWords||0)+1;d.lastNewSuccess=d.successes||0;
    return enroll(item.w,id);
  }
  function choose(id,preferOld,heard=[]){
    recoverKnown(id);
    const d=data(),all=Object.entries(d.words).filter(([k,v])=>v.origin<=id&&OralLex.get(k));
    if(!all.length)return null;
    const eligible=all.filter(([key,v])=>v.due<=d.tick||v.dayDue<=day());
    let pool=eligible.length?eligible:all;
    const echo=new Set(heard.map(w=>OralLex.resolve(w,id)?.key).filter(Boolean));
    const current=pool.filter(([key,v])=>echo.has(key)&&(!preferOld||v.origin<id));
    if(current.length&&(d.turns%3!==2||!preferOld))pool=current;
    const mixed=pool.filter(([,v])=>preferOld?v.origin<id:v.origin===id);
    if(mixed.length)pool=mixed;
    if(preferOld&&pool.every(([,v])=>v.origin<id)){
      const origins=[...new Set(pool.map(([,v])=>v.origin))];
      const visits=d.originLast||{};
      origins.sort((a,b)=>(visits[a]||0)-(visits[b]||0)||b-a);
      const from=d.turns%3===0&&origins.includes(id-1)?id-1:origins[0];
      pool=pool.filter(([,v])=>v.origin===from);
    }
    if(d.turns%3!==0){
      const unfinished=pool.filter(([,v])=>v.retry||v.spoken&&count(v.contexts)<5);
      if(unfinished.length)pool=unfinished;
    }
    const spaced=pool.filter(([key])=>key!==d.lastKey);
    if(spaced.length)pool=spaced;
    const rank=([key,v])=>{
      const weak=wordMemory.status(OralLex.get(key).w)==='weak';
      const overdue=Math.max(0,d.tick-v.due);
      return overdue+(weak?3:0)+(v.retry?4:0)+(v.dayDue<=day()?4:0)+(v.contexts===0?1:0);
    };
    pool.sort((a,b)=>rank(b)-rank(a)||a[1].last-b[1].last||a[1].spoken-b[1].spoken);
    return OralLex.get(pool[0][0]);
  }
  function saved(owner){
    const d=data();
    return d.pending?.owner===owner?d.pending:d.parked?.[owner];
  }
  function practice(item,back,slot,desiredIndex,inline=''){
    if(!item)return false;
    const rows=OralLex.cases(item);
    if(!rows.length)return false;
    const d=data(),history=d.words[item.key],owner=slot||'manual';
    const finished=()=>{if(slot)d.stops[slot]=true;if(d.pending?.owner===owner)delete d.pending;delete d.parked?.[owner];save();if(modal.open)closeModal();back?.();};
    if(d.pending&&d.pending.owner!==owner)(d.parked||={})[d.pending.owner]=d.pending;
    let run=saved(owner);
    if(run){d.pending=run;delete d.parked?.[owner];}
    if(!run||run.owner!==owner||run.key!==item.key){
      const next=rows.findIndex((_,i)=>!(history.contexts&(1<<i)));
      run={key:item.key,owner,index:desiredIndex??(history.retry&&Number.isInteger(history.retryIndex)?history.retryIndex:next<0?(history.spoken%rows.length):next),revealed:false,said:false,scored:false};
      d.pending=run;
    }
    const row=rows[run.index],echo=OralLex.echo(item,run.index);
    const voice=(role,rate=1)=>{const sound=OralLex.sound(item,role==='echo'?{echo}:row,role);playText(sound.text,rate,sound.bank);
      if(role==='ask'&&state.auto&&window.warmVoice){const answer=OralLex.sound(item,row,'say');warmVoice(answer.text,answer.bank);}
    };
    const html=(zh,ja)=>Immersion.html(zh,ja,2);
    function guided(){
      const hasEcho=run.scored&&run.grade!=='again'&&echo;
      const shown=hasEcho?echo:run.revealed?row.say:row.ask;
      const label=hasEcho?T('对方接着说','相手の返事'):run.scored?T('记住这句','この文を覚えよう'):
        run.revealed?T('听示范，跟着说','例を聞いてまねしよう'):T('轮到你接话','返事をしよう');
      const action=hasEcho?'echo':run.revealed?'model':'question';
      const sound=button(action,'重听','もう一度','audio-btn','volume');
      const slow=hasEcho?'':button(run.revealed?'model-slow':'slow','慢速','ゆっくり','text-button');
      const goal=!run.revealed?'<p class="trip-intent">'+html('试着说','言ってみよう')+'　<span data-original-zh>'+E(row.say[1])+'</span></p>':'';
      const showMeaning=run.forceTranslation?run.translation:Immersion.level()<2||history.spoken===0;
      const primary=run.scored?button('leave',slot.endsWith('-2')?'去听词闯关':'下一个词',slot.endsWith('-2')?'聞き取りへ':'次の言葉','btn primary-btn'):
        run.said?button('independent',run.assisted?'跟读好了':'我说对了',run.assisted?'まねできた':'言えました','btn primary-btn'):
        button('said',run.revealed?'我跟读好了':'我说好了',run.revealed?'まねできた':'言えました','btn primary-btn','mic');
      const side=run.scored?'':run.said?button('again','还不熟','もう一度練習したい','text-button'):
        !run.revealed?button('help','听示范','例を聞く','text-button'):'';
      const record=!run.said&&!run.scored?button('record','录音回听','録音する','text-button','mic'):'';
      const hint=Immersion.level()>=2?button('translation',showMeaning?'收起中文':'看中文',showMeaning?'訳を閉じる':'中国語','text-button'):'';
      const note=run.scored&&run.grade==='again'?'<p class="course-note">'+html('我记下了，下次再练。','また練習しましょう。')+'</p>':'';
      return '<section class="course-card oral-sheet trip-oral"><div class="trip-cue"><b>'+E(label)+'</b><small>'+storyText(row.scene)+'</small></div>'+
        '<p class="trail-jp" lang="ja">'+E(shown[0])+'</p>'+
        (showMeaning?'<p class="translation">'+Immersion.mixed(shown[1])+'</p>':'')+goal+note+
        '<div class="course-actions">'+sound+slow+side+primary+'</div>'+
        (record||hint?'<details class="trip-more"><summary>'+E(T('练习工具','練習メニュー'))+'</summary>'+record+hint+
          (!run.said?button('pass','这次先听','今回は聞くだけ','text-button'):'')+'</details>':'')+'</section>';
    }
    function show(focus){
      let sheet;
      if(inline){
        stopAudio();
        if(recordLocation&&modal.open)closeModal();
        const el=document.getElementById('stage-content');if(!el)return;
        el.innerHTML=guided();el.scrollTop=0;sheet=el.querySelector('.oral-sheet');
      }else{
      const first=history.spoken===0,reading=item.w[1],reveal=run.revealed;
      const showWord=first||run.word||reveal;
      const intent=run.forceTranslation?run.translation:Immersion.level()<2||first;
      const prompt='<div class="oral-prompt"><p class="reply-jp" lang="ja">'+E(row.ask[0])+'</p>'+
        (intent?'<p class="translation">'+Immersion.mixed(row.ask[1])+'</p>':'')+
        button('question','重听对方','相手の声を聞く','audio-btn','volume')+button('slow','慢速','ゆっくり','text-button')+'</div>';
      const term=showWord?'<span class="oral-target" lang="ja"><ruby>'+E(item.w[0])+'<rt>'+E(reading)+'</rt></ruby></span> <span class="oral-gloss" data-original-zh>'+E(item.w[2])+'</span> '+button('word-sound','听词','言葉を聞く','text-button','volume'):button('word','提示一个词','言葉のヒント','text-button');
      const intentLine=intent?'<p class="oral-intent">'+E(T('试着表达','伝えたいこと'))+' · <span data-original-zh>'+E(row.say[1])+'</span></p>':'';
      const starter=run.short?'<div class="oral-starter"><p>'+html('先只说这个词就好。准备好时，可以和角色一起把整句说出来。','まず単語だけ声に出しましょう。言えたら、例の文もまねしてみましょう。')+'</p>'+button('short-said','词说出来了，听整句','単語が言えた。例を聞く','btn compact')+'</div>':'';
      const model=reveal?'<div class="oral-model"><small>'+E(T('一种说法','言い方の例'))+'</small><p class="reply-jp" lang="ja">'+E(row.say[0])+'</p>'+
        button('model','听示范','例を聞く','audio-btn','volume')+button('model-slow','慢速','ゆっくり','text-button')+'</div>':'';
      const header='<header><small>'+E(T('开口接话','声に出して返す'))+'</small><h2>'+storyText(row.scene)+'</h2></header>';
      const closing=run.scored&&run.grade!=='again'&&echo?
        '<div class="oral-prompt"><small>'+E(T('对方接着说','相手の返事'))+'</small><p lang="ja" class="reply-jp">'+E(echo[0])+'</p>'+
        (intent?'<p class="translation">'+Immersion.mixed(echo[1])+'</p>':'')+button('echo','听对方的回应','返事を聞く','audio-btn','volume')+'</div>':'';
      const actions=run.scored?
        '<p role="status">'+(run.grade==='again'?html('记下了，过一会儿再换你试。','少し後でもう一度やってみましょう。'):html('这句说过了。','この場面で返事ができました。'))+'</p><div class="course-actions">'+
        button('leave','回到旅程','旅に戻る','btn primary-btn')+button('more','同一个词，换个情境','同じ言葉を別の場面で','btn')+
        (fresh(state.lesson)?button('fresh','认识一个本课词','この課の新しい言葉','text-button'):'')+'</div>':
        !run.said?'<div class="course-actions">'+button('said',reveal?'我跟着说了一遍':'我说好了',reveal?'まねして言えた':'返事をした','btn primary-btn','mic')+
          button('record','录下我的回应','自分の返事を録音','btn')+
          (!reveal&&!run.short?button('short','先只说这个词','まず単語だけ','text-button'):'')+
          (!reveal?button('help','听一句示范','例を聞く','text-button','volume'):'')+'</div>':
          '<div class="course-actions">'+button('independent','我能自己说','自分で言えた','btn primary-btn')+
          button('helped','借助提示说了','ヒントで言えた','btn')+button('again','还想再练','もう一度練習したい','text-button')+'</div>';
      openModal(T('开口接话','声に出して返す'),'<section class="oral-sheet">'+header+prompt+term+intentLine+starter+model+closing+actions+
        (!run.scored?'<div class="oral-foot">'+button('pass','先继续故事','先に進む','text-button')+button('translation',intent?'收起中文提示':'看中文意思',intent?'訳を閉じる':'中国語のヒント','text-button')+'</div>':'')+'</section>');
      sheet=body.querySelector('.oral-sheet');
      }
      sheet.onclick=e=>{
        const op=e.target.closest('[data-oral]')?.dataset.oral;if(!op)return;
        if(op==='pass'||op==='leave'){finished();return;}
        if(op==='question'||op==='slow'){voice('ask',op==='slow'?.75:1);return;}
        if(op==='model'||op==='model-slow'){voice('say',op==='model-slow'?.75:1);return;}
        if(op==='echo'&&echo){voice('echo');return;}
        if(op==='short'){run.short=true;run.word=true;run.assisted=true;save();show('short-said');playText(item.w[1],1,item.id);return;}
        if(op==='short-said'){run.short=false;run.revealed=true;save();show('said');voice('say',.8);return;}
        if(op==='word-sound'){playText(item.w[1],1,item.id);return;}
        if(op==='help'){run.assisted=true;run.revealed=true;save();show('said');voice('say');return;}
        if(op==='word'){run.word=true;run.assisted=true;save();show('word-sound');return;}
        if(op==='translation'){run.translation=!intent;run.forceTranslation=true;save();show('translation');return;}
        if(op==='record'){
          speakTo([reveal?row.say[0]:'','',row.say[1]],()=>{run.said=true;run.revealed=true;save();show('independent');},reveal?()=>voice('say'):null,()=>show('record'));
          return;
        }
        if(op==='said'){run.said=true;run.revealed=true;save();show('independent');if(state.auto)voice('say');return;}
        if(['independent','helped','again'].includes(op)&&run.said&&!run.scored){
          const grade=op==='independent'&&run.assisted?'helped':op;
          if(grade!=='again'){
            history.contexts|=1<<run.index;history.spoken++;d.successes=(d.successes||0)+1;
            if(grade==='independent')history.independent++;
            if(!Immersion.has(item.w))Immersion.learn(item.w,history.origin,{name:item.extra?'scene':'words',id:item.id,key:item.w[1]});
          }
          history.retry=grade==='again';history.retryIndex=run.index;
          history.last=++d.tick;d.turns++;d.lastKey=item.key;
          (d.originLast||={})[history.origin]=d.tick;
          history.due=d.tick+(grade==='again'?2:grade==='helped'?3:Math.min(16,4+2*count(history.contexts)));
          history.dayDue=day()+(grade==='again'?1:Math.min(14,1+count(history.contexts)));
          run.scored=true;run.grade=grade;save();show('leave');if(state.auto&&grade!=='again'&&echo)voice('echo');return;
        }
        if(op==='fresh'&&run.scored){
          const added=introduce(state.lesson);
          if(added){
            if(slot)d.stops[slot]=true;
            delete d.pending;save();practice(added,back,slot);
          }
          return;
        }
        if(op==='more'&&run.scored){
          if(slot)d.stops[slot]=true;
          delete d.pending;save();practice(item,back,slot,(run.index+1)%rows.length);return;
        }
      };
      if(focus)sheet.querySelector('[data-oral="'+focus+'"]')?.focus({preventScroll:true});
    }
    save();show();if(state.auto&&inline!=='resume')voice(run.scored&&echo&&run.grade!=='again'?'echo':run.revealed?'say':'ask');return true;
  }
  function offerWord(w,id,back,slot,inline=''){
    if(slot&&data().stops[slot]&&!saved(slot))return false;
    const pending=slot&&saved(slot)?OralLex.get(saved(slot).key):null;
    return practice(pending||enroll(w,id),back,slot,undefined,inline);
  }
  function offer(id,slot,back,preferOld=true,heard=[]){
    const d=data();
    if(d.stops[slot]&&!saved(slot))return false;
    let item=saved(slot)?OralLex.get(saved(slot).key):null;
    if(!item){
      if(!d.clockSlot||d.clockSlot!==slot){d.tick++;d.clockSlot=slot;}
      recoverKnown(id);
      const needsHelp=Object.values(d.words).some(w=>w.origin===id&&w.retry);
      if(!preferOld&&!needsHelp&&(d.successes||0)-(d.lastNewSuccess||0)>=3)item=introduce(id,heard);
      item||=choose(id,preferOld,heard);
      if(!item)item=introduce(id,heard);
    }
    return practice(item,back,slot);
  }
  function free(id,back){
    let item=saved('manual')?OralLex.get(saved('manual').key):null;
    item||=choose(id,data().turns%2===1);
    if(!item){const w=WORD_TASKS[id][0].turns[0].word;item=enroll(w,id);}
    return practice(item,back);
  }
  function status(w,id){
    const item=OralLex.resolve(w,id);
    return item&&OralLex.cases(item).length?{used:count(data().words[item.key]?.contexts||0),total:OralLex.cases(item).length}:null;
  }
  return {enroll,offerWord,offer,free,status,saved};
})();
