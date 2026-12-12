// The editor files one lead per station. Visits and drafts remain available when a lead changes.
window.TravelWorld=(()=>{
  const routes={people:['居民的故事','町の人の話'],places:['沿途的风景','旅先の風景'],craft:['手艺人的声音','手仕事の音']};
  const routeInk={people:'book',places:'compass',craft:'pen'};
  const field=id=>state.travelMap.stations[id]||={x:50,visits:{},drafts:{}};
  function map(){
    return state.travelMap||={stations:{},letters:{},endings:{}};
  }
  const t=(zh,ja)=>Immersion.pair(zh,ja,2);
  const h=pair=>Immersion.html(...pair,2);
  const b=(op,zh,ja,cls='btn',glyph='',value='')=>btn('travel-'+op,E(t(zh,ja)),cls,glyph,'data-value="'+E(value)+'"');
  const title=['町の声地図','町の声地図'];
  const objective=['美咲想请你替商店街做一张能听的地图。一路拜访居民，每站挑一段声音，最后回京都办一场试听会。','商店街のために、耳で歩ける地図を作りましょう。各地で出会った人から一つずつ音を選び、京都で試聴会を開きます。'];
  const names={美咲:0,千夏:5,修:6,栞:5,健:7,葵:0,澪:5,奏:7,紬:5,陸:7,陽子:2,直人:3,凪:5,真帆:5,森:6,千春:4,春江:2,陽:7,文子:2,明:3,泉:4,匠:3,律:1,渚:5,航:7};
  const hubId=id=>[1,1,2,3,4,5,6,7,8,9,10,id<47?11:12][Math.ceil(id/4)-1];
  function previous(id){
    for(let i=id-1;i>0;i--){const chosen=map().stations[i]?.pick;if(chosen)return TRAVEL_STOPS[i].find(c=>c.key===chosen);}
  }
  function contacts(id){
    const s=field(id),base=TRAVEL_STOPS[id],prev=previous(id);
    if(prev&&s.originPick!==prev.key&&!(s.active&&s.active===s.letter)){
      const key='letter-'+Math.floor((id-1)/12)+'-'+prev.route;
      s.originPick=prev.key;
      if(s.letter!==key)s.letter=map().letters[key]?null:key;
      s.from=prev.name;save();
    }
    return TRAVEL_CONTACTS[s.letter]?[...base,TRAVEL_CONTACTS[s.letter]]:base;
  }
  function clip(id,contact,line){
    return {name:'travel',id:contact.key.startsWith('letter-')?'letters':id,key:contact.key+'-'+line};
  }
  function terms(line){
    const [jp,kana,zh]=line;
    return CourseVocab.entries({id:state.lesson,turns:[{jp,kana,zh}]},0);
  }
  function sentence(line){
    const [jp]=line;let out='',at=0;
    terms(line).forEach((e,index)=>{
      out+=E(jp.slice(at,e.start))+btn('travel-word',E(e.surface),'course-term','','lang="ja" data-value="'+index+'"');
      at=e.start+e.surface.length;
    });
    return out+E(jp.slice(at));
  }
  function personVoice(contact,n,rate=1,after){
    playText(contact.lines[n][0],rate,clip(state.lesson,contact,n),after);
  }
  function arrivalHTML(id,scene){
    return '<div class="travel-invite">'+(id===1&&scene===0?'<p>'+h(objective)+'</p>':'')+
      b('open','到街上找人','町の人を訪ねる','btn compact','compass')+'</div>';
  }
  function coords(length){return length===3?[18,79,50]:[22,78];}
  let moveTimer,walkTicket=0;
  function open(){
    map();openPage('walk');
  }
  function courseNumber(){
    const book=ShortCourses.upgrade(state),here=ShortCourses.current(state),other=here%2?here+1:here-1;
    return book.finished[here]&&!book.finished[other]?other:here;
  }
  function toCourse(){LessonCourse.select(courseNumber());}
  function travelNext(){
    if(state.lesson>=48){finish();return;}
    state.lesson++;save();open(); 
  }
  function draw(focus){
    map().open=true;const id=state.lesson,s=field(id),group=contacts(id),c=group.find(v=>v.key===s.active);
    document.body.classList.add('immersive');
    const oldScroll=main.querySelector('.travel-land')?.scrollLeft;
    document.body.classList.toggle('travel-street',true);
    const pos=coords(group.length),here=group.find(v=>v.key===s.pick);
    const backdrop=c?(c.art===1?'assets/kyoto-wide.webp':c.art?'assets/scene-'+c.art+'.webp':'assets/walk-hub-'+hubId(id)+'.webp'):'assets/walk-hub-'+hubId(id)+'.webp';
    const markers=group.map((v,i)=>{
      const sprite=v.sprite??names[v.name[1]]??5;
      const tag=s.pick===v.key?t('已收录','採録済み'):s.visits[v.key]?t('已拜访','訪問済み'):t('交谈','話す');
      return '<button class="travel-person" type="button" data-action="travel-visit" data-value="'+i+'" style="--pos:'+pos[i]+'%" aria-label="'+E(t('走近','近くへ')+' '+t(...v.name))+'">'+
        '<span class="travel-name"><b>'+E(t(...v.name))+'</b><small>'+E(t(...v.place))+'</small></span><img alt="" draggable="false" src="assets/walk-folk-'+sprite+'.webp"><span class="travel-tag">'+E(tag)+'</span></button>';
    }).join('');
    main.innerHTML='<div class="travel-backdrop'+(c?' closeup':'')+'" style="background-image:url('+backdrop+')"></div>'+
      (!c?'<div class="travel-land"><div class="travel-field" style="background-image:url('+backdrop+')" tabindex="0" role="group" aria-label="'+E(t('街景，按左右键走动，回车交谈','町の風景。左右キーで歩き、Enterで話す'))+'">'+markers+
        '<img class="travel-avatar" alt="'+E(t('旅行者','旅人'))+'" draggable="false" src="assets/walk-traveler.webp" style="--x:'+s.x+'%"></div></div>':'')+
      '<section class="travel-legend"><span>'+icon('pin',15)+' '+E(chapter()[0])+' · '+E(t('第 '+id+' 站','第'+id+'駅'))+'</span><h1>'+h(c?c.place:title)+'</h1></section>'+
      '<div class="travel-dock"><nav class="travel-toolbar" aria-label="'+E(t('旅行工具','旅の道具'))+'">'+
      b('log','声音手帐','音の手帳','hud-small','book')+btn('oral-free',E(t('练一句','ひとこと練習')),'hud-small','mic')+
      (id>1?b('review','旧词委托','ことばの依頼','hud-small','phones'):'')+
      b('course','第 '+pad(courseNumber())+' / 96 课','第'+courseNumber()+'課 / 96','hud-small short-pin','flag')+'</nav>'+
      '<article class="world-dialog travel-card" id="travel-card">'+(c?conversation(s,c):street(id,s,group,here))+'</article></div>';
    save();
    if(c&&s.turn===1)JourneyReply.bind(main,s.drafts[c.key]);
    if(!c){
      const land=main.querySelector('.travel-land'),surface=land.firstElementChild;
      if(oldScroll!=null)land.scrollLeft=oldScroll;
      else land.scrollLeft=(surface.offsetWidth-land.offsetWidth)*s.x/100;
      surface.onclick=e=>{
        if(e.target.closest('button'))return;
        const rect=surface.getBoundingClientRect();
        walk((e.clientX-rect.left)/rect.width*100,true);
      };
      surface.onkeydown=e=>{
        if(e.target!==surface)return;
        if(['ArrowLeft','ArrowRight'].includes(e.key)){
          e.preventDefault();walk(s.x+(e.key==='ArrowRight'?5:-5),false);
        }else if(e.key==='Enter'){
          const i=nearest(s.x,pos);if(Math.abs(s.x-pos[i])<=18){e.preventDefault();visit(i);}
        }
      };
    }
    if(focus)main.querySelector(focus)?.focus({preventScroll:true});
  }
  function street(id,s,group,chosen){
    const prev=previous(id);
    const premise=!prev?objective:[prev.name[0]+'托你带上的「'+prev.clue[0]+'」已经收进手帐。今天要把哪段声音接在它后面？',prev.name[1]+'さんの「'+prev.clue[1]+'」を手帳に入れました。今日はどんな音を続けますか。'];
    return '<div class="travel-meta">'+icon('compass',14)+' '+E(t('街头探访','町を歩く'))+'</div><p class="travel-intro">'+h(premise)+'</p>'+
      (s.letter&&!map().letters[s.letter]?'<p class="travel-message">'+h([s.from[0]+'捎来口信，'+TRAVEL_CONTACTS[s.letter].name[0]+'也在这条街上等你。',s.from[1]+'さんから伝言です。'+TRAVEL_CONTACTS[s.letter].name[1]+'さんもこの通りで待っています。'])+'</p>':'')+
      '<div class="travel-person-links">'+group.map((c,i)=>b('visit','找'+c.name[0],c.name[1]+'さんへ','btn compact',routeInk[c.route],i)).join('')+'</div>'+
      '<div class="travel-bottom">'+b('story','故事委托','物語の依頼','text-button','flag')+
      (!chosen?b('course','学第 '+pad(courseNumber())+' 课 · '+SHORT_STORIES[courseNumber()].title,'第'+courseNumber()+'課を学ぶ','btn primary-btn','play'):'')+
      (chosen?b('next',id<48?'去下一站':'去京都试听会',id<48?'次の駅へ':'京都の試聴会へ','btn primary-btn','ticket'):'')+'</div>';
  }
  function conversation(s,c){
    const n=s.turn??0,row=c.lines[Math.min(n,2)];
    const meta='<div class="travel-meta">'+icon(routeInk[c.route],16)+' '+E(t(...routes[c.route]))+' <span>／</span> '+E(t(...c.name))+'</div>';
    if(n===1){
      s.drafts[c.key]||=JourneyReply.draft(row[0]);save();
      return meta+'<h2>'+E(t('轮到你回应','あなたの返事'))+'</h2><p class="travel-cue">'+(Immersion.level()<2||s.cue?(s.cue?'<span data-original-zh>'+E(row[2])+'</span>':Immersion.mixed(row[2])):E(t('听提示，试着用日语接话。','ヒントを聞いて、自分の言葉で返しましょう。')))+
        (Immersion.level()>=2?b('cue',s.cue?'收起意思':'看中文意思',s.cue?'訳を閉じる':'中国語の意味','text-button'):'')+'</p>'+
        JourneyReply.html(s.drafts[c.key],'travel-build-')+b('leave','先回街上','通りに戻る','text-button','back');
    }
    if(n===3){
      const letter=c.key.startsWith('letter-');
      return meta+'<h2>'+h(c.clue)+'</h2><p>'+h(letter?['这条口信可以贴进旅行手帐。','届いた便りを旅の手帳に貼りましょう。']:['这段声音可以代表本站。你也可以先听听另一位居民，再决定带走哪一段。','この音をこの駅の記録にできます。ほかの人にも会ってから決められます。'])+'</p><div class="travel-bottom">'+
        b('file',letter?'收下口信':s.pick&&s.pick!==c.key?'换成本次的声音':'把这段声音收入地图',letter?'便りを受け取る':'この音を地図に入れる','btn primary-btn','book')+
        b('leave','再逛逛','もう少し歩く','text-button','compass')+'</div>';
    }
    const [jp,kana,zh]=row;
    const previous=n===2&&s.answers?.[c.key]&&s.answers[c.key].method!=='spoken'?'<div class="travel-own"><small>'+E(t('我的回应','私の返事'))+'</small> <span lang="ja">'+E(s.answers[c.key].answer)+'</span> '+b('my-model','听参考读法','見本を聞く','text-button','volume')+'</div>':'';
    return meta+previous+'<p class="travel-jp" lang="ja">'+sentence(row)+'</p>'+
      (Immersion.level()<2||s.sub?'<p class="course-reading" lang="ja">'+E(kana)+'</p>':'')+
      (s.sub?'<p class="translation" data-original-zh>'+E(zh)+'</p>':Immersion.level()===0?'<p class="translation">'+Immersion.mixed(zh)+'</p>':'')+
      '<div class="travel-bottom">'+b('advance',n===0?'我来回答':'收好线索',n===0?'返事をする':'手掛かりを受け取る','btn primary-btn')+
      b('sound','重听','もう一度','audio-btn','volume')+b('slow','慢速','ゆっくり','text-button')+b('sub','中文 / 读音','訳・読み方','text-button')+b('leave','回街上','通りへ','text-button')+'</div>';
  }
  function nearest(x,spots){return spots.reduce((best,v,i)=>Math.abs(v-x)<Math.abs(spots[best]-x)?i:best,0);}
  function walk(x,approach,index){
    if(page!=='walk')return;
    const id=state.lesson,s=field(id),group=contacts(id),spots=coords(group.length);
    if(s.active)return;
    const el=main.querySelector('.travel-avatar'),land=main.querySelector('.travel-land');if(!el||!land)return;
    const old=s.x;s.x=Math.max(3,Math.min(97,x));const goal=index??nearest(s.x,spots);
    const moving=Math.abs(s.x-old)>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=moving?Math.min(1250,170+Math.abs(s.x-old)*18):0,ticket=++walkTicket;
    clearTimeout(moveTimer);el.style.setProperty('--duration',duration+'ms');el.classList.toggle('faces-left',s.x<old);el.classList.toggle('walking',moving);
    el.style.setProperty('--x',s.x+'%');land.scrollTo({left:land.scrollWidth*s.x/100-land.clientWidth/2,behavior:moving?'smooth':'instant'});save();
    moveTimer=setTimeout(()=>{
      if(page!=='walk'||id!==state.lesson||ticket!==walkTicket||!el.isConnected)return;
      el.classList.remove('walking');
      if(approach&&Math.abs(spots[goal]-s.x)<9){
        const c=group[goal];s.active=c.key;s.turn=s.cursors?.[c.key]??0;s.sub=false;s.cue=false;save();draw();
        if(state.auto&&[0,2].includes(s.turn))personVoice(c,s.turn);
      }
    },duration);
  }
  function visit(i){const group=contacts(state.lesson);if(!Number.isInteger(i)||!group[i])return;walk(coords(group.length)[i],true,i);}
  function leave(s){
    (s.cursors||={})[s.active]=s.turn===3?0:s.turn;
    s.active=null;s.turn=0;s.sub=false;s.cue=false;stopAudio();save();draw();
  }
  function log(){
    const m=map(),entries=Object.entries(m.stations).filter(([,s])=>s.pick);
    const listing=entries.map(([id,s])=>{
      const c=TRAVEL_STOPS[id].find(x=>x.key===s.pick);if(!c)return '';
      return '<article><small>'+E(t('第 '+id+' 站','第'+id+'駅'))+' · '+h(c.name)+'</small><h3>'+h(c.clue)+'</h3>'+b('replay','再听这段录音','録音をもう一度','audio-btn','volume',id)+'</article>';
    }).join('');
    const letters=Object.keys(m.letters).map(k=>'<p>'+icon('book',14)+' '+h(TRAVEL_CONTACTS[k].clue)+'</p>').join('');
    openModal(t('声音手帐','音の手帳'),'<section class="course-plan"><h2>'+h(title)+'</h2><p>'+h(objective)+'</p>'+listing+letters+
      Object.keys(m.endings).map(k=>b('ending',TRAVEL_ENDINGS[k].title[0],TRAVEL_ENDINGS[k].title[1],'btn compact','stamp',k)).join('')+
      (m.stations[48]?.pick||state.storyJourneys?.[48]?.reached===4?b('final','回到试听会','試聴会に戻る','btn primary-btn','flag'):'')+'</section>');
  }
  function winners(){
    const tally={people:0,places:0,craft:0};
    for(const [id,s] of Object.entries(map().stations)){
      const chosen=TRAVEL_STOPS[id]?.find(c=>c.key===s.pick);if(chosen)tally[chosen.route]++;
    }
    const best=Math.max(...Object.values(tally));
    return best?Object.keys(tally).filter(k=>tally[k]===best):[];
  }
  function finish(){
    map();const paths=winners();
    if(paths.length===1){ending(paths[0]);return;}
    const ready=paths.length>0;
    openModal(t('京都试听会','京都の試聴会'),'<section class="course-plan"><h2>'+E(t('京都试听会','京都の試聴会'))+'</h2><p>'+h(ready?
      ['几条路线的录音一样多。美咲把话筒递给你，想请你选一个开场主题。','同じ数だけ音が集まりました。最初に紹介するテーマを選んでください。']:
      ['美咲留了一面空墙给你的地图。先到街上收下一位居民的声音，再来布展。','地図のために壁を空けてあります。まず町で一人の声を採録しましょう。'])+'</p>'+
      (ready?paths.map(k=>b('finalize',routes[k][0],routes[k][1],'btn primary-btn',routeInk[k],k)).join(''):b('open','上街找人','町の人を訪ねる','btn primary-btn','compass'))+'</section>');
  }
  function ending(route){
    const end=TRAVEL_ENDINGS[route];if(!end)return;
    map().endings[route]=true;save();
    openModal(t('旅行结局','旅の結末'),'<section class="travel-ending"><div>'+icon('stamp',24)+'</div><small>'+E(t('京都 · 试听会','京都・試聴会'))+'</small><h2>'+h(end.title)+'</h2><p>'+h(end.body)+'</p><blockquote lang="ja">'+E(end.line[0])+'</blockquote><p class="translation">'+Immersion.mixed(end.line[2])+'</p>'+
      b('ending-audio','听现场的声音','会場の声を聞く','audio-btn','volume',route)+b('log','翻声音手帐','音の手帳を開く','btn compact','book')+'</section>');
    if(state.auto)playText(end.line[0],1,{name:'travel',id:'ending',key:route});
  }
  function handle(op,value){
    if(op==='open'){open();return;}if(op==='log'){log();return;}
    map();const id=state.lesson,s=field(id);
    if(op==='replay'){const pick=map().stations[value]?.pick,c=TRAVEL_STOPS[value]?.find(x=>x.key===pick);if(c)playText(c.lines[2][0],1,clip(value,c,2));return;}
    if(op==='final'){finish();return;}
    if((op==='finalize'&&winners().includes(value))||(op==='ending'&&map().endings[value])){ending(value);return;}
    if(op==='ending-audio'&&map().endings[value]){playText(TRAVEL_ENDINGS[value].line[0],1,{name:'travel',id:'ending',key:value});return;}
    if(page!=='walk')return;
    if(op==='course'){toCourse();return;}
    if(op==='story'){StoryJourney.enter();return;}
    if(op==='review'){TravelRecall.open(id,()=>{closeModal();draw();});return;}
    if(op==='visit'){visit(Number(value));return;}
    if(op==='next'&&s.pick){
      const advance=()=>{closeModal();travelNext();};
      if(!TravelRecall.offer(id,4,advance))advance();
      return;
    }
    const group=contacts(id),c=group.find(x=>x.key===s.active);if(!c)return;
    if(op==='leave'){leave(s);return;}
    if(op==='advance'&&[0,2].includes(s.turn)){
      s.turn++;if(s.turn===3)s.visits[c.key]=true;
      s.sub=false;stopAudio();save();draw();return;
    }
    if(op==='file'&&s.turn===3){
      const file=()=>{
        if(c.key.startsWith('letter-'))map().letters[c.key]=true;
        else s.pick=c.key;
        leave(s);
      };
      if(!TravelRecall.offer(id,5+group.indexOf(c),file,c.lines.flatMap(line=>terms(line).map(e=>e.word))))file();
      return;
    }
    if(op==='sub'||op==='cue'){const key=op==='sub'?'sub':'cue';s[key]=!s[key];save();draw();return;}
    if(op==='word'&&[0,2].includes(s.turn)){
      const e=terms(c.lines[s.turn])[Number(value)];
      if(e)Immersion.gloss(e.word,id,{name:e.bank,id:e.id,key:e.word[1]});
      return;
    }
    if(op==='my-model'&&s.turn===2){personVoice(c,1);return;}
    if(op==='sound'||op==='slow'){personVoice(c,s.turn,op==='slow'?.75:1);return;}
    if(op.startsWith('build-')&&s.turn===1){
      const [jp,kana,zh]=c.lines[1];
      JourneyReply.handle(op.slice(6),value,s.drafts[c.key],{jp,kana,zh,draw:()=>{save();draw();},play:rate=>personVoice(c,1,rate),
        accept:(answer,method)=>{
          (s.answers||={})[c.key]={answer,method};
          if(method==='matched'||method==='confirmed'){
            const used=terms(c.lines[1]);
            for(const e of used){
              if(!Immersion.has(e.word)&&(method==='matched'||answer.includes(e.surface))){
                Immersion.learn(e.word,id,{name:e.bank,id:e.id,key:e.word[1]});
              }
            }
          }
          s.turn=2;s.sub=false;save();draw();
          if(state.auto){
            if(method==='confirmed'||method==='spoken')personVoice(c,2);
            else personVoice(c,1,1,()=>{if(page==='walk'&&s.active===c.key&&s.turn===2)personVoice(c,2);});
          }
        }});
    }
  }
  return {open,render:draw,arrivalHTML,finish,handle};
})();
