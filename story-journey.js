// Four connected scenes share a persistent cursor, whether entered from the course or the world.
window.StoryJourney=(()=>{
  const chapter=()=>STORY_CHAPTERS[state.lesson];
  const progress=()=>(state.storyJourneys||={})[state.lesson]||=( {scene:0,line:0,phase:'arrival',active:false} );
  const active=()=>Boolean(state.storyJourneys?.[state.lesson]?.active);
  function here(){
    const p=progress(),c=chapter().scenes[p.scene];if(!c)return;
    const id=state.lesson,memory=STORY_KEEPSAKES[id];
    p.echoes||={};
    if(memory?.scene===p.scene&&!Object.hasOwn(p.echoes,p.scene)){
      const origin=[...VOCAB[memory.from],...LESSONS[memory.from-1].words].find(w=>w[0]===memory.word);
      p.echoes[p.scene]=!!origin&&Immersion.has(origin);save();
    }
    return StoryTalk.compose(id,p.scene,p.echoes[p.scene],p.asked?.[p.scene]);
  }
  const action=(op,label,cls='btn',icon='',value='')=>btn('journey-'+op,label,cls,icon,'data-value="'+E(value)+'"');
  const labels=(zh,ja,level=2)=>Immersion.pair(zh,ja,level);
  const text=(zh,ja,level=2)=>Immersion.html(zh,ja,level);
  function redraw(voice=false){
    stopAudio();save();
    if(page!=='story')openPage('story');else renderStage();
    if(voice&&state.auto)hear();
  }
  function enter(end=4,guided=false){
    if(!chapter())return false;
    const p=progress();
    if(p.active&&!guided){
      closeModal();redraw(true);return true;
    }
    if(guided&&p.scene>=end)return false;
    closeModal();
    if(p.scene>=4){
      p.pastReplies={...p.pastReplies,...p.responses};
      Object.assign(p,{scene:0,line:0,phase:'arrival',quote:false,echoes:{},asked:{},responses:{},replyDrafts:{}});}
    Object.assign(p,{active:true,end, guided});
    redraw(true);return true;
  }
  function play(kind,i,rate=1){
    const p=progress(),s=here();if(!s)return;
    const jp=kind==='line'?s.lines[i]?.[1]:s.decision[i+1];if(!jp)return;
    const bank=kind==='line'?s.turns[i].bank:{name:'story',id:state.lesson,key:'choice-'+p.scene+'-'+i};
    playText(jp,rate,bank);
  }
  function turnKey(s,p){return p.phase==='choice'?'decision-'+p.scene:s.turns[p.line]?.bank.key;}
  function yourTurn(s,p){
    return p.phase==='talk'&&s.lines[p.line]?.[0]==='you'&&!p.responses?.[turnKey(s,p)];
  }
  function hear(){
    if(!active())return;
    const p=progress(),s=here();
    if(s&&p.phase==='talk'&&!yourTurn(s,p))play('line',p.line);
  }
  function replyData(s,p){
    if(p.phase==='choice')return {jp:s.decision[1],distractors:s.decision.slice(2,4),play:(rate=1)=>play('choice',0,rate)};
    const [,jp,kana,zh]=s.lines[p.line];
    return {jp,kana,zh,play:(rate=1)=>play('line',p.line,rate)};
  }
  function replyDraft(s,p){
    const key=turnKey(s,p),drafts=p.replyDrafts||={};
    if(!drafts[key]){
      const {jp,distractors}=replyData(s,p);
      drafts[key]=JourneyReply.draft(jp,distractors);save();
    }
    return drafts[key];
  }
  function words(){
    const p=progress(),s=here();if(!s||p.phase!=='talk')return [];
    const [,jp,kana,zh]=s.lines[p.line];
    return CourseVocab.entries({id:state.lesson,turns:[{jp,kana,zh}]},0);
  }
  function quote(jp){
    let out='',at=0;
    for(const [i,item] of words().entries()){
      out+=E(jp.slice(at,item.start))+action('word',E(item.surface),'course-term','',''+i);
      at=item.start+item.surface.length;
    }
    return out+E(jp.slice(at));
  }
  function gloss(i){
    const e=words()[i];if(!e)return;
    Immersion.gloss(e.word,e.id,{name:e.bank,id:e.id,key:e.word[1]});
  }
  function askButton(s){
    return action('ask',E(labels('我想问','聞いてみる',1))+' · '+E(Immersion.level()<2?labels(s.question[3],s.question[1],2):'もう少し詳しく'),'journey-ask','help');
  }
  // Reuse the illustrated town locations when the errand takes the traveler somewhere else.
  const settings=[
    [/庭院|中庭|花园|院子/,4],[/钟楼|钟表店/,5],[/巴士站|站牌|公交站|鸭川|河岸/,6],
    [/邮局|邮便局|邮筒/,8],[/早市|果蔬摊|菜市/,13],[/厨房|灶台|料理台/,15],[/团子|点心摊/,9],
    [/灯塔|灯台/,19],[/船舱|甲板|渡轮|售船票/,20],[/港口|码头|栈桥/,17],[/果园|柠檬园/,22],
    [/车库|检修库/,25],[/雨棚|候车亭|站台|月台/,26],[/驾驶室|电车车厢/,27],[/失物处|招领处/,28],
    [/木工|木材|工作台/,29],[/美术馆|展室|展柜|展厅/,30],[/旧书店|书架/,33],
    [/剧场|后台|舞台|帐篷/,44],[/排练|鼓房|鼓坊/,41],[/海岸|海滩|海鸟/,38],[/防波堤/,39],
    [/放映|小剧场/,32],[/咖啡馆|喫茶|吧台/,1]
  ];
  function artId(){
    if(!active())return state.lesson;
    return backdrop(here()?.place||'');
  }
  function backdrop(place){
    const choose=settings.find(([pattern])=>pattern.test(place));
    // The Kyoto cafe has a distinct doorway, counter, corridor and garden.
    if(state.lesson<5&&/窗边|吧台|窗台|柜台/.test(place))return 2;
    if(state.lesson<5&&/走廊|楼梯/.test(place))return 3;
    return choose?.[1]||state.lesson;
  }
  function render(el){
    if(!active())return false;
    const p=progress(),s=here(),ch=chapter();
    if(!s){p.active=false;save();return false;}
    const foot=(...items)=>'<div class="course-actions">'+items.join('')+'</div>';
    let html='';
    if(p.phase==='arrival'){
      html=(window.TravelWorld?.arrivalHTML(state.lesson,p.scene)||'')+'<h2>'+text(ch.title,ch.titleJa,3)+'</h2><p class="journey-lead">'+text(s.lead,s.leadJa,3)+'</p>'+
        foot(action('talk',labels('走近听听','話を聞く'),'btn primary-btn','phones'),action('notes',labels('看看已有线索','手掛かりを見る',2),'text-button','book'));
    }else if(yourTurn(s,p)){
      const previous=s.lines[p.line-1],current=s.lines[p.line];
      html='<div class="turn-head"><b>'+text('轮到我说','私の番')+'</b></div>'+
        (previous&&previous[0]==='npc'?action('prompt-sound',labels('再听对方','相手の声をもう一度'),'audio-btn','volume'):'')+
        '<p class="journey-lead">'+(Immersion.level()<2?Immersion.mixed(current[3]):text('听懂线索后，用自己的话接下去。','相手に返事をしましょう。'))+'</p>'+
        (Immersion.level()>=2?action('goal-translation',labels(p.quote?'收起提示':'看表达意图',p.quote?'ヒントを閉じる':'意味のヒント'),'text-button')+
          (p.quote?'<p class="translation" data-original-zh>'+E(current[3])+'</p>':''):'')+
        JourneyReply.html(replyDraft(s,p));
    }else if(p.phase==='talk'){
      const [role,jp,kana,zh]=s.lines[p.line],traveler=role==='you';
      const response=p.responses?.[turnKey(s,p)],own=traveler&&response?.text&&response.text!==jp;
      html=(own?'<p class="reply-own" lang="ja">'+E(labels('我说','私の返事'))+' · '+E(response.text)+'</p>':'')+
        '<div class="turn-head"><b>'+E(own?labels('参考回应','返事の例'):traveler?labels('旅行者 · 我','旅人・私'):labels('对方','相手'))+'</b></div>'+
        (state.blind?'<p>'+text('先听听对方说了什么。','まず声を聞いてみましょう。')+'</p>':'<p lang="ja" class="trail-jp">'+quote(jp)+'</p>'+
        (Immersion.level()<2||p.reading?'<p class="course-reading" lang="ja">'+E(kana)+'</p>':'')+
        (p.quote?'<p class="translation" data-original-zh>'+E(zh)+'</p>':Immersion.level()===0?'<p class="translation">'+Immersion.mixed(zh)+'</p>':''))+
        '<div class="trail-play">'+action('sound',icon('volume',15)+' '+E(labels('重听','もう一度聞く',1)),'audio-btn')+action('slow','0.75×','speed-btn')+
        action('hint',E(labels(p.quote?'收起中文':'看中文',p.quote?'訳を閉じる':'中国語で確認')),'text-button')+
        action('reading',labels('读音','読み方'),'text-button')+action('blind',labels(state.blind?'看字幕':'盲听',state.blind?'字幕を見る':'耳だけで聞く'),'text-button')+'</div>'+
        foot(action('next',labels(p.line===s.lines.length-1?'决定怎么做':'继续对话',p.line===s.lines.length-1?'行動を選ぶ':'次のせりふ',1),'btn primary-btn'),action('shadow',labels('我来跟读','声に出す',2),'text-button','mic'),p.line?action('previous',labels('上一句','前のせりふ'),'text-button'):'')+
        (p.line===s.questionAt-1&&!p.asked?.[p.scene]?askButton(s):'');
    }else if(p.phase==='choice'){
      html='<h2>'+text(s.decision[0],s.questionJa,2)+'</h2>'+JourneyReply.html(replyDraft(s,p))+(p.asked?.[p.scene]?'':askButton(s))+
        foot(action('relisten',labels('回听现场','話を聞き直す'),'text-button','phones'),action('notes',labels('查看线索','手掛かりを見る'),'text-button','book'));
    }else{
      const reply=p.responses?.['decision-'+p.scene];
      html=(reply?.text?'<p lang="ja" class="reply-own">'+E(labels('我说','私の返事'))+' · '+E(reply.text)+'</p>'+
        action('result-sound',labels('听参考回应','返事の例を聞く'),'audio-btn','volume'):'')+
        '<h2>'+text(p.scene===3?'委托完成':'线索接上了',p.scene===3?'依頼を終えました':'手掛かりがつながりました',2)+'</h2>'+
        '<p class="journey-lead">'+text(s.decision[4],s.feedbackJa,3)+'</p>'+
        foot(action('continue',labels(p.scene===3?(p.guided?'回到课程':'收进旅行手帖'):p.scene+1===p.end?'回到课程':'去下一个地方',p.scene===3&&!p.guided?'旅の手帳に残す':p.scene+1===p.end?'学習に戻る':'次の場所へ',1),'btn primary-btn','next'),p.scene===3?practiceButton(state.lesson):'');
    }
    el.innerHTML='<section class="course-card journey-card"><div class="course-meta">'+icon('pin',14)+' '+text(s.place,s.placeJa,2)+'</div>'+html+'</section>';
    if(p.phase==='choice'||yourTurn(s,p))JourneyReply.bind(el,replyDraft(s,p));
    return true;
  }
  function notebook(){
    const p=progress(),s=here(),n=Math.min(4,p.scene+(p.phase==='result'?1:0)),ch=chapter();
    openModal(labels('现场手帖','現場の手帳',1),'<section class="course-plan"><h2>'+text(ch.title,ch.titleJa,3)+'</h2>'+
      ch.scenes.slice(0,n).map(scene=>'<article><b>'+text(scene.place,scene.placeJa)+'</b><p>'+text(scene.decision[4],scene.feedbackJa,3)+'</p></article>').join('')+
      (s&&p.phase!=='result'?'<p>'+text(s.lead,s.leadJa,3)+'</p>':'')+practiceButton(state.lesson)+btn('oral-free',labels('练一句','ひとこと練習'),'btn compact','mic')+btn('close',labels('回到现场','現場に戻る'),'btn primary-btn')+'</section>');
  }
  function practiceButton(id){
    return action('practice',labels('换我来接话','自分の言葉で返す',2),'btn compact','mic',id);
  }
  function journalReply(run,key,model){
    const response=run.responses?.[key]||run.pastReplies?.[key];
    if(!response?.text||response.method==='model'||(model&&response.text===model))return '';
    return '<p class="reply-own">'+E(labels('我说','私の返事'))+' · <span lang="ja">'+E(response.text)+'</span></p>';
  }
  function archive(selected){
    if(selected){
      const id=Number(selected),p=state.storyJourneys?.[id],ch=STORY_CHAPTERS[id];if(!p||!ch)return;
      const seen=p.reached||p.scene||0;
      openModal(labels('旅行故事','旅の物語'),'<section class="course-plan"><h2>'+text(ch.title,ch.titleJa,3)+'</h2>'+
        ch.scenes.slice(0,seen).map((s,i)=>'<article><h3>'+text(s.place,s.placeJa)+'</h3><p>'+text(s.decision[4],s.feedbackJa,3)+'</p>'+
          StoryTalk.compose(id,i,p.heardEchoes?.[i]||p.echoes?.[i],p.heardAsks?.[i]).turns.map(t=>journalReply(p,t.bank.key,t.row[1])+'<div class="journey-archive-line"><span lang="ja">'+E(t.row[1])+'</span>'+
            action('archive-audio',icon('volume',14),'audio-btn','',id+'|'+i+'|'+t.bank.key).replace('<button ','<button aria-label="'+E(labels('听这句','この文を聞く'))+'" ')+'</div>').join('')+journalReply(p,'decision-'+i)+'</article>').join('')+
        practiceButton(id)+action('travel',labels(p.scene>=4?'再走一遍':'回到故事',p.scene>=4?'もう一度歩く':'続きを遊ぶ'),'btn primary-btn','',''+id)+'</section>');return;
    }
    const runs=Object.entries(state.storyJourneys||{});
    openModal(labels('旅行故事','旅の物語'),'<section class="course-plan"><h2>'+text('走过的故事','旅で出会った物語',2)+'</h2>'+
      (runs.length?runs.map(([id,p])=>{const c=STORY_CHAPTERS[id];return '<article><small>'+E(labels('第 '+id+' 站','第'+id+'駅'))+'</small><h3>'+text(c.title,c.titleJa,3)+'</h3>'+
        action('archive-one',labels('翻看手帖','手帳を開く'),'btn compact','book',id)+'</article>';}).join(''):
        '<p>'+text('完成故事中的委托，这里就会留下现场线索和对话。','町で聞いた会話と手掛かりを、ここで読み返せます。',2)+'</p>')+'</section>');
  }
  function learnFromReply(s,response){
    const learned=new Map();
    for(const [,jp,kana,zh] of s.lines){
      for(const e of CourseVocab.entries({id:state.lesson,turns:[{jp,kana,zh}]},0)){
        if(e.surface.length>1&&response.includes(e.surface)&&!Immersion.has(e.word))learned.set(wordMemory.identify(e.word),e);
      }
    }
    for(const e of [...learned.values()].slice(0,3))Immersion.learn(e.word,e.id,{name:e.bank,id:e.id,key:e.word[1]});
  }
  function handle(op,value){
    if(op==='practice'){ReplyPractice.open(Number(value)||state.lesson);return;}
    if(op==='archive'||op==='archive-one'){archive(op==='archive-one'?value:null);return;}
    if(op==='travel'){const id=Number(value);if(state.storyJourneys?.[id]){goLesson(id);enter();}return;}
    if(op==='archive-audio'){
      const [lesson,scene,key]=String(value).split('|'),id=Number(lesson),i=Number(scene),run=state.storyJourneys?.[id];
      if(!run||!STORY_CHAPTERS[id]?.scenes[i])return;
      const line=StoryTalk.compose(id,i,run.heardEchoes?.[i]||run.echoes?.[i],run.heardAsks?.[i]).turns.find(t=>t.bank.key===key);
      if(line)playText(line.row[1],1,line.bank);return;
    }
    if(op==='enter'){enter();return;}
    if(op==='notes'){notebook();return;}
    if(!active())return;
    const p=progress(),s=here(),i=Number(value);
    if(op==='talk'||op==='relisten'){p.phase='talk';p.line=0;p.quote=false;redraw(true);return;}
    if(op==='ask'&&(p.phase==='choice'||(p.phase==='talk'&&p.line===s.questionAt-1))){
      (p.asked||={})[p.scene]=true;(p.heardAsks||={})[p.scene]=true;
      p.phase='talk';p.line=s.questionAt;p.quote=false;p.reading=false;
      redraw(true);return;
    }
    if(op.startsWith('build-')&&(p.phase==='choice'||yourTurn(s,p))){
      const ctx=replyData(s,p);
      JourneyReply.handle(op.slice(6),value,replyDraft(s,p),{...ctx,draw:()=>redraw(),accept:(text,method)=>{
        const key=turnKey(s,p);
        (p.responses||={})[key]={text,method};
        delete p.replyDrafts[key];
        if(p.phase==='choice'){
          if(method==='matched')learnFromReply(s,s.decision[1]);
          p.phase='result';
        }
        redraw();
        if(state.auto&&method!=='spoken')ctx.play();
      }});
      return;
    }
    if(op==='result-sound'&&p.phase==='result'){play('choice',0);return;}
    if(op==='continue'&&p.phase==='result'){
      const id=state.lesson,scene=p.scene;
      const advance=()=>{
        if(state.lesson!==id||p.scene!==scene||p.phase!=='result')return;
        const last=scene===3,returnToClass=p.guided;
        if(p.echoes?.[scene])(p.heardEchoes||={})[scene]=true;
        p.scene++;p.reached=Math.max(p.reached||0,p.scene);p.phase='arrival';p.line=0;p.quote=false;p.miss=false;delete p.order;
        if(p.scene>=p.end)p.active=false;
        redraw();
        if(last&&id===48&&window.TravelWorld)TravelWorld.finish();
        else if(last&&!returnToClass)notebook();
      };
      const heard=s.lines.flatMap(([,jp,kana,zh])=>CourseVocab.entries({id,turns:[{jp,kana,zh}]},0).map(e=>e.word));
      if(!window.TravelRecall?.offer(id,scene,advance,heard))advance();
      return;
    }
    if(p.phase!=='talk')return;
    if(op==='prompt-sound'&&p.line>0){play('line',p.line-1);return;}
    if(op==='goal-translation'){p.quote=!p.quote;redraw();return;}
    if(op==='next'&&yourTurn(s,p))return;
    if(op==='next'||op==='previous'){
      if(op==='previous')p.line=Math.max(0,p.line-1);
      else if(p.line+1<s.lines.length)p.line++;else p.phase='choice';
      p.quote=false;p.reading=false;redraw(true);
    }
    if(op==='hint'){p.quote=!p.quote;state.blind=false;redraw();}
    if(op==='reading'){p.reading=!p.reading;state.blind=false;redraw();}
    if(op==='blind'){state.blind=!state.blind;redraw(true);}
    if(op==='word')gloss(i);
    if(op==='sound'||op==='slow')play('line',p.line,op==='slow'?.75:1);
    if(op==='shadow')speakTo(s.lines[p.line].slice(1),()=>redraw(),()=>play('line',p.line));
  }
  return {active,enter,render,handle,hear,artId,backdrop,learnFromReply};
})();
