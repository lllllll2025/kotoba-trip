function reviewSummary(){
  const all=wordMemory.scheduled(),today=SpacedWords.calendarDay();
  const due=all.filter(e=>e.due<=today).length;
  if(due)return '今天有 '+due+' 个词到期，每次复习最多三个。';
  if(!all.length)return '学完第一组词，这里就会排好复习日期。';
  const days=all[0].due-today;
  return (days===1?'明天':days+' 天后')+'会再遇到 '+all.filter(e=>e.due===all[0].due).length+' 个词。';
}
window.openWordReview = (() => {
  const button=(op,text,cls='btn')=>'<button class="'+cls+'" type="button" data-review="'+op+'">'+text+'</button>';
  const near=(due,today)=>due<=today?'今天':due===today+1?'明天':(due-today)+' 天后';
  const mount=html=>{
    openModal('今日复习','<section class="trail-plan word-review">'+html+'</section>');
    body.querySelector('.word-review').onclick=e=>{
      const b=e.target.closest('[data-review]');if(!b)return;
      const op=b.dataset.review;
      if(op==='start')begin(false);
      if(op==='early')begin(true);
      if(op==='resume')exercise();
      if(op==='home')home();
    };
  };
  function home(){
    const all=wordMemory.scheduled(),due=wordMemory.due(),today=SpacedWords.calendarDay();
    const inProgress=state.wordReviewRound;
    mount('<span class="vt-meta">跨课词汇</span><h2>今日复习</h2><p>'+E(reviewSummary())+'</p>'+btn('oral-free','用日语接一句话','btn compact','mic')+
      (inProgress?button('resume','继续上次的 '+inProgress.round.base.length+' 个词','btn primary-btn'):
       due.length?button('start','复习 '+Math.min(3,due.length)+' 个词','btn primary-btn'):
       all.length?button('early','提前温习 '+Math.min(3,all.length)+' 个词','btn'):btn('vocab-study','学本课单词','btn primary-btn','book'))+
      (all.length?'<h3 class="review-upcoming">我的复习安排</h3><ul class="trail-results">'+all.slice(0,6).map(e=>'<li><span lang="ja">'+E(e.w[0])+'</span><small>教材第 '+pad(e.id)+' 课 · '+near(e.due,today)+'</small></li>').join('')+'</ul>':'')+
      '<p class="vt-guide">首次独立想起后，依次在 1、3、7、14、30 天后再练。隔天到期又答对两次，才记为掌握。</p>');
  }
  function begin(early){
    if(state.wordReviewRound){exercise();return;}
    const group=(early?wordMemory.scheduled():wordMemory.due()).slice(0,3);
    if(!group.length){home();return;}
    state.wordReviewRound={entries:Object.fromEntries(group.map(e=>[e.key,e])),round:startRecallRound(group.map(e=>e.key))};
    save();exercise();
  }
  function exercise(){
    const s=state.wordReviewRound;if(!s){home();return;}
    const {round}=s,e=s.entries[round.queue[round.at]];
    mount('<span class="vt-meta">教材第 '+pad(e.id)+' 课 · '+(round.at+1)+' / '+round.queue.length+'</span><h2>'+
      (round.at>=round.base.length?'刚才的词，再试一次':'还记得怎么说吗？')+'</h2><div class="word-recall"></div>');
    attachWordRound(body.querySelector('.word-recall'),round,{
      forms:e.w.slice(0,2),written:e.w[0],reading:e.w[1],meaning:e.w[2],example:WordExamples.detail(e.w,e.id),play:()=>playText(e.w[1],1,e.id),
      onGrade:ok=>wordMemory.grade(e.w,e.id,ok),
      onAdvance:done=>{if(!done){exercise();return;}finish(s);},finishLabel:'查看复习安排'
    });
  }
  function finish(s){
    const today=SpacedWords.calendarDay(),all=new Map(wordMemory.scheduled().map(e=>[e.key,e]));
    delete state.wordReviewRound;save();
    const independent=s.round.answers.slice(0,s.round.base.length).filter(v=>v.correct).length;
    mount('<span class="vt-meta">本轮完成</span><h2>独立想起 '+independent+' / '+s.round.base.length+' 个词</h2>'+
      '<ul class="trail-results">'+s.round.base.map(k=>{const e=all.get(k);return '<li><span lang="ja">'+E(e.w[0])+'</span><small>'+near(e.due,today)+'再复习</small></li>';}).join('')+'</ul>'+
      '<div class="trail-actions">'+btn('close','回到旅程','btn primary-btn')+btn('oral-free','换个场景说一句','btn','mic')+button('home','查看其他词','btn')+'</div>');
  }
  return home;
})();
