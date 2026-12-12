// One retrieval prompt shared by lesson dialogues, word cards, and delayed reviews.
// State is supplied by the caller so an interrupted round can resume in place.
window.mountWordRecall = (host, config) => {
  const {response, forms, written, reading, meaning, play, onGrade, onNext}=config;
  const control=(act,label,cls='btn')=>'<button type="button" data-recall="'+act+'" class="'+cls+'">'+label+'</button>';
  function result(correct){
    if(response.done)return;
    response.done=true;response.correct=correct;
    onGrade(correct);save();draw();
    if(!correct && state.auto)play();
  }
  function draw(){
    const shown=response.shown || response.done;
    const model='<div class="rec-model"><ruby lang="ja">'+E(written)+'<rt>'+E(reading)+'</rt></ruby>'+
      control('play',icon('volume',16)+' 听发音','audio-btn')+'</div>';
    host.innerHTML='<p class="rec-meaning">'+E(meaning)+'</p>'+(config.clue||'')+
      (shown?model:'')+(response.done&&response.typed&&!response.correct?'<p class="rec-context-zh">你刚才输入了「'+E(response.typed)+'」。</p>':'')+(response.done&&config.example?config.example:'')+(response.done?
      '<p class="rec-feedback" role="status">'+(response.correct?'想起来了。':(config.retry===true?'这个词已留在今日复习里。':'记下了，稍后再试一次。'))+'</p>'+
      control('next',E(typeof config.nextLabel==='function'?config.nextLabel():config.nextLabel||'下一个词'),'btn primary-btn'):
      response.shown?'<p class="rec-prompt">和你刚才说的一样吗？</p><div class="rec-actions">'+control('miss','还没想起')+control('right','我说对了','btn primary-btn')+'</div>':
      '<form class="rec-form"><label class="rec-prompt">试着用日语说出来，也可以输入假名或汉字。<input name="answer" lang="ja" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" placeholder="输入日语"></label><button type="submit" class="btn">核对输入</button></form>'+
      '<div class="rec-actions">'+control('spoken','已说出口，核对','btn primary-btn')+control('miss','还想不起来','text-button')+'</div>');
    const form=host.querySelector('form');
    form?.addEventListener('submit',ev=>{
      ev.preventDefault();
      const input=form.elements.answer;
      if(!input.value.trim()){input.focus();return;}
      response.typed=input.value.trim();result(SpacedWords.accepts(input.value,forms));
    });
  }
  host.onclick=e=>{
    const b=e.target.closest('[data-recall]');if(!b||!host.contains(b))return;
    const act=b.dataset.recall;
    if(act==='play'){play();return;}
    if(act==='next'&&response.done){onNext();return;}
    if(response.done)return;
    if(act==='spoken'){response.shown=true;save();draw();}
    if(act==='right'&&response.shown)result(true);
    if(act==='miss')result(false);
  };
  draw();
};
window.startRecallRound = keys => ({base:[...keys],queue:[...keys],at:0,answers:[],retried:[]});
window.attachWordRound = (host,round,config) => {
  const key=round.queue[round.at];
  const retry=round.at>=round.base.length;
  const response=round.answers[round.at] ||= {};
  mountWordRecall(host,{...config,response,retry,
    onGrade:ok=>{if(!retry)config.onGrade(ok);},
    nextLabel:()=>round.at===round.queue.length-1 && (retry||response.correct) ? (config.finishLabel||'查看结果') : '继续',
    onNext:()=>{
      if(!response.correct&&!round.retried.includes(key)){
        round.retried.push(key);round.queue.push(key);
      }
      round.at++;const complete=round.at>=round.queue.length;
      if(!complete)save();config.onAdvance(complete);
    }});
};
