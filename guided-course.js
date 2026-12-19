window.LessonCourse=(()=>{
  const M=CourseModel,V=CourseView,{action,primary,foot,snd,highlight,shell}=V;
  const S=ShortCourses,max=S.stages.length;
  const play=(sound,rate=1)=>{if(sound)playText(sound.text,rate,sound.bank);};
  const record=()=>S.record(state),showing=()=>!record().extra;
  function select(n,start=false){
    const c=S.choose(state,n);if(!c)return;
    if(start)c.started=true;
    if(state.auto&&c.stage===0&&!c.chat){
      const s=S.segment(n),w=s.words[c.steps[0]?.pos||0];
      if(w){const audio=M.wordAudio(s.id,w);warmVoice(audio.text,audio.bank);}
    }
    save();openPage('story');
    if(c.started&&state.auto)hear();
  }
  function context(){
    const c=record(),n=S.current(state),i=c.stage,{id,side}=S.locate(n),short=S.segment(n);
    const chat=!!c.chat;
    return {id,n,course:c,i,side,step:chat?(c.longTalk||={}):(c.steps[i]||={}),kind:chat?'talk':S.stages[i]?.[0]||'done',
      seg:chat?short.long:short,short,chat,draw,forward};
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
    if(ctx.kind==='words'){
      if(main.querySelector('.trip-oral'))return;
      play(M.wordAudio(ctx.id,ctx.seg.words[pos]));
      const w=ctx.seg.words[pos+1];
      if(w){const next=M.wordAudio(ctx.id,w);warmVoice(next.text,next.bank);}
    }
    if(ctx.kind==='talk'&&(pos%2===0||ctx.step.replies?.[pos])){
      play(ctx.seg.turns[pos]?.sound);
      const next=ctx.seg.turns[pos+1]?.sound;
      if(next&&window.warmVoice)warmVoice(next.text,next.bank);
    }
    if(ctx.kind==='grammar')warmVoice(ctx.seg.prompt.jp,ctx.seg.prompt.sound.bank);
    if(ctx.kind==='write')play(ctx.seg.prompt.sound);
    if(ctx.kind==='gate'&&ctx.step.test?.phase==='result'&&CourseQuiz.result(ctx.step.test).passed){
      const start=ctx.seg.turns[0].sound;warmVoice(start.text,start.bank);
    }
    if(['gate','exam','review'].includes(ctx.kind))CourseQuiz.hear(ctx);
  }
  function forward(){
    const c=record();if(c.stage>=max||c.chat)return;
    c.stage++;
    const first=c.stage===max&&S.finish(state,S.current(state));
    draw(true);
    if(first&&S.completed(state,unit())===8)notify('本章八节短课都完成了，旅行护照里多了一枚印章。');
    // The next scene now supplies the follow-up, including earlier vocabulary.
  }
  function enter(){
    closeModal();const c=S.choose(state,S.current(state));c.started=true;draw(true);
  }
  function intro(ctx){
    const s=ctx.short;
    return shell(lesson().speaker,s.title,
      '<p class="trip-lead">'+(ctx.n===1?'美咲要给客人分名牌。先听听他们各自的身份。':'先学三个词，等会儿用它们来接话。')+'</p>'+foot(primary('enter','听第一个词')));
  }
  function more(links,name='更多'){
    return links?'<details class="trip-more"><summary>'+name+'</summary><div>'+links+'</div></details>':'';
  }
  function wordCard(ctx){
    const {step,seg}=ctx,i=step.pos||0,w=seg.words[i];
    const tools=action('word-save',hasVocabEntry(w)?'已加入生词本':'加入生词本','text-button','bookmark')+
      (i?action('words-prev','上一个词','text-button'):'')+action('words-quick',i===2?'直接去听词闯关':'跳过本次跟读','text-button');
    return '<section class="course-card trip-word"><div class="trip-cue"><b>'+E(seg.title)+'</b><small>新词 '+(i+1)+' / 3</small></div>'+
      '<div class="trip-term" style="--size:'+Math.max(2,[...w[0]].length)+'"><div><h2 lang="ja"><ruby>'+E(w[0])+'<rt>'+E(w[1])+'</rt></ruby></h2><p>'+E(w[2])+'</p></div>'+snd('word-audio','听发音')+'</div>'+
      foot(more(tools,'单词工具'),primary('words-next','用这个词说一句'))+'</section>';
  }
  const wordSlot=ctx=>'short-'+ctx.n+'-'+(ctx.step.pos||0);
  function practiceWord(ctx,resume=false){
    const i=ctx.step.pos||0,w=ctx.seg.words[i],slot=wordSlot(ctx);
    if(resume&&!OralCoach.saved(slot))return false;
    const next=()=>{
      if(S.current(state)!==ctx.n||record().stage!==0)return;
      if(i===2)forward();else{ctx.step.pos=i+1;draw(true);}
    };
    return OralCoach.offerWord(w,ctx.id,next,slot,resume?'resume':'start');
  }
  function wordOld(ctx){
    const b=ctx.seg.unit.back;
    if(!b)return null;
    return VOCAB[b[0]].find(w=>w[0]===b[4]);
  }
  function oldIntro(ctx){
    const b=ctx.seg.unit.back,w=wordOld(ctx);if(!b||!w)return '';
    return '<p class="course-note">'+(wordMemory.status(w)==='new'?'顺便认识':'再遇')+'教材第 '+pad(b[0])+' 课的词 <b lang="ja">'+E(w[0])+'</b>（'+E(w[1])+'）· '+E(w[2])+'</p>';
  }
  function recapOld(ctx){
    const b=ctx.seg.unit.back;if(!b)return '';
    const p=lessons[b[0]-1].points[b[1]],w=wordOld(ctx),t=ctx.seg.turns[b[2]],tw=ctx.seg.turns[b[5]];
    return '<section class="course-trace"><small>'+(b[0]===ctx.id?'上一节':'教材第 '+pad(b[0])+' 课')+' · 课内词和句型</small>'+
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
    const back=ctx.chat?action('leave-chat','回到任务','text-button','back'):'';
    const who=traveler?Immersion.pair('我','私',2):lesson().speaker;
    const heading=name=>'<div class="trip-cue course-meta"><b>'+E(name)+'</b><small>'+(ctx.chat?'加练　':'')+(i+1)+' / '+seg.turns.length+'</small></div>';
    if(traveler&&!step.replies?.[i]){
      const draft=dialogueDraft(step,i,t.jp,seg.turns.map(row=>row.jp));
      return '<section class="course-card trip-reply">'+heading(Immersion.pair('轮到你了','あなたの番です',2))+
        '<p class="response-cue">'+Immersion.mixed(t.zh)+'</p>'+JourneyReply.html(draft,'course-build-')+
        '<div class="trip-playback">'+action('talk-cue','重听对方','text-button','volume')+back+'</div></section>';
    }
    let citation='';
    if(b&&(b[2]===i||b[5]===i))citation=action('old','回看旧句型','text-button','repeat');
    const accent=t.surface||(b&&i===b[5]?b[6]:i===seg.unit.focus[1]?seg.unit.focus[2]:'');
    const jp=state.blind?'':linkedWords(t.jp,CourseVocab.entries(seg,i),accent);
    const show=step.translation??Immersion.level()===0;
    const help=action('talk-blind',state.blind?'看字幕':'盲听','text-button')+
      (traveler?action('talk-record','录音跟读','text-button','mic'):'')+
      (i?action('talk-prev','上一句','text-button'):'')+
      (!state.blind?action('talk-word','这句词解','text-button','book','all'):'')+citation;
    const next=i===seg.turns.length-1?(ctx.chat?'回到任务':'看懂这句话'):traveler?'继续听':'我来回答';
    return '<section class="course-card trip-talk">'+heading(who)+
      (step.replies?.[i]?.method==='confirmed'?dialogueAnswerNote(step.replies[i]):'')+
      (state.blind?'<p class="blind-hint">'+icon('phones',21)+' 听听这句日语</p>':
        '<p class="trail-jp" lang="ja">'+jp+'</p><p class="course-reading" lang="ja">'+E(t.kana)+'</p>'+
        (show?'<p class="translation" data-original-zh>'+E(t.zh)+'</p>':''))+
      (!state.blind&&b&&i===b[5]?oldIntro(ctx):'')+
      foot(snd('talk-audio','重听'),action('talk-slow','慢速','text-button'),
        !state.blind?action('talk-translation',show?'收起中文':'看中文','text-button'):'',primary('talk-next',next))+
      '<div class="trip-opts">'+more(help,'对话工具')+back+'</div></section>';
  }
  function grammarCard(ctx){
    const {seg,step}=ctx,i=step.pos||0,pi=seg.points[i],p=lesson().points[pi],focus=i===0,t=seg.turns[seg.line];
    const sentence=focus?t.jp:p[2],zh=focus?t.zh:p[3];
    return shell(focus?'刚才的句型':'补充语法 '+i+' / '+(seg.points.length-1),p[0],
      '<p class="course-quote" lang="ja">'+(focus?highlight(sentence,seg.focus):E(sentence))+'</p>'+
      (focus?'<p class="course-reading" lang="ja">'+E(t.kana)+'</p>':'')+
      '<p class="translation">'+E(zh)+'</p><p class="course-body">'+E(focus?seg.note:p[1])+'</p>'+
      foot(snd('grammar-audio','听例句'),primary('grammar-next','自己造句'))+
        more((i+1<seg.points.length?action('grammar-more','多学一个语法点','text-button','book'):'')+
        (i?action('grammar-prev','上一条','text-button'):'')+
        (focus&&seg.long.unit.back?action('old','回顾旧句型','text-button','repeat'):''),'语法补充'));
  }
  function render(el){
    if(!showing())return false;
    const ctx=context();
    if(!ctx.course.started){el.innerHTML=intro(ctx);return true;}
    if(ctx.kind==='words'&&practiceWord(ctx,true))return true;
    if(ctx.kind==='done')return TripGuide.render(el);
    const views={words:wordCard,talk:talkCard,grammar:grammarCard,write:CourseWriting.view};
    el.innerHTML=(views[ctx.kind]||CourseQuiz.view)(ctx);
    const draft=ctx.kind==='talk'&&ctx.step.replyDrafts?.[ctx.step.pos||0];
    if(draft)JourneyReply.bind(el,draft);
    return true;
  }
  function plan(){
    const c=record(),id=state.lesson,n=S.current(state),s=S.segment(n);
    const street=state.travelMap?.stations?.[id],onStreet=page==='walk'||(state.adventure==='walk'&&page!=='story');
    const start=n%2?0:2;
    const stopped=onStreet&&n%2&&!c.started;
    const index=S.stages.map(([kind,name],i)=>{
      const past=i<c.stage,now=i===c.stage&&!stopped,step=c.steps[i],desc=past?(step?.best?'已过 · '+step.best+' 分':'已完成'):now?'进行中':'待解锁';
      const available=past&&(step?.test||!['gate','exam','review'].includes(kind));
      return '<li class="'+(past?'past':now?'now':'locked')+'"><span>'+pad(i+1)+'</span><b>'+E(name)+'</b>'+
        (available?action('recap','回看','text-button','',i):'<span></span>')+
        '<small>'+desc+'</small></li>';
    }).join('');
    const extra=(past,now,name)=>'<li class="'+(past?'past':now?'now':'locked')+'"><span>'+icon(past?'check':now?'play':'clock',15)+'</span><b>'+E(name)+'</b><span></span><small>'+(past?'已完成':now?'进行中':'待解锁')+'</small></li>';
    const arrival=n%2?extra(c.started,stopped,'街头问候'):'';
    const scene=c.errand?.scene??state.storyJourneys?.[id]?.reached??start;
    const scenes=[start,start+1].map((i,j)=>extra(scene>i,c.stage===max&&scene===i,
      '现场 '+(j+1)+' · '+Immersion.pair(STORY_CHAPTERS[id].scenes[i].place,STORY_CHAPTERS[id].scenes[i].placeJa,2))).join('');
    const letter=n%2?'':extra(street?.departed,street?.outgoing,'听朋友的口信');
    const resume=page==='story'||page==='walk'?btn('close','回到当前任务','btn primary-btn'):btn('story','回到当前任务','btn primary-btn');
    openModal('本课进度','<div class="course-plan trip-plan"><span class="course-meta">第 '+pad(n)+' 课 · '+E(lesson().place)+'</span><h2>'+E(s.title)+'</h2>'+
      '<section><ol>'+arrival+index+scenes+letter+'</ol></section>'+
      foot(resume,action('pack','本课词包','text-button','book'),
        c.stage===max?action('again','重练这节，保留印章','text-button','repeat'):'')+'</div>');
  }
  function audioAt(value){
    const [side,kind,n]=value.split('|');if(!['0','1'].includes(side))return;
    const id=state.lesson,seg=M.segment(id,+side),i=Number(n);
    if(kind==='line')play(seg.turns[i]?.sound);
    if(kind==='short')play(S.segment(S.number(id,+side)).turns[i]?.sound);
    if(kind==='prompt')play(S.segment(S.number(id,+side)).prompt.sound);
    if(kind==='model')play(seg.models[i]?.sound);
    if(kind==='word'&&seg.words[i])play(M.wordAudio(id,seg.words[i]));
    if(kind==='old'&&seg.unit.back){const b=seg.unit.back,w=VOCAB[b[0]].find(v=>v[0]===b[4]);play(M.wordAudio(b[0],w));}
    if(kind==='grammar'&&lesson().points[i])playText(lesson().points[i][2],1,id);
  }
  function recap(index){
    const c=record();if(index<0||!Number.isInteger(index)||index>=c.stage||index>=max)return;
    const n=S.current(state),[kind,title]=S.stages[index],seg=S.segment(n),{side}=seg,s=c.steps[index]||{};
    let html='';
    if(kind==='talk')html=seg.turns.map((t,i)=>'<article><small>'+E(i%2?'旅行者':lesson().speaker)+' · '+(i+1)+'/4</small><h3 lang="ja">'+E(t.jp)+'</h3><p lang="ja">'+E(t.kana)+'</p><p>'+E(t.zh)+'</p>'+
      (s.replies?.[i]?.text&&s.replies[i].text!==t.jp?'<p>我的回应　<span lang="ja">'+E(s.replies[i].text)+'</span></p>':'')+
      snd('sound','听这一句',side+'|short|'+i)+'</article>').join('');
    if(kind==='talk')html+=foot(action('chat','加练原来的八句对话','btn compact','phones'));
    if(kind==='words')html=seg.words.map((w,i)=>'<article><h3 lang="ja">'+E(w[0])+' <small>'+E(w[1])+'</small></h3><p>'+E(w[2])+'</p>'+snd('sound','听发音',side+'|word|'+i)+'</article>').join('');
    if(kind==='grammar')html=seg.points.map((pi,i)=>{const p=lesson().points[pi],t=seg.turns[seg.unit.focus[1]];return '<article><h3>'+E(p[0])+'</h3><p>'+E(p[1])+'</p><p lang="ja">'+E(i?p[2]:t.jp)+'</p><p>'+E(i?p[3]:t.zh)+'</p>'+snd('sound','听例句',side+(i?'|grammar|'+pi:'|short|'+seg.line))+'</article>';}).join('')+recapOld({id:state.lesson,side,seg:seg.long});
    if(kind==='write')html='<article><small>'+E(lesson().speaker)+'</small><h3 lang="ja">'+E(seg.prompt.jp)+'</h3><p lang="ja">'+E(seg.prompt.kana)+'</p><p>'+E(seg.prompt.zh)+'</p>'+snd('sound','听问题',side+'|prompt|0')+
      '<p>'+E(seg.unit.write[0])+'</p>'+(s.written?'<p lang="ja">'+E(s.written)+'</p>':s.spokenOnly?'<small>已练过口答，录音不保存。</small>':'')+'</article>'+seg.models.map((m,i)=>'<article><p lang="ja">'+E(m.jp)+'</p><p>'+E(m.zh)+'</p>'+snd('sound','听参考句',side+'|model|'+i)+'</article>').join('');
    if(['gate','exam','review'].includes(kind)&&s.test){
      const t=s.test,r=CourseQuiz.result(t);
      html='<p>'+E(kind==='review'?'首次回想':'本次得分 '+r.percent+' 分')+' · '+r.right+' / '+r.total+'</p>'+
        t.qs.slice(0,t.base).map((q,i)=>'<article><small>'+E(q.topic)+' · '+(t.answers[i]?.ok?'首答答对':'首答答错')+'</small><h3>'+E(q.prompt)+'</h3><p>'+E(q.solution)+'</p><p>'+E(q.explain)+'</p>'+
          (q.playlist?q.playlist.map((_,k)=>snd('test-replay','第 '+(k+1)+' 句',index+'|'+i+'|'+k)).join(''):(q.audio||q.feedbackAudio)?snd('test-replay','听题目或参考音',index+'|'+i):'')+'</article>').join('');
    }
    openModal('本课回看','<div class="course-plan course-log"><span class="course-meta">第 '+pad(n)+' 课 · '+pad(index+1)+'</span><h2>'+E(title)+'</h2>'+html+foot(action('plan','回学习顺序','btn compact'))+'</div>');
  }
  function writings(){
    const rows=[];
    for(const [k,c] of Object.entries(S.upgrade(state).lessons)){
      const saved=[...(c.notebook||[]),c.steps?.[4]?.written].filter(Boolean);
      for(const text of new Set(saved)){
        const seg=S.segment(+k);
        rows.push('<article><small>第 '+pad(k)+' 课 · '+E(seg.title)+'</small><h3 lang="ja">'+E(text)+'</h3><p>'+E(seg.unit.write[0])+'</p>'+
          action('record-saved','读出我写的句子','btn compact','mic',k+'|'+saved.indexOf(text))+'</article>');
      }
    }
    openModal('我的造句','<div class="course-plan course-log"><h2>我的造句</h2>'+
      (rows.length?rows.join(''):'<p>在每节课写一句自己的日语，核对意思后就会收在这里。</p>')+'</div>');
  }
  function handle(op,value=''){
    if(op==='plan'){plan();return;}
    if(op==='pack'){openVocab('short',state.lesson);return;}
    if(op==='select'){
      const n=Number(value);
      if(S.locate(n)&&n%2&&!S.record(state,n).started){
        S.choose(state,n);TravelWorld.open();return;
      }
      select(n);return;
    }
    if(op==='my-writing'){writings();return;}
    if(op==='record-saved'){
      const [n,i]=value.split('|').map(Number),c=S.record(state,n);if(!c)return;
      const written=[...(c.notebook||[]),c.steps?.[4]?.written].filter(Boolean)[i];
      if(written)speakTo([written,'','我的造句'],writings,null,writings);return;
    }
    if(op==='enter'||op==='resume'){if(op==='resume')record().chat=false;enter();return;}
    if(op==='again'&&record().stage===max){
      const c=record(),last=c.steps?.[4]?.written,notebook=[...new Set([...(c.notebook||[]),last].filter(Boolean))];
      S.upgrade(state).lessons[S.current(state)]={stage:0,started:true,steps:{},errors:{},notebook,lastWriting:last};enter();return;
    }
    if(op==='chat'&&record().stage>=2){
      const c=record();c.chat=true;
      if(c.longTalk?.completed)c.longTalk={};
      enter();return;
    }
    if(op==='leave-chat'&&record().chat){record().chat=false;draw(true);return;}
    if(op==='extra'){
      closeModal();record().extra=true;
      if(state.storyJourneys?.[state.lesson])state.storyJourneys[state.lesson].active=false;
      draw();WordTrail.plan();return;
    }
    if(op==='recap'){recap(Number(value));return;}
    if(op==='sound'){audioAt(value);return;}
    if(op==='test-replay'){
      const [i,j,k]=value.split('|').map(Number);if(!Number.isInteger(i)||i<0||i>=record().stage)return;
      const q=record().steps[i]?.test?.qs?.[j];if(q)play(q.playlist?.[k]||q.audio||q.feedbackAudio);return;
    }
    if(!showing()||!record().started)return;
    const ctx=context(),{kind,step,seg}=ctx,i=step.pos||0;

    if(op.startsWith('quiz-')&&['gate','exam','review'].includes(kind)){CourseQuiz.handle(op,value,ctx);return;}
    if(op.startsWith('write-')&&kind==='write'){CourseWriting.handle(op,value,ctx);return;}
    if(op==='old'&&['talk','grammar'].includes(kind)&&ctx.short.long.unit.back){openModal('旧词与旧句型',recapOld({...ctx,seg:ctx.short.long}));return;}
    if(kind==='words'){
      if(op==='word-audio')play(M.wordAudio(ctx.id,seg.words[i]));
      if(op==='word-save'){addVocabEntry(seg.words[i],ctx.id);renderStage();}
      if(op==='words-next'||op==='words-quick'){
        const w=seg.words[i];Immersion.learn(w,ctx.id);
        const next=()=>{if(i===2)forward();else{step.pos=i+1;draw(true);}};
        if(op==='words-quick'||!practiceWord(ctx))next();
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
        if(i===seg.turns.length-1){
          if(ctx.chat){step.completed=true;ctx.course.chat=false;draw(true);}
          else forward();
        }else{step.pos=i+1;draw(true);}
        return;
      }
      if(op==='talk-prev'&&i>0){step.pos=i-1;draw(true);return;}
      if(op==='talk-blind'){state.blind=!state.blind;draw();return;}
      if(op==='talk-translation'){step.translation=!(step.translation??Immersion.level()===0);draw();return;}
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
      if(op==='grammar-next'){forward();return;}
      if(op==='grammar-more'&&i+1<seg.points.length){step.pos=i+1;draw();}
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
    if(ctx.kind==='write'){play(ctx.seg.prompt.sound);return true;}
    if(ctx.kind==='grammar'){handle('grammar-audio');return true;}
    if(ctx.kind==='words'||ctx.kind==='gate'){
      notify(ctx.kind==='words'?'先带上这组三个词，通行测过关后就能展开对话。':'通行测达到 80 分，就能和'+lesson().speaker+'展开这段对话。');
      return true;
    }
    return false;
  }
  return {showing,render,handle,plan,hear,visitNpc,select};
})();
