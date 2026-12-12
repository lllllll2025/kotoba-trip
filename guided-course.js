window.LessonCourse=(()=>{
  const M=CourseModel,V=CourseView,{action,primary,foot,snd,highlight,shell}=V;
  const max=M.stages.length;
  const play=(sound,rate=1)=>{if(sound)playText(sound.text,rate,sound.bank);};
  function record(){
    state.guidedLessons||={};
    return state.guidedLessons[state.lesson]||={started:false,stage:0,steps:{},errors:{},extra:false};
  }
  const showing=()=>!record().extra;
  function hasPrevious(){
    const p=state.progress?.[state.lesson],old=state.wordPaths?.[state.lesson];
    return state.done.includes(state.lesson)||p?.line>0||(p&&p.phase!=='talk')||old?.mainStarted||Number.isInteger(old?.current)||Object.keys(old?.missions||{}).length>0;
  }
  function context(){
    const c=record(),i=c.stage,id=state.lesson,side=i<5?0:1;
    return {id,course:c,i,side,step:c.steps[i]||={},kind:M.stages[i]?.[0]||'done',
      seg:M.segment(id,side),draw,forward};
  }
  function draw(auto=false){
    stopAudio();save();
    if(page!=='story')openPage('story');else renderStage();
    const el=document.querySelector('#stage-content');if(el)el.scrollTop=0;
    if(auto&&state.auto)hear();
  }
  function hear(){
    if(window.StoryJourney?.active()){StoryJourney.hear();return;}
    if(!showing()||!record().started)return;
    const ctx=context(),pos=ctx.step.pos||0;
    if(ctx.kind==='words')play(M.wordAudio(ctx.id,ctx.seg.words[pos]));
    if(ctx.kind==='talk'&&(pos%2===0||ctx.step.replies?.[pos]))play(ctx.seg.turns[pos].sound);
    if(['gate','exam','review'].includes(ctx.kind))CourseQuiz.hear(ctx);
  }
  function forward(){
    const c=record();if(c.stage>=max)return;
    c.stage++;
    const finished=c.stage===max,first=finished&&!state.done.includes(state.lesson);
    if(first)state.done.push(state.lesson);
    if([2,7].includes(c.stage)&&StoryJourney.enter(c.stage===2?2:4,true))return;
    draw(true);
    if(finished){if(first&&chapterDone(unit()))notify('本章四课已经完成，旅行护照收到了新印章。');window.rivalAfterLesson?.(state.lesson,first);}
  }
  function enter(){
    closeModal();if(state.storyJourneys?.[state.lesson])state.storyJourneys[state.lesson].active=false;const c=record();c.extra=false;c.started=true;draw(true);
  }
  function intro(ctx){
    const first=M.segment(ctx.id,0);
    return shell('第 '+pad(ctx.id)+' 课 · 循序学习',Immersion.pair(STORY_CHAPTERS[ctx.id].title,STORY_CHAPTERS[ctx.id].titleJa,3),
      '<p class="course-body">先认识三个词。通行测答对 4 / 5 题，就能走进故事，和'+E(lesson().speaker)+'一起寻找线索。</p>'+
      '<div class="trail-tokens">'+first.words.map(w=>'<span lang="ja">'+E(w[0])+'</span>').join('')+'</div>'+
      foot(primary('enter','开始第一组词'),btn('journey-enter','直接走进故事','btn compact','compass'),action('plan','看学习顺序','text-button','flag'),
        hasPrevious()?action('extra','接着之前的自由练习','text-button'):''));
  }
  function wordCard(ctx){
    const {id,side,step,seg}=ctx,i=step.pos||0,w=seg.words[i];
    return shell((side?'第二':'第一')+'组词 · '+(i+1)+' / 3',seg.title,
      '<div class="trail-word"><div><p lang="ja"><ruby>'+E(w[0])+'<rt>'+E(w[1])+'</rt></ruby></p><span>'+E(w[2])+'</span></div>'+snd('word-audio','听发音')+'</div>'+
      '<p class="course-note">听一遍，试着跟读。三个词学完后参加 5 题通行测。</p>'+
      foot(primary('words-next','用这个词说一句'),i?action('words-prev','上一个词','text-button'):'',action('word-save',hasVocabEntry(w)?'已加入生词本':'收下这个词','text-button','bookmark')));
  }
  function wordOld(ctx){
    const b=ctx.seg.unit.back;
    if(!b)return null;
    return VOCAB[b[0]].find(w=>w[0]===b[4]);
  }
  function oldIntro(ctx){
    const b=ctx.seg.unit.back,w=wordOld(ctx);if(!b||!w)return '';
    return '<p class="course-note">'+(wordMemory.status(w)==='new'?'顺便认识':'再遇')+'第 '+pad(b[0])+' 课的词 <b lang="ja">'+E(w[0])+'</b>（'+E(w[1])+'）· '+E(w[2])+'</p>';
  }
  function recapOld(ctx){
    const b=ctx.seg.unit.back;if(!b)return '';
    const p=lessons[b[0]-1].points[b[1]],w=wordOld(ctx),t=ctx.seg.turns[b[2]],tw=ctx.seg.turns[b[5]];
    return '<section class="course-trace"><small>'+(b[0]===ctx.id?'本课前半段':'第 '+pad(b[0])+' 课')+' · 课内词和句型</small>'+
      '<h3 lang="ja">'+E(p[0])+'</h3><p lang="ja">'+highlight(t.jp,b[3])+'</p><p>'+E(t.zh)+'</p><p>'+E(p[1])+'</p>'+snd('sound','听含旧句型的原句',ctx.side+'|line|'+b[2])+
      '<h3 lang="ja">'+E(w[0])+' <small>'+E(w[1])+'</small></h3><p>'+E(w[2])+'</p>'+
      (tw!==t?'<p lang="ja">'+highlight(tw.jp,b[6])+'</p>':'')+snd('sound','听旧词',ctx.side+'|old|0')+'</section>';
  }
  function linkedWords(text,entries,accent){
    const at=accent?text.indexOf(accent):-1;
    let html='',end=0;
    entries.forEach((entry,i)=>{
      const from=entry.start,to=from+entry.surface.length;
      if(from<end)return;
      const cls=at>=0&&from<at+accent.length&&to>at?'course-term term-focus':'course-term';
      html+=E(text.slice(end,from))+action('talk-word',E(entry.surface),cls,'',i);end=to;
    });
    return html+E(text.slice(end));
  }
  function showVocabulary(ctx,selected){
    const i=ctx.step.pos||0,t=ctx.seg.turns[i],entries=CourseVocab.entries(ctx.seg,i);
    const rows=entries.map((v,k)=>{
      if(selected!=='all'&&Number(selected)!==k)return '';
      const w=v.word;
      return '<article><h3 lang="ja">'+E(v.surface)+'</h3><p lang="ja">'+(v.surface===w[0]?'':'词条 '+E(w[0])+' · ')+E(w[1])+'</p><p>'+E(w[2])+'</p>'+
        foot(snd('talk-vocab-audio','听词音',k),action('talk-save',hasVocabEntry(w)?'已加入生词本':'加入生词本','btn compact','bookmark',k,hasVocabEntry(w)))+'</article>';
    }).join('');
    openModal('这句词解','<div class="course-plan course-log"><h3 lang="ja">'+E(t.jp)+'</h3><p lang="ja">'+E(t.kana)+'</p><p>'+E(t.zh)+'</p>'+
      snd('talk-audio','听整句')+rows+(selected==='all'?'':foot(action('talk-word','看这句其他词','text-button','book','all')))+'</div>');
  }
  function talkCard(ctx){
    const {id,seg,side,step}=ctx,i=step.pos||0,t=seg.turns[i],traveler=i%2===1,b=seg.unit.back;
    if(traveler&&!step.replies?.[i]){
      const draft=dialogueDraft(step,i,t.jp,seg.turns.map(row=>row.jp));
      return shell((side?'第二':'第一')+'段对话 · '+(i+1)+' / 8 · '+seg.title,Immersion.pair('轮到你回应','あなたの返事',2),
        '<p class="response-cue">'+Immersion.mixed(t.zh)+'</p>'+JourneyReply.html(draft,'course-build-')+
        foot(snd('talk-cue','重听对方的话'),action('talk-prev','上一句','text-button')));
    }
    let citation='';
    if(b&&(b[2]===i||b[5]===i))citation=action('old','回看'+(b[0]===id?'前半课':'第 '+b[0]+' 课')+'的词和句型','text-button','repeat');
    const accent=t.surface||(b&&i===b[5]?b[6]:i===seg.unit.focus[1]?seg.unit.focus[2]:'');
    const jp=state.blind?'':linkedWords(t.jp,CourseVocab.entries(seg,i),accent);
    return shell((side?'第二':'第一')+'段对话 · '+(i+1)+' / 8 · '+seg.title,traveler?'旅行者 · 我':lesson().speaker,
      dialogueAnswerNote(step.replies?.[i])+(state.blind?'<p class="blind-hint">'+icon('phones',21)+' 试着只听声音理解这一句</p>':'<p class="trail-jp" lang="ja">'+jp+'</p><p class="course-reading" lang="ja">'+E(t.kana)+'</p>'+
        (step.translation?'<p class="translation">'+E(t.zh)+'</p>':''))+
      (!state.blind&&b&&i===b[5]?oldIntro(ctx):'')+'<div class="trail-play">'+snd('talk-audio','重听')+action('talk-slow','0.75×','speed-btn')+action('talk-blind',state.blind?'看字幕':'盲听','text-button')+
      (!state.blind?action('talk-translation',step.translation?'收起译文':'看译文','text-button'):'')+(traveler?action('talk-record','我来回应','text-button','mic'):'')+'</div>'+
      foot(primary('talk-next',i===7?'拆解这段语法':'继续对话'),i?action('talk-prev','上一句','text-button'):'',
        !state.blind?action('talk-word','这句词解','text-button','book','all'):'',!state.blind?citation:''));
  }
  function grammarCard(ctx){
    const {seg,id,side,step}=ctx,i=step.pos||0,pi=seg.points[i],p=lesson().points[pi];
    const focus=i===0,t=seg.turns[seg.unit.focus[1]];
    const sentence=focus?t.jp:p[2],zh=focus?t.zh:p[3];
    return shell((side?'第二段语法':'第一段语法')+' · '+(i+1)+' / '+seg.points.length,p[0],
      '<small class="course-caption">'+(focus?'刚刚对话中的第 '+(seg.unit.focus[1]+1)+' 句':'本课延伸例句')+'</small><p class="course-quote" lang="ja">'+(focus?highlight(sentence,seg.unit.focus[2]):E(sentence))+'</p>'+
      '<p class="translation">'+E(zh)+'</p><p class="course-body">'+E(p[1])+'</p>'+
      (focus&&seg.unit.back?oldIntro(ctx):'')+foot(snd('grammar-audio','听例句'),primary('grammar-next',i+1===seg.points.length?'试着自己造句':'下一个语法点'),i?action('grammar-prev','上一条','text-button'):'',
        focus&&seg.unit.back?action('old','回想旧句型','text-button','repeat'):''));
  }
  function done(ctx){
    const c=ctx.course,exam=c.steps[10]?.test,r=exam?CourseQuiz.result(exam):null;
    const writes=[c.steps[4]?.written,c.steps[9]?.written].filter(Boolean);
    return shell('第 '+pad(ctx.id)+' 课 · 课程完成',lesson().title,
      '<p class="course-body">'+E('你完成了「'+M.segment(ctx.id,0).title+'」和「'+M.segment(ctx.id,1).title+'」。')+'</p><p class="course-note">课末测验 '+(r?.percent??0)+' 分 · 写下 '+writes.length+' 句自己的日语。'+E(reviewSummary())+'</p>'+
      foot(ctx.id<48?primary('next-lesson','前往下一课'):btn('passport','打开旅行护照','btn primary-btn','ticket'),
        action('my-writing','我的造句','btn compact','pen'),action('plan','回看本课','text-button','book'),
        btn('word-review','今日复习','text-button','repeat')));
  }
  function render(el){
    if(!showing())return false;
    const ctx=context();
    if(!ctx.course.started){el.innerHTML=intro(ctx);return true;}
    const views={words:wordCard,talk:talkCard,grammar:grammarCard,write:CourseWriting.view,done};
    el.innerHTML=(views[ctx.kind]||CourseQuiz.view)(ctx);
    const draft=ctx.kind==='talk'&&ctx.step.replyDrafts?.[ctx.step.pos||0];
    if(draft)JourneyReply.bind(el,draft);
    return true;
  }
  const groups=[
    ['前半课',[0,1,2,3,4]],['后半课',[5,6,7,8,9]],['课末',[10,11]]
  ];
  function plan(){
    const c=record(),id=state.lesson,l=lesson();
    openModal('本课学习顺序','<div class="course-plan"><span class="course-meta">第 '+pad(id)+' 课 · '+E(l.place)+'</span><h2>'+E(l.title)+'</h2>'+
      '<p>每段先学词、过通行测，再跟着人物完成委托、听对话、学语法、自己造句。关闭后可以从原处接着学。</p>'+
      groups.map(([name,indices],g)=>'<section><h3>'+E(name)+(g<2?' · '+E(M.segment(id,g).title):'')+'</h3><ol>'+indices.map(i=>{
        const past=i<c.stage,now=i===c.stage,step=c.steps[i],desc=past?(step?.best?'已过 · '+step.best+' 分':'已完成'):now?'进行中':'待解锁';
        return '<li class="'+(past?'past':now?'now':'locked')+'"><span>'+pad(i+1)+'</span><b>'+E(M.stages[i][1])+'</b>'+
          (past?action('recap','回看','text-button','',i):now?action('enter',c.started?'继续':'开始','btn compact'): '<small>'+desc+'</small>')+
          (past||now?'<small>'+desc+'</small>':'')+'</li>';
      }).join('')+'</ol></section>').join('')+
      foot(c.stage===max?primary('enter','回到本课小结'):'',btn('vocab-study','本课完整词表 · '+VOCAB[id].length+' 词','btn compact','book'),btn('word-review','今日复习','btn compact','repeat'),
        hasPrevious()?action('extra','原版故事与词汇委托','text-button'):'')+'</div>');
  }
  function audioAt(value){
    const [side,kind,n]=value.split('|');if(!['0','1'].includes(side))return;
    const id=state.lesson,seg=M.segment(id,+side),i=Number(n);
    if(kind==='line')play(seg.turns[i]?.sound);
    if(kind==='model')play(seg.models[i]?.sound);
    if(kind==='word'&&seg.words[i])play(M.wordAudio(id,seg.words[i]));
    if(kind==='old'&&seg.unit.back){const b=seg.unit.back,w=VOCAB[b[0]].find(v=>v[0]===b[4]);play(M.wordAudio(b[0],w));}
    if(kind==='grammar'&&lesson().points[i])playText(lesson().points[i][2],1,id);
  }
  function recap(index){
    const c=record();if(index<0||!Number.isInteger(index)||index>=c.stage||index>=max)return;
    const [kind,title]=M.stages[index],side=index<5?0:1,seg=M.segment(state.lesson,side),s=c.steps[index];
    let html='';
    if(kind==='talk')html=seg.turns.map((t,i)=>'<article><small>'+E(i%2?'旅行者':lesson().speaker)+' · '+(i+1)+'/8</small><h3 lang="ja">'+E(t.jp)+'</h3><p lang="ja">'+E(t.kana)+'</p><p>'+E(t.zh)+'</p>'+
      snd('sound','听这一句',side+'|line|'+i)+'</article>').join('');
    if(kind==='words')html=seg.words.map((w,i)=>'<article><h3 lang="ja">'+E(w[0])+' <small>'+E(w[1])+'</small></h3><p>'+E(w[2])+'</p>'+snd('sound','听发音',side+'|word|'+i)+'</article>').join('');
    if(kind==='grammar')html=seg.points.map((pi,i)=>{const p=lesson().points[pi],t=seg.turns[seg.unit.focus[1]];return '<article><h3>'+E(p[0])+'</h3><p>'+E(p[1])+'</p><p lang="ja">'+E(i?p[2]:t.jp)+'</p><p>'+E(i?p[3]:t.zh)+'</p>'+snd('sound','听例句',side+(i?'|grammar|'+pi:'|line|'+seg.unit.focus[1]))+'</article>';}).join('')+recapOld({id:state.lesson,side,seg});
    if(kind==='write')html='<article><h3>'+E(seg.unit.write[0])+'</h3><p lang="ja">'+E(s.written)+'</p></article>'+seg.models.map((m,i)=>'<article><p lang="ja">'+E(m.jp)+'</p><p>'+E(m.zh)+'</p>'+snd('sound','听参考句',side+'|model|'+i)+'</article>').join('');
    if(['gate','exam','review'].includes(kind)){
      const t=s.test,r=CourseQuiz.result(t);
      html='<p>'+E(kind==='review'?'首次回想':'本次得分 '+r.percent+' 分')+' · '+r.right+' / '+r.total+'</p>'+
        t.qs.slice(0,t.base).map((q,i)=>'<article><small>'+E(q.topic)+' · '+(t.answers[i]?.ok?'首答答对':'首答答错')+'</small><h3>'+E(q.prompt)+'</h3><p>'+E(q.solution)+'</p><p>'+E(q.explain)+'</p>'+
          (q.playlist?q.playlist.map((_,k)=>snd('test-replay','第 '+(k+1)+' 句',index+'|'+i+'|'+k)).join(''):(q.audio||q.feedbackAudio)?snd('test-replay','听题目或参考音',index+'|'+i):'')+'</article>').join('');
    }
    openModal('本课回看','<div class="course-plan course-log"><span class="course-meta">第 '+pad(state.lesson)+' 课 · '+pad(index+1)+'</span><h2>'+E(title)+'</h2>'+html+foot(action('plan','回学习顺序','btn compact'))+'</div>');
  }
  function writings(){
    const rows=[];
    for(const [k,c] of Object.entries(state.guidedLessons||{})){
      for(const [side,i] of [[0,4],[1,9]]){
        const s=c.steps?.[i];if(!s?.written)continue;
        const seg=M.segment(+k,side);
        rows.push('<article><small>第 '+pad(k)+' 课 · '+E(seg.title)+'</small><h3 lang="ja">'+E(s.written)+'</h3><p>'+E(seg.unit.write[0])+'</p>'+
          action('record-saved','读出我写的句子','btn compact','mic',k+'|'+i)+'</article>');
      }
    }
    openModal('我的造句','<div class="course-plan course-log"><h2>我的造句</h2>'+
      (rows.length?rows.join(''):'<p>在每段对话的语法练习后写一句自己的日语，核对意思后就会收在这里。</p>')+'</div>');
  }
  function handle(op,value=''){
    if(op==='plan'){plan();return;}
    if(op==='my-writing'){writings();return;}
    if(op==='record-saved'){
      const [id,i]=value.split('|').map(Number),written=state.guidedLessons?.[id]?.steps?.[i]?.written;
      if(written)speakTo([written,'','我的造句'],writings,null);return;
    }
    if(op==='enter'){enter();return;}
    if(op==='extra'&&hasPrevious()){
      closeModal();record().extra=true;draw();WordTrail.plan();return;
    }
    if(op==='recap'){recap(Number(value));return;}
    if(op==='sound'){audioAt(value);return;}
    if(op==='test-replay'){
      const [i,j,k]=value.split('|').map(Number);if(!Number.isInteger(i)||i<0||i>=record().stage)return;
      const q=record().steps[i]?.test?.qs[j];if(q)play(q.playlist?.[k]||q.audio||q.feedbackAudio);return;
    }
    if(!showing()||!record().started)return;
    const ctx=context(),{kind,step,seg}=ctx,i=step.pos||0;
    if(op==='next-lesson'&&kind==='done'&&ctx.id<48){goLesson(ctx.id+1);return;}
    if(op.startsWith('quiz-')&&['gate','exam','review'].includes(kind)){CourseQuiz.handle(op,value,ctx);return;}
    if(op.startsWith('write-')&&kind==='write'){CourseWriting.handle(op,value,ctx);return;}
    if(op==='old'&&['talk','grammar'].includes(kind)&&seg.unit.back){openModal('旧词与旧句型',recapOld(ctx));return;}
    if(kind==='words'){
      if(op==='word-audio')play(M.wordAudio(ctx.id,seg.words[i]));
      if(op==='word-save'){addVocabEntry(seg.words[i],ctx.id);renderStage();}
      if(op==='words-next'){
        const w=seg.words[i];Immersion.learn(w,ctx.id);
        const next=()=>{if(i===2)forward();else{step.pos=i+1;draw(true);}};
        if(!OralCoach.offerWord(w,ctx.id,next,'class-'+ctx.id+'-'+ctx.i+'-'+i))next();
      }
      if(op==='words-prev'&&i>0){step.pos=i-1;draw(true);}return;
    }
    if(kind==='talk'){
      const t=seg.turns[i];
      if(op.startsWith('build-')&&i%2===1){
        handleDialogueReply(op.slice(6),value,step,i,t,seg.turns.map(row=>row.jp),rate=>play(t.sound,rate),()=>draw());
        return;
      }
      if(op==='talk-cue'&&i>0){play(seg.turns[i-1].sound);return;}
      if(op==='talk-audio'||op==='talk-slow'){play(t.sound,op==='talk-slow'?.75:1);return;}
      if(op==='talk-next'){
        const next=()=>{if(i===7)forward();else{step.pos=i+1;draw(true);}};
        if(i!==3||!OralCoach.offer(ctx.id,'talk-'+ctx.id+'-'+ctx.i+'-'+i,next,true,seg.turns.slice(0,i+1).flatMap((_,n)=>CourseVocab.entries(seg,n).map(e=>e.word))))next();
        return;
      }
      if(op==='talk-prev'&&i>0){step.pos=i-1;draw(true);return;}
      if(op==='talk-blind'){state.blind=!state.blind;draw();return;}
      if(op==='talk-translation'){step.translation=!step.translation;draw();return;}
      if(op==='talk-record')speakTo([t.jp,t.kana,t.zh],()=>notify('这一句练好了。'),()=>play(t.sound));
      if(op==='talk-word')showVocabulary(ctx,value||'all');
      if(op==='talk-save'||op==='talk-vocab-audio'){
        const entry=CourseVocab.entries(seg,i)[Number(value)];if(!entry)return;
        if(op==='talk-vocab-audio')playText(entry.word[1],1,{name:entry.bank,id:entry.id,key:entry.word[1]});
        else{addVocabEntry(entry.word,entry.id);const button=body.querySelector('[data-action="course-talk-save"][data-value="'+Number(value)+'"]');if(button){button.textContent='已加入生词本';button.disabled=true;}}
      }
      return;
    }
    if(kind==='grammar'){
      if(op==='grammar-audio'){if(!i)play(seg.turns[seg.unit.focus[1]].sound);else playText(lesson().points[seg.points[i]][2],1,ctx.id);}
      if(op==='grammar-next'){if(i+1===seg.points.length)forward();else{step.pos=i+1;draw();}}
      if(op==='grammar-prev'&&i>0){step.pos=i-1;draw();}
    }
  }
  document.addEventListener('input',e=>{
    const input=e.target.closest('[data-course-input]');if(!input||!showing())return;
    const ctx=context();
    if(input.dataset.courseInput==='quiz'&&['gate','exam','review'].includes(ctx.kind)&&ctx.step.test?.phase==='taking'){
      ctx.step.test.draft=input.value;ctx.step.test.used=[];save();
    }else if(ctx.kind==='write')CourseWriting.readInput(input,ctx);
  });
  document.addEventListener('submit',e=>{
    if(!e.target.matches('[data-course-form="quiz"]'))return;e.preventDefault();handle('quiz-submit');
  });
  // The character remains clickable while a vocabulary gate is active.
  function visitNpc(){
    if(StoryJourney.active()){StoryJourney.hear();return true;}
    const c=record();
    if(!showing())return false;
    if(!c.started){enter();return true;}
    const ctx=context();
    if(ctx.kind==='talk'){
      const i=ctx.step.pos||0,turn=i%2===1&&!ctx.step.replies?.[i]?i-1:i;
      play(ctx.seg.turns[turn].sound);return true;
    }
    if(ctx.kind==='words'||ctx.kind==='gate'){
      notify(ctx.kind==='words'?'先带上这组三个词，通行测过关后就能展开对话。':'通行测达到 80 分，就能和'+lesson().speaker+'展开这段对话。');
      return true;
    }
    return false;
  }
  return {showing,render,handle,plan,hear,visitNpc};
})();
