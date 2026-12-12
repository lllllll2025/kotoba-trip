window.CourseQuiz=(()=>{
  const {action,primary,foot,snd,shell}=CourseView;
  const play=m=>{if(m)playText(m.text,1,m.bank);};
  function fresh(ctx){
    const qs=ctx.kind==='review'?ShortCourses.review(ctx.n,ctx.course.errors,state):
      ctx.kind==='exam'?ShortCourses.exam(ctx.n):ShortCourses.gate(ctx.n);
    return {qs,answers:qs.map(()=>null),at:0,base:qs.length,phase:'taking',draft:'',tiles:null,used:[],repeated:[],short:true,
      need:ctx.kind==='exam'?2:ctx.kind==='review'?0:4};
  }
  function test(ctx){
    if(!ctx.step.test){ctx.step.test=fresh(ctx);save();}
    return ctx.step.test;
  }
  function result(t){
    const score=CourseModel.score(t.answers.slice(0,t.base).map(a=>a?.ok??null));
    if(t.short)score.passed=score.right>=t.need&&t.answers.slice(0,t.base).every(Boolean);
    return score;
  }
  function answerPanel(ctx,t,q){
    const answer=t.answers[t.at],audio=q.feedbackAudio||q.audio;
    if(answer)return '<div class="course-feedback '+(answer.ok?'is-right':'is-wrong')+'" role="status"><strong>'+(answer.ok?'答对了':(ctx.kind==='review'?'对照解释再读一遍':'看看这一题的线索'))+'</strong>'+
      (!answer.ok?'<p>你的回答：'+E(answer.given||'想不起来')+'<br>参考答案：'+E(q.solution)+'</p>':'')+'<p>'+E(q.explain)+'</p></div>'+
      foot(audio?snd('quiz-audio','再听一次','feedback'):'',primary('quiz-next',t.answers.slice(t.at+1).every(Boolean)?'查看本轮结果':'下一题'));
    if(q.kind==='choice')return '<div class="course-options">'+q.choices.map((s,i)=>action('quiz-pick','<span>'+String.fromCharCode(65+i)+'</span>'+E(s),'choice','',i)).join('')+'</div>';
    const tiles=t.tiles?'<div class="course-tiles" aria-label="备选假名">'+t.tiles.map((char,i)=>action('quiz-tile',E(char),'course-tile','',i,t.used.includes(i))).join('')+
      action('quiz-clear','清空','text-button')+'</div>':'';
    return '<form data-course-form="quiz" class="course-input-row"><label>你的日语答案<input data-course-input="quiz" lang="ja" maxlength="140" autocomplete="off" spellcheck="false" value="'+E(t.draft)+'" placeholder="假名或汉字"></label><button class="btn primary-btn" type="submit">提交答案</button></form>'+
      tiles+foot(action('quiz-tiles',t.tiles?'收起假名':'用假名拼写','text-button'),action('quiz-forget','这次想不起来','text-button'));
  }
  function view(ctx){
    const t=test(ctx),isReview=ctx.kind==='review';
    const title=ctx.kind==='exam'?'课末小测':isReview?'收尾复习':'词汇通行测';
    const needed=t.short?'答对 '+t.need+' / '+t.base+' 题即可继续':'达到 80 分即可继续';
    if(t.phase==='result'){
      const r=result(t);return shell(title,isReview?'这一轮复习完成了':r.percent+' 分 · '+(r.passed?'通过':'再练一次'),
        '<p class="course-body">'+(isReview?'最初的 '+t.base+' 项中，独立答对 '+r.right+' 项。':'答对 '+r.right+' / '+r.total+' 题。'+(r.passed?'下一步已解锁。':needed+'。先看错项，再试一次。'))+'</p>'+
        foot(isReview?primary('quiz-forward','完成本课'):r.passed?primary('quiz-forward',ctx.kind==='exam'?'开始收尾复习':'进入有声对话'):primary('quiz-repair','重练 '+(r.total-r.right)+' 个错项')));
    }
    if(t.phase==='repair'){
      const indices=t.answers.flatMap((a,i)=>!a.ok?[i]:[]),q=t.qs[indices[t.fix]];
      return shell(title+' · 错项 '+(t.fix+1)+' / '+indices.length,q.prompt,
        '<p class="course-solution" lang="ja">'+E(q.solution)+'</p><p class="course-body">'+E(q.explain)+'</p>'+
        foot(q.playlist?q.playlist.map((_,k)=>snd('quiz-audio','第 '+(k+1)+' 句','repair-'+k)).join(''):(q.feedbackAudio||q.audio)?snd('quiz-audio','听参考','repair'):'',primary('quiz-repair-next',t.fix+1===indices.length?(t.short?'只重做错题':'重新测验'):'下一个错项')));
    }
    const q=t.qs[t.at],a=t.answers[t.at];
    const label=title+' · '+(t.at+1)+' / '+t.qs.length+' · '+q.topic;
    const players=q.playlist?'<div class="course-sounds">'+q.playlist.map((_,i)=>snd('quiz-audio','第 '+(i+1)+' 句',i)).join('')+'</div>':
      q.audio?snd('quiz-audio','播放题目'):'';
    const panel=shell(label,q.prompt,players+answerPanel(ctx,t,q)+(a||isReview?'':'<p class="course-note">'+(t.retry?'正在重做错题 · ':'')+needed+'</p>'));
    return q.kind==='type'?panel.replace('<h2>','<h2 data-meaning-task>'):panel;
  }
  function record(ctx,t,given){
    if(t.phase!=='taking'||t.answers[t.at])return;
    const q=t.qs[t.at],ok=q.kind==='type'?SpacedWords.accepts(given,q.forms):given===q.solution;
    t.answers[t.at]={ok,given};t.draft='';t.tiles=null;t.used=[];
    if(!ok){
      const previous=ctx.course.errors[q.concept];
      ctx.course.errors[q.concept]={question:q,misses:(previous?.misses||0)+1};
      if(ctx.kind==='review'&&!t.short&&!t.repeated.includes(q.concept)){
        t.repeated.push(q.concept);t.qs.push(q);t.answers.push(null);
      }
    }
    if(q.recall){const book=ShortCourses.upgrade(state);book.recalls[q.recall]=(book.recalls[q.recall]||0)+1;}
    if(q.word&&(!ok||q.kind==='type')){
      const hadMiss=t.qs.slice(0,t.at).some((other,i)=>other.concept===q.concept&&t.answers[i]?.ok===false);
      if(!ok||!hadMiss)wordMemory.grade(q.word.w,q.word.origin,ok);
    }
    ctx.draw();
  }
  function hear(ctx){
    const t=test(ctx),q=t.qs[t.at];
    if(t.phase==='taking'&&!t.answers[t.at])play(q.audio||q.playlist?.[0]);
  }
  function handle(op,value,ctx){
    const t=test(ctx),q=t.qs[t.at],r=t.phase==='result'?result(t):null;
    if(op==='quiz-audio'){
      if(value==='repair'||value.startsWith('repair-')){
        const missed=t.qs.filter((_,i)=>t.answers[i]?.ok===false),row=missed[t.fix];play(row?.playlist?.[Number(value.split('-')[1])]||row?.feedbackAudio||row?.audio);
      }else play(value==='feedback'?(q.feedbackAudio||q.audio):q.playlist?q.playlist[Number(value)]:q.audio);
      return;
    }
    if(op==='quiz-forward'&&r&&(ctx.kind==='review'||r.passed)){ctx.forward();return;}
    if(op==='quiz-repair'&&r&&!r.passed&&ctx.kind!=='review'){t.phase='repair';t.fix=0;ctx.draw();return;}
    if(op==='quiz-repair-next'&&t.phase==='repair'){
      if(++t.fix>=t.answers.filter(a=>!a.ok).length){
        if(t.short){
          t.retry=true;t.phase='taking';t.answers=t.answers.map(a=>a.ok?a:null);t.at=t.answers.indexOf(null);
          t.draft='';t.tiles=null;t.used=[];
          for(const [i,q] of t.qs.entries())if(!t.answers[i]&&q.choices)q.choices=CourseModel.shuffle(q.choices);
        }else ctx.step.test=fresh(ctx);
        ctx.draw(true);
      }else ctx.draw();return;
    }
    if(t.phase!=='taking')return;
    if(op==='quiz-next'&&t.answers[t.at]){
      const next=t.answers.findIndex((a,i)=>i>t.at&&!a);
      if(next===-1){
        t.phase='result';
        if(ctx.kind!=='review'){const score=result(t);ctx.step.attempts=(ctx.step.attempts||0)+1;ctx.step.best=Math.max(ctx.step.best||0,score.percent);}
      }else t.at=next;
      t.draft='';t.tiles=null;t.used=[];ctx.draw(true);return;
    }
    if(t.answers[t.at])return;
    if(op==='quiz-pick'&&q.kind==='choice'&&q.choices[Number(value)]!==undefined){record(ctx,t,q.choices[Number(value)]);return;}
    if(q.kind!=='type')return;
    if(op==='quiz-submit'){if(!t.draft.trim()){notify('先输入日语，或用下方的假名拼写。');return;}record(ctx,t,t.draft.trim());}
    if(op==='quiz-forget')record(ctx,t,'');
    if(op==='quiz-tiles'){t.tiles=t.tiles?null:CourseModel.kanaTiles(q.reading);t.used=[];ctx.draw();}
    if(op==='quiz-clear'){t.draft='';t.used=[];ctx.draw();}
    if(op==='quiz-tile'&&t.tiles&&t.tiles[Number(value)]&&!t.used.includes(Number(value))){
      t.used.push(Number(value));t.draft+=t.tiles[Number(value)];ctx.draw();
    }
  }
  return {view,handle,hear,result};
})();
