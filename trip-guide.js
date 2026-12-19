// Each of the 96 lessons owns its two scenes. A pause, map jump or replay of
// the long script must not replace another lesson's partially built reply.
window.TripGuide=(()=>{
  const S=ShortCourses,now=()=>S.current(state);
  const t=(zh,ja,tier=2)=>Immersion.pair(zh,ja,tier);
  const h=(zh,ja,tier=2)=>Immersion.html(zh,ja,tier);
  const action=(op,zh,ja,cls='btn primary-btn',glyph='',v='')=>
    btn('trip-'+op,E(t(zh,ja)),cls,glyph,'data-value="'+E(v)+'"');
  const foot=(...items)=>'<div class="course-actions">'+items.join('')+'</div>';
  const speaker=(name,count='')=>'<div class="trip-cue"><b>'+name+'</b>'+(count?'<small>'+E(count)+'</small>':'')+'</div>';
  function hud(location){
    const label=document.getElementById('trip-location');
    if(!label)return;
    const here=task()?.s;
    const place=location||(here?t(here.place,here.placeJa):lesson().place);
    const n=now();
    label.innerHTML='<b>'+E(place)+'</b><small>'+E(t('第 '+pad(n)+' 课','第'+n+'課'))+' <span> / 96</span></small>';
  }
  function menu(){
    const n=now(),c=S.record(state),travel=page==='walk',inStory=StoryJourney.active();
    const taskHere=task();
    const name=travel?TravelWorld.title():inStory?STORY_CHAPTERS[state.lesson]?.title:
      taskHere?.s?taskHere.ch.title:SHORT_STORIES[n].title;
    const tool=(op,zh,ja,icon)=>btn(op,E(t(zh,ja)),'trip-tool',icon);
    const group=(zh,ja,links)=>'<details class="trip-tools"><summary>'+E(t(zh,ja))+'</summary><div>'+links.join('')+'</div></details>';
    const extras=[
      tool('course-pack','本课词包','この課の単語','book'),
      tool('lesson-notes','语法笔记','文法ノート','pen'),
      tool('oral-free','练一句','声に出す','mic'),
      tool('word-review','今日复习','今日の復習','repeat'),
      tool('rival','反派复习','復習の小屋','flag'),
      tool('course-my-writing','我的造句','自分の文','pen')
    ];
    if(c.stage>=2)extras.push(tool('course-chat','加练长对话','長い会話','phones'));
    const current=travel?t('街头相遇','町の出会い'):taskHere?.s||inStory?t('现场任务','現場の依頼'):
      c.chat?t('长对话','長い会話'):(S.stages[c.stage]?.[1]||t('旅程小结','旅の記録'));
    openModal(t('旅行菜单','旅のメニュー'),'<section class="trip-sheet">'+
      '<small>'+E(t('第 '+pad(n)+' 课','第'+n+'課'))+'　·　'+E(current)+'</small><h2>'+E(name)+'</h2>'+
      (inStory||c.extra||c.chat?btn('course-resume',E(t('回到当前任务','今の課題に戻る')),'btn primary-btn','play'):
        btn('close',E(t('继续旅行','旅を続ける')),'btn primary-btn','play'))+
      '<div class="trip-nav">'+tool('route','旅程地图','旅の地図','map')+tool('journal','学习手帖','学習ノート','book')+
        tool('course-plan','本课进度','この課の進み方','list')+tool('travel-log','声音地图','声の地図','phones')+
        tool('passport','旅行护照','旅のパスポート','stamp')+tool('language','语言与提示','言語とヒント','translate')+'</div>'+
      group('补充练习','追加の練習',extras)+
      group('故事与风景','物語と風景',[tool('journey-archive','回看故事','物語を振り返る','book'),
        tool('journey-enter','完整角色扮演','じっくり会話','mic'),
        tool('course-extra','词汇委托','言葉の依頼','flag'),
        travel?'':tool('trip-view','欣赏风景','景色を見る','sun')])+'</section>');
  }
  function task(){
    if(page!=='story'||StoryJourney.active())return;
    const n=now(),id=state.lesson,c=S.record(state,n);
    if(c.chat||c.extra||c.stage!==S.stages.length)return;
    const from=S.locate(n).side*2,ch=STORY_CHAPTERS[id];
    const old=state.storyJourneys?.[id];
    if(!c.errand){
      // Older saves may already contain this station's four completed scenes.
      const scene=Math.max(from,Math.min(from+2,old?.reached||0));
      c.errand={scene,line:0,phase:'lead',answers:{}};
      save();
    }
    const a=c.errand,s=a.scene<from+2?ch.scenes[a.scene]:null;
    return {n,c,id,from,ch,s,a};
  }
  function artId(){
    const x=task();
    return x?.s?StoryJourney.backdrop(x.s.place):null;
  }
  function line(x){
    const {s,a,id}=x;
    const memory=window.STORY_KEEPSAKES?.[id],i=a.line;
    const count=s.lines.length+(a.echo&&memory?.scene===a.scene?memory.lines.length:0);
    const j=i-s.lines.length,key=j>=0?'memory-'+j:'line-'+a.scene+'-'+i;
    return {row:j>=0?memory.lines[j]:s.lines[i],bank:{name:'story',id,key},count};
  }
  function hear(rate=1){
    const x=task();if(!x?.s)return;
    if(x.a.phase==='listen'){
      const {row,bank}=line(x);playText(row[1],rate,bank);
      if(x.a.line+1<line(x).count){
        const next=line({...x,a:{...x.a,line:x.a.line+1}});
        warmVoice(next.row[1],next.bank);
      }
    }else if(x.a.phase==='answer'||x.a.phase==='result'){
      playText(x.s.decision[1],rate,{name:'story',id:x.id,key:'choice-'+x.a.scene+'-0'});
    }
  }
  function linked(row,at){
    const [,jp,kana,zh]=row;
    const entries=CourseVocab.entries({id:state.lesson,turns:[{jp,kana,zh}]},0);
    if(at!==undefined)return entries[at];
    let prev=0,markup='';
    for(const [i,e] of entries.entries()){
      markup+=E(jp.slice(prev,e.start))+btn('trip-word',E(e.surface),'course-term','','data-value="'+i+'"');
      prev=e.start+e.surface.length;
    }
    return markup+E(jp.slice(prev));
  }
  function nextText(x){
    if(x.n%2)return t('开始第 '+pad(x.n+1)+' 课','第'+(x.n+1)+'課へ');
    const person=TravelWorld.second(x.id);
    return t('听'+person.name[0]+'的口信',person.name[1]+'さんの伝言を聞く');
  }
  function pendingRecall(){
    const x=task();
    return x?.a.phase==='result'&&!!state.travelRecall?.pending?.['s'+x.id+'-'+x.a.scene]?.inline;
  }
  function interlude(x,restore=false){
    const {id,a,n}=x,scene=a.scene;
    const advance=()=>{
      if(state.lesson!==id||now()!==n||a.phase!=='result'||a.scene!==scene)return;
      archive(x);draw();
    };
    if(id>1&&window.TRAVEL_SAMPLES&&TravelRecall.guided(id,scene,advance,restore))return true;
    if(!restore)advance();
    return false;
  }
  function render(el){
    const x=task();if(!x)return false;
    if(pendingRecall()&&interlude(x,true))return true;
    const {id,s,a,ch,n,from,c}=x;
    let html='';
    const advance=btn('trip-finish',E(nextText(x)),'btn primary-btn');
    if(!s){
      html=speaker(h('本课已完成','この課は終了しました'))+'<h2>'+E(SHORT_STORIES[n].title)+'</h2>'+foot(advance);
    }else if(a.phase==='lead'){
      const first=a.scene===from,r=c.steps[5]?.test;
      const score=first&&r?CourseQuiz.result(r):null;
      const tag=first?t('第 '+pad(n)+' 课已学完','第'+n+'課を学びました'):t('新线索','新しい手掛かり');
      html=speaker(E(tag),score?t('小测 '+score.right+' / '+score.total,'テスト '+score.right+' / '+score.total):'')+
        '<h2>'+h(ch.title,ch.titleJa,3)+'</h2><p class="trip-lead">'+h(s.lead,s.leadJa,3)+'</p>'+
        foot(action('listen',id===1&&!a.scene?'帮美咲认人':'听听现场的对话','現場の声を聞く','btn primary-btn','phones'));
    }else if(a.phase==='listen'){
      const {row,count}=line(x),[who,jp,kana,zh]=row;
      const last=a.line===count-1;
      const whoName=who==='you'?t('我 · 跟着说','私・まねして言う'):t('对方','相手');
      const sub=a.sub??Immersion.level()===0;
      html=speaker(E(whoName),(a.line+1)+' / '+count)+
        (state.blind&&!sub?'<p class="trip-lead">'+h('听听这句日语。','声を聞きましょう。')+'</p>':
          '<p class="trail-jp" lang="ja">'+linked(row)+'</p>'+
          (sub||Immersion.level()<2?'<p class="course-reading" lang="ja">'+E(kana)+'</p>':'')+
          (sub?'<p class="translation" '+(a.sub?'data-original-zh':'')+'>'+(a.sub?E(zh):Immersion.mixed(zh))+'</p>':''))+
        foot(action('sound','重听','もう一度','audio-btn','volume'),action('slow','慢速','ゆっくり','text-button'),
          action('sub',sub?'收起中文':'看中文',sub?'訳を閉じる':'中国語','text-button'),
          action('line',last?'我来回应':'下一句',last?'返事をする':'次のひと言'));
    }else if(a.phase==='answer'){
      const q=s.decision;
      if(!a.draft){a.draft=JourneyReply.draft(q[1],q.slice(2,4));save();}
      html=speaker(h('轮到你了','あなたの番です'))+'<h2>'+h(q[0],s.questionJa,2)+'</h2>'+
        JourneyReply.html(a.draft,'trip-build-')+
        '<div class="trip-playback">'+action('replay','再听一遍现场','会話を聞き直す','text-button','phones')+'</div>';
    }else if(a.phase==='result'){
      const last=a.scene===from+1,answer=a.answers[a.scene];
      html=speaker(h(last?'这一步完成了':'找到线索了',last?'できました':'手掛かりを見つけました'))+
        '<p class="trail-jp" lang="ja">'+E(answer?.text||s.decision[1])+'</p>'+
        '<p class="trip-lead">'+h(s.decision[4],s.feedbackJa,3)+'</p>'+
        foot(action('sound','听示范','例を聞く','audio-btn','volume'),last?advance:
          action('continue',id===1&&a.scene===0?'去窗边认人':'跟着线索走','手掛かりをたどる'));
    }
    el.innerHTML='<section class="course-card trip-task" data-phase="'+E(s?a.phase:'done')+'">'+html+'</section>';
    if(a.phase==='answer'&&a.draft)JourneyReply.bind(el,a.draft);
    return true;
  }
  function draw(voice=false){
    stopAudio();save();renderStage();
    const panel=document.getElementById('stage-content');if(panel)panel.scrollTop=0;
    if(voice&&state.auto)hear();
  }
  function archive(x){
    const {id,a}=x,scene=a.scene;
    const p=(state.storyJourneys||={})[id]||={scene:0,line:0,phase:'arrival',active:false};
    p.reached=Math.max(p.reached||0,scene+1);
    (p.responses||={})['decision-'+scene]=a.answers[scene];
    if(a.echo)(p.heardEchoes||={})[scene]=true;
    Object.assign(a,{scene:scene+1,line:0,phase:'lead',echo:false});
    delete a.sub;delete a.draft;save();
  }
  function next(x){
    if(x.n%2)LessonCourse.select(x.n+1,true);
    else TravelWorld.farewell();
  }
  function handle(op,value){
    if(op==='menu'){menu();return;}
    if(op==='view'){closeModal();toggleLook();return;}
    const x=task();if(!x)return;
    const {id,s,a}=x;
    if(op==='finish'&&!s){next(x);return;}
    if(!s)return;
    if(op==='sound'||op==='slow'){hear(op==='slow'?.75:1);return;}
    if(op==='listen'&&a.phase==='lead'||op==='replay'&&a.phase==='answer'){
      const m=window.STORY_KEEPSAKES?.[id];
      const previous=m?.scene===a.scene&&VOCAB[m.from]?.find(w=>w[0]===m.word);
      a.echo=!!previous&&Immersion.has(previous);
      a.phase='listen';a.line=0;delete a.sub;draw(true);return;
    }
    if(a.phase==='listen'){
      if(op==='sub'){a.sub=!(a.sub??Immersion.level()===0);draw();return;}
      if(op==='word'){
        const e=linked(line(x).row,Number(value));
        if(e)Immersion.gloss(e.word,e.id,{name:e.bank,id:e.id,key:e.word[1]});
        return;
      }
      if(op==='line'){
        if(a.line+1<line(x).count)a.line++;
        else a.phase='answer';
        delete a.sub;draw(a.phase==='listen');
      }
      return;
    }
    if(a.phase==='answer'&&op.startsWith('build-')&&a.draft){
      const q=s.decision;
      JourneyReply.handle(op.slice(6),value,a.draft,{jp:q[1],distractors:q.slice(2,4),play:hear,draw,accept:(text,method)=>{
        a.answers[a.scene]={text,method};a.phase='result';delete a.draft;
        if(method==='matched')StoryJourney.learnFromReply(s,text);
        draw(method!=='spoken');
      }});
      return;
    }
    if(a.phase!=='result')return;
    if(op==='continue'&&a.scene===x.from){
      interlude(x);
      return;
    }
    if(op==='finish'&&a.scene===x.from+1){archive(x);next(x);}
  }
  return {handle,render,hud,artId,hear,task,pendingRecall};
})();
