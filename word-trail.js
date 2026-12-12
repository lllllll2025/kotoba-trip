// Two short, replayable assignments sit inside each illustrated story location.
window.WordTrail = (() => {
  const tasks=()=>WORD_TASKS[state.lesson];
  const path=()=>{
    state.wordPaths ||= {};
    return state.wordPaths[state.lesson] ||= {current:null,mainStarted:false,missions:{}};
  };
  const chosen=()=>path().current;
  const active=()=>Number.isInteger(chosen());
  const showing=()=>active()||(!path().mainStarted && progress().phase==='talk' && progress().line===0);
  const words=t=>t.turns.map(turn=>turn.word[0]).join(' · ');
  const action=(op,label,cls='btn',glyph='',value='')=>btn('trail-'+op,label,cls,glyph,'data-value="'+E(value)+'"');
  const wrap=(top,title,html)=>'<section class="trail-stage"><div class="trail-meta">'+top+'</div><h2>'+E(title)+'</h2>'+html+'</section>';
  const footer=(html)=>'<div class="trail-actions">'+html+'</div>';
  const badge=(txt)=>'<span class="trail-badge">'+E(txt)+'</span>';
  const next=()=>tasks().findIndex((_,index)=>!path().missions[index]?.done);
  const buttons=(html)=>'<div class="trail-choices">'+html+'</div>';
  const blank='<span class="word-blank" aria-label="填词处">＿＿</span>';
  function redraw(){
    stopAudio();save();
    if(page==='story')renderStage();else openPage('story');
    const stage=document.querySelector('#stage-content');
    if(stage)stage.scrollTop=0;
  }
  function gradeWord(w,id,ok){wordMemory.grade(w,id,ok);}
  function sample(turn,rate=1){
    playText(turn.line.full,rate,{name:'errands',id:state.lesson,key:turn.clip});
  }
  function voiceCurrent(){
    if(!state.auto||!active())return;
    const m=path().missions[chosen()],turn=tasks()[chosen()].turns[m.pos];
    if(m.step==='preview')playText(turn.word[1],1,state.lesson);
    if(m.step==='talk')sample(turn);
  }
  function mainStory(){
    closeModal();path().current=null;path().mainStarted=true;redraw();
    if(progress().phase==='talk'&&currentTurn()[0]==='npc')autoPlay(currentTurn()[1]);
  }
  function shuffled(list){
    const copy=[...list];
    for(let i=copy.length-1;i>0;i--){const at=Math.floor(Math.random()*(i+1));[copy[i],copy[at]]=[copy[at],copy[i]];}
    return copy;
  }
  function start(index){
    if(!tasks()[index])return;
    closeModal();
    const p=path();p.current=index;
    let m=p.missions[index];
    if(!m||m.step==='done'){
      m=p.missions[index]={step:'preview',pos:0,order:shuffled([1,2,3]),wrong:[],done:!!m?.done};
      if(!p.bridgeOffered){
        const old=wordMemory.scheduled().find(e=>e.id!==state.lesson);
        p.bridgeOffered=true;
        if(old){m.step='bridge';m.bridge=old;m.bridgeAnswer={};}
      }
    }
    redraw();voiceCurrent();
  }
  function plan(){
    const p=path(),l=lesson(),due=wordMemory.due().length;
    openModal('本课学习计划','<div class="trail-plan"><span class="vt-meta">教材第 '+pad(l.id)+' 课 · '+E(l.place)+'</span><h2>'+E(l.title)+'</h2>'+
      '<p>挑一件事做。每个委托只带三个词，做到哪里都会保存。</p><div class="trail-list">'+
      tasks().map((t,i)=>{
        const m=p.missions[i],label=m?.step==='done'?'再玩一次':m?'接着学':'开始委托';
        return '<article><div><small>词汇委托 '+(i+1)+' / 2'+(m?.done?' · 已完成':'')+'</small><h3>'+E(t.title)+'</h3><p lang="ja">'+E(words(t))+'</p></div>'+
          action('start',label,'btn compact','',i)+'</article>';
      }).join('')+'</div>'+
      '<div class="trail-list"><article><div><h3>本课教材词</h3><p>'+VOCAB[l.id].length+' 个词条，每轮最多学三个。</p></div>'+btn('vocab-study','去学词','btn compact','book')+'</article>'+
      '<article><div><h3>今日复习</h3><p>'+E(reviewSummary())+'</p></div>'+btn('word-review',due?'复习 '+Math.min(3,due)+' 词':'查看安排','btn compact','repeat')+'</article></div>'+
      footer(action('main',progress().phase==='complete'?'回到主线结尾':'进入主线故事','btn primary-btn','play')+btn('course-plan','本课学习顺序','text-button','flag')+btn('quest','原版任务与护照','text-button','flag'))+'</div>');
  }
  function render(el){
    if(!showing())return false;
    if(!active()){
      const index=Math.max(0,next()),t=tasks()[index];
      el.innerHTML=wrap(badge('词汇委托')+'<span>'+E(lesson().speaker)+' · 教材第 '+pad(state.lesson)+' 课</span>',t.title,
        '<p class="trail-intro">这次只带三个词去和'+E(lesson().speaker)+'交谈。</p><div class="trail-tokens">'+
        t.turns.map(({word:w})=>'<span lang="ja">'+E(w[0])+'</span>').join('')+'</div>'+
        footer(action('start','开始小委托','btn primary-btn','',index)+action('main','先听主线对话','text-button','play')));
      return true;
    }
    const i=chosen(),p=path(),m=p.missions[i],t=tasks()[i],turn=t.turns[m.pos],tag=badge('词汇委托 '+(i+1))+'<span>'+E(t.title)+'</span>';
    if(m.step==='bridge'){
      const b=m.bridge;
      el.innerHTML=wrap(badge('旧词再会')+'<span>来自第 '+pad(b.id)+' 课</span>','出发前，还记得这个词吗？','<div class="word-recall"></div>'+action('bridge-end','先学这次的新词','text-button'));
      mountWordRecall(el.querySelector('.word-recall'),{response:m.bridgeAnswer,forms:b.w.slice(0,2),written:b.w[0],reading:b.w[1],meaning:b.w[2],
        play:()=>playText(b.w[1],1,b.id),onGrade:ok=>gradeWord(b.w,b.id,ok),onNext:bridgeEnd,nextLabel:'带上新词',retry:true});
    }else if(m.step==='preview'){
      const w=turn.word;
      el.innerHTML=wrap(tag,'带上这三个词','<div class="trail-word"><div><small>新词 '+(m.pos+1)+' / 3</small><p lang="ja"><ruby>'+E(w[0])+'<rt>'+E(w[1])+'</rt></ruby></p><span>'+E(w[2])+'</span></div>'+
        action('audio',icon('volume',18)+' 听发音','audio-btn')+'</div>'+
        footer(action('advance',m.pos===2?'去听对话':'下一个词','btn primary-btn')+action('plan','回到学习计划','text-button')));
    }else if(m.step==='talk'){
      const who=m.pos===1?'旅行者 · 我':lesson().speaker;
      const line=turn.line;
      el.innerHTML=wrap(tag,who,'<div class="trail-talk">'+(state.blind?'<p class="blind-hint">'+icon('phones',20)+' 听听这句话</p>':
        '<p class="trail-jp" lang="ja">'+E(line.before)+'<button class="trail-hot" data-action="trail-gloss" aria-label="查看 '+E(line.focus)+' 的词义">'+E(line.focus)+'</button>'+E(line.after)+'</p><p class="reading-line" lang="ja">'+E(turn.phonetic.full)+'</p>'+
        (m.translated?'<p class="translation">'+E(turn.zh)+'</p>':''))+'</div>'+
        '<div class="trail-play">'+action('audio',icon('volume',16)+' 重听','audio-btn')+action('slow','0.75×','speed-btn')+
        action('blind',state.blind?'看字幕':'盲听','text-button')+(!state.blind?action('translation',m.translated?'收起译文':'看译文','text-button'):'')+
        (m.pos===1?action('speak','录下我的回应','text-button','mic'):'')+'</div>'+
        footer('<small>对话 '+(m.pos+1)+' / 3</small>'+action('advance',m.pos===2?'做个决定':'继续对话','btn primary-btn')));
    }else if(m.step==='decision'){
      const q=t.decision;
      el.innerHTML=wrap(tag,q[0],buttons(m.order.map((n,at)=>action('pick','<span>'+String.fromCharCode(65+at)+'</span>'+E(q[n]),
        'choice '+(m.passed&&n===1?'correct':m.wrong.includes(n)?'wrong':''),'',n)).join(''))+
        (m.passed?'<p class="rec-feedback" role="status">'+E(q[4])+'</p>':m.wrong.length?'<p class="rec-feedback" role="status">再听听关键线索，选一次。</p>':'')+
        footer(action('relisten','重听这段对话','text-button','phones')+(m.passed?action('advance','试着说出三个词','btn primary-btn') :'')));
    }else if(m.step==='recall'){
      const round=m.round,idx=round.queue[round.at],item=t.turns[idx],w=item.word;
      // If a word occurs twice in this sentence, hide both occurrences.
      const masked=[item.line.before,item.line.after].map(s=>E(s).split(E(item.line.focus)).join(blank));
      const clue='<p lang="ja" class="rec-context">'+masked[0]+blank+masked[1]+'</p><p class="rec-context-zh">'+E(item.zh)+'</p>';
      el.innerHTML=wrap(tag,round.at>=3?'再想一次':'把词放回原句','<small class="trail-counter">'+(round.at+1)+' / '+round.queue.length+'</small><div class="word-recall"></div>');
      attachWordRound(el.querySelector('.word-recall'),round,{forms:[item.line.focus,item.phonetic.focus],written:item.line.focus,reading:item.phonetic.focus,
        meaning:w[2],clue,play:()=>sample(item),onGrade:ok=>gradeWord(w,state.lesson,ok),
        onAdvance:done=>{if(done){m.step='done';m.done=true;}redraw();},finishLabel:'收好这次的词'});
    }else{
      const later=next();
      el.innerHTML=wrap(badge('委托完成')+'<span>'+E(lesson().place)+'</span>',t.title,
        '<ul class="trail-results">'+t.turns.map(({word:w})=>'<li><span lang="ja">'+E(w[0])+'</span><small>'+E(dueLabel(w))+'</small></li>').join('')+'</ul>'+
        footer(action('main','回到主线故事','btn primary-btn','play')+(later>=0?action('start','下一个小委托','btn','',later):'')+action('plan','本课计划','text-button')));
    }
    return true;
  }
  function dueLabel(w){
    const r=state.vocabLearning?.records[wordMemory.identify(w)]?.review;
    if(!r)return '待练习';
    const days=r.due-SpacedWords.calendarDay();
    return days<=0?'今天再练':days===1?'明天再遇':days+' 天后再遇';
  }
  function bridgeEnd(){
    const m=path().missions[chosen()];m.step='preview';m.pos=0;redraw();voiceCurrent();
  }
  function handle(op,value){
    if(op==='plan'){plan();return;}
    if(op==='start'){start(Number(value));return;}
    if(op==='main'){mainStory();return;}
    if(!active())return;
    const i=chosen(),m=path().missions[i],t=tasks()[i],turn=t.turns[m.pos];
    if(op==='audio'||op==='slow'){
      if(m.step==='preview')playText(turn.word[1],1,state.lesson);else sample(turn,op==='slow'?.75:1);return;
    }
    if(op==='bridge-end'){bridgeEnd();return;}
    if(op==='blind'){state.blind=!state.blind;redraw();return;}
    if(op==='translation'){m.translated=!m.translated;redraw();return;}
    if(op==='gloss'){
      const w=turn.word;
      openModal('这句生词','<div class="trail-plan"><h2 lang="ja">'+E(turn.line.focus)+'</h2><p lang="ja">'+E(turn.phonetic.focus)+'</p><p>'+E(w[2])+'</p>'+
        (turn.line.focus!==w[0]?'<p>教材词形 <b lang="ja">'+E(w[0])+'</b>（'+E(w[1])+'）</p>':'')+footer(action('audio','听整句','btn','volume')+
        action('store',hasVocabEntry(w)?'已收入生词本':'加入生词本','btn','bookmark'))+'</div>');return;
    }
    if(op==='store'){addVocabEntry(turn.word,state.lesson);handle('gloss');return;}
    if(op==='speak'){speakTo([turn.line.full,turn.phonetic.full,turn.zh],()=>{notify('这句回应练好了。');},()=>sample(turn));return;}
    if(op==='relisten'){m.step='talk';m.pos=0;m.translated=false;redraw();voiceCurrent();return;}
    if(op==='pick'&&m.step==='decision'&&!m.passed){
      const n=Number(value);if(!m.order.includes(n))return;
      if(n===1)m.passed=true;else if(!m.wrong.includes(n))m.wrong.push(n);
      redraw();return;
    }
    if(op!=='advance')return;
    if(m.step==='preview'||m.step==='talk'){
      if(m.pos===2){m.step=m.step==='preview'?'talk':'decision';m.pos=0;}else m.pos++;
      m.translated=false;
    }else if(m.step==='decision'&&m.passed){m.step='recall';m.round=startRecallRound(shuffled([0,1,2]));}
    redraw();voiceCurrent();
  }
  return {render,showing,plan,handle};
})();
