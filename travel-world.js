// The editor files one lead per station. Visits and drafts remain available when a lead changes.
window.TravelWorld=(()=>{
  const routes={people:['居民的故事','町の人の話'],places:['沿途的风景','旅先の風景'],craft:['手艺人的声音','手仕事の音']};
  const routeInk={people:'book',places:'compass',craft:'pen'};
  const field=id=>state.travelMap.stations[id]||={x:50,visits:{},drafts:{}};
  function map(){
    return state.travelMap||={stations:{},letters:{},endings:{}};
  }
  const t=(zh,ja)=>Immersion.pair(zh,ja,2);
  const h=(pair,ja,tier=2)=>Array.isArray(pair)?Immersion.html(...pair,2):Immersion.html(pair,ja,tier);
  const b=(op,zh,ja,cls='btn',glyph='',value='')=>btn('travel-'+op,E(t(zh,ja)),cls,glyph,'data-value="'+E(value)+'"');
  const mapTitle=['声音地图','町の声地図'];
  const objective=['沿途的问候会自动收入地图。你也可以换成另一位朋友的口信，改变京都试听会的结局。','各地のあいさつは自動で地図に入ります。別の人の伝言に替えると、京都の試聴会の結末も変わります。'];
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
  // The map is now the journey's record, not a second router. One resident
  // welcomes the player, the other sends a message as the story closes.
  function first(id){
    const group=TRAVEL_STOPS[id],person=lessons[id-1].speaker;
    return group.find(c=>c.name.includes(person))||group[({21:0,23:1,48:1})[id]??0];
  }
  function second(id){
    const group=TRAVEL_STOPS[id];
    return group.find(c=>c!==first(id));
  }
  const shortName=(c)=>t(c.name[0],c.name[1]+'さん');
  function title(){
    map();
    const id=state.lesson,s=field(id),c=contacts(id).find(x=>x.key===s.active);
    return c?t(...c.place):lesson().place;
  }
  function arrivalHTML(){return '';}
  let moveTimer,walkTicket=0;
  function open(){map();openPage('walk');}
  function nextStop(){
    if(state.lesson===48){open();finish();return;}
    const id=state.lesson+1,m=map(),s=field(id);
    const n=ShortCourses.current(state,id);
    const c=ShortCourses.choose(state,n);
    if(c.started&&!s.active){LessonCourse.select(n,true);return;}
    m.open=true;open();
  }
  function farewell(){
    map();const id=state.lesson,s=field(id),contact=second(id);
    if(s.departed){nextStop();return;}
    Object.assign(s,{active:contact.key,turn:s.outgoing?s.turn:0,outgoing:true,sub:null});
    save();open();
    if(state.auto)personVoice(contact,s.turn);
  }
  function draw(){
    const id=state.lesson;
    map().open=true;const s=field(id),group=contacts(id);
    const c=group.find(v=>v.key===s.active),target=first(id),sprite=target.sprite??names[target.name[1]]??5;
    document.body.classList.add('immersive','travel-street');
    state.adventure='walk';refreshHeader();
    TripGuide.hud(c?(s.outgoing?t('来自'+c.name[0]+'的口信',shortName(c)+'からの伝言'):lesson().place):lesson().place);
    const backdrop='assets/walk-hub-'+hubId(id)+'.webp';
    const art=c?.art===1?'assets/kyoto-wide.webp':c?.art?'assets/scene-'+c.art+'.webp':backdrop;
    const caption='<span class="travel-name"><b>'+E(t(...target.name))+'</b></span>';
    const person='<button class="travel-person" type="button" data-action="travel-visit" style="--pos:32%" aria-label="'+E(t('走近'+target.name[0],target.name[1]+'さんのところへ'))+'">'+
      caption+'<img alt="" draggable="false" src="assets/walk-folk-'+sprite+'.webp"></button>';
    const avatar='<img class="travel-avatar" alt="'+E(t('旅行者','旅人'))+'" draggable="false" src="assets/walk-traveler.webp" style="--x:69%">';
    const x=window.NPC_SPOTS?.[c?.art]?.[0]||50;
    const stage=c?'<div class="travel-backdrop closeup" style="--anchor:'+x+'%;background-image:url('+art+'),url('+backdrop+')"></div>':
      '<div class="travel-backdrop" style="background-image:url('+backdrop+')"></div><div class="travel-land"><div class="travel-field" style="background-image:url('+backdrop+')">'+person+avatar+'</div></div>';
    const intro='<div class="trip-arrival"><h1>'+h(id===1?'美咲的邀请':SHORT_STORIES[id*2-1].title,id===1?'美咲さんの誘い':STORY_CHAPTERS[id].titleJa,3)+'</h1>'+
      '<p class="trip-lead">'+h(TRIP_OPENINGS[id])+'</p></div>'+
      b('visit','走近'+target.name[0],target.name[1]+'さんのところへ','btn primary-btn');
    main.innerHTML=stage+'<div class="travel-dock"><article class="world-dialog travel-card '+(c?'trip-visit':'trip-start')+'" id="travel-card" tabindex="-1">'+
      (c?conversation(s,c):intro)+'</article></div>';
    worldObserver?.disconnect();
    if(!c){
      const land=main.querySelector('.travel-land'),dock=main.querySelector('.travel-dock');
      const align=()=>{land.style.setProperty('--card',dock.offsetHeight+'px');};
      align();worldObserver=new ResizeObserver(align);worldObserver.observe(dock);
    }
    if(!c&&id===48&&s.departed){
      const route=map().lastEnding,end=TRAVEL_ENDINGS[route];
      TripGuide.hud(t('京都 · 试听会','京都・試聴会'));
      main.innerHTML='<div class="travel-backdrop closeup" style="background-image:url(assets/scene-48.webp),url('+backdrop+')"></div>'+
        '<div class="travel-dock"><article class="world-dialog travel-card trip-last">'+
        '<div class="trip-cue"><b>'+E(t('旅程终点','旅の終わり'))+'</b><small>'+E(t('完成 '+ShortCourses.completed(state)+' 课',ShortCourses.completed(state)+'課を修了'))+'</small></div>'+
        '<h1>'+h(end?.title||['回到京都','京都へ'])+'</h1>'+
        (end?'<p class="trail-jp" lang="ja">'+E(end.line[0])+'</p><p class="translation">'+Immersion.mixed(end.line[2])+'</p>':'')+
        '<div class="course-actions">'+(end?b('ending-audio','再听一次','もう一度','audio-btn','volume',route):'')+
        b('final','回到试听会','試聴会に戻る','btn primary-btn')+'</div></article></div>';
      worldObserver?.disconnect();
    }
    if(c&&s.turn===1&&s.drafts?.[c.key]&&!s.answers?.[c.key])JourneyReply.bind(main,s.drafts[c.key]);
    save();
  }
  function conversation(s,c){
    // Respect an unfinished reply from the free-roaming edition. New visitors
    // first get a voiced model, before their three-word gate and own replies.
    const n=Math.min(2,s.turn||0),row=c.lines[n],mine=n===1;
    const meta='<div class="trip-cue"><b>'+E(mine?t('跟着说一句','まねして言おう'):shortName(c))+'</b><small>'+(n+1)+' / 3</small></div>';
    if(mine&&s.drafts?.[c.key]&&!s.answers?.[c.key]){
      return meta+'<p class="trip-lead">'+Immersion.mixed(row[2])+'</p>'+JourneyReply.html(s.drafts[c.key],'travel-build-');
    }
    const [jp,kana,zh]=row;
    const hint=s.sub??Immersion.level()===0;
    const advance=n===0?['跟着说一句','まねしてみる']:mine?['我说好了','言えました']:
      s.outgoing?(state.lesson===48?['去京都试听会','試聴会へ']:['去下一站','次の駅へ']):
        state.lesson===1?['进店认名牌','店に入る']:['学三个词','三つの言葉を覚える'];
    return meta+'<p class="travel-jp" lang="ja">'+sentence(row)+'</p>'+
      (Immersion.level()<2||hint?'<p class="course-reading" lang="ja">'+E(kana)+'</p>':'')+
      (hint?'<p class="translation" '+(s.sub?'data-original-zh':'')+'>'+(s.sub?E(zh):Immersion.mixed(zh))+'</p>':'')+
      '<div class="course-actions">'+b('sound','重听','もう一度','audio-btn','volume')+b('slow','慢速','ゆっくり','text-button')+
      b('sub',hint?'收起中文':'看中文',hint?'訳を閉じる':'中国語','text-button')+b('advance',...advance,'btn primary-btn')+'</div>';
  }
  function visit(){
    const id=state.lesson,s=field(id),c=first(id),el=main.querySelector('.travel-avatar');
    if(page!=='walk'||!el||el.classList.contains('walking'))return;
    const moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=moving?650:0,ticket=++walkTicket;
    clearTimeout(moveTimer);el.style.setProperty('--duration',duration+'ms');
    el.classList.add('faces-left','walking');
    main.querySelectorAll('[data-action="travel-visit"]').forEach(button=>button.disabled=true);
    moveTimer=setTimeout(()=>{
      if(page!=='walk'||id!==state.lesson||ticket!==walkTicket||!el.isConnected)return;
      if(modal.open){draw();return;}
      Object.assign(s,{active:c.key,turn:Math.min(2,s.cursors?.[c.key]||0),outgoing:false,sub:null});
      draw();if(state.auto)personVoice(c,s.turn);
    },duration);
  }
  function advance(s,c){
    stopAudio();delete s.sub;
    if(s.turn<2){s.turn++;draw();if(state.auto)personVoice(c,s.turn);return;}
    const outbound=!!s.outgoing;
    s.visits[c.key]=true;
    if(s.letter&&TRAVEL_CONTACTS[s.letter])map().letters[s.letter]=true;
    if(c.key.startsWith('letter-'))map().letters[c.key]=true;
    else if(!s.pick)s.pick=c.key;
    if(outbound)s.departed=true;
    Object.assign(s,{turn:0,active:null,outgoing:false});
    save();
    if(outbound){nextStop();return;}
    LessonCourse.select(ShortCourses.current(state),true);
  }
  function log(){
    const m=map(),entries=Object.entries(m.stations).filter(([,s])=>s.pick).reverse();
    const listing=entries.map(([id,s])=>{
      const c=TRAVEL_STOPS[id].find(x=>x.key===s.pick);if(!c)return '';
      const other=TRAVEL_STOPS[id].find(v=>v!==c&&s.visits[v.key]);
      return '<article><small>'+E(t('第 '+id+' 站','第'+id+'駅'))+' · '+h(c.name)+'</small><h3>'+h(c.clue)+'</h3>'+b('replay','听录音','もう一度','audio-btn','volume',id)+
        (other?b('keep','换成'+other.name[0]+'的声音',other.name[1]+'さんの声に替える','text-button','',id):'')+'</article>';
    }).join('');
    const letters=Object.keys(m.letters).filter(k=>TRAVEL_CONTACTS[k]).map(k=>{
      const contact=TRAVEL_CONTACTS[k];
      return '<details class="trip-tools"><summary>'+icon('book',14)+' '+h(contact.clue)+'</summary>'+
        contact.lines.map(([jp,kana,zh],i)=>'<p lang="ja">'+E(jp)+'</p><small>'+E(zh)+'</small> '+b('letter','听这句','聞く','audio-btn','volume',k+'|'+i)).join('')+'</details>';
    }).join('');
    openModal(t('声音手帐','音の手帳'),'<section class="course-plan"><h2>'+h(mapTitle)+'</h2><p>'+h(objective)+'</p>'+(listing||'<p>'+h('和第一位朋友说完话，就会在这里留下一段声音。','最初の人と話すと、ここに声が残ります。')+'</p>')+letters+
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
    map().endings[route]=true;map().lastEnding=route;save();
    if(page==='walk'&&state.lesson===48&&field(48).departed)draw();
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
    if(op==='letter'){
      const [k,i]=String(value).split('|'),contact=TRAVEL_CONTACTS[k];
      if(map().letters[k]&&contact?.lines[i])personVoice(contact,+i);
      return;
    }
    if(op==='keep'){
      const station=map().stations[value];
      const other=station&&TRAVEL_STOPS[value]?.find(v=>v.key!==station.pick&&station.visits[v.key]);
      if(other){
        const top=body.scrollTop;station.pick=other.key;save();log();body.scrollTop=top;
        playText(other.lines[2][0],1,clip(Number(value),other,2));
      }
      return;
    }
    if(page!=='walk')return;
    if(op==='visit'){visit();return;}
    const group=contacts(id),c=group.find(x=>x.key===s.active);if(!c)return;
    if(op==='advance'){advance(s,c);return;}
    if(op==='sub'){s.sub=!(s.sub??Immersion.level()===0);save();draw();return;}
    if(op==='word'){
      const e=terms(c.lines[Math.min(2,s.turn)])[Number(value)];
      if(e)Immersion.gloss(e.word,id,{name:e.bank,id:e.id,key:e.word[1]});
      return;
    }
    if(op==='my-model'&&s.turn===2){personVoice(c,1);return;}
    if(op==='sound'||op==='slow'){personVoice(c,Math.min(2,s.turn),op==='slow'?.75:1);return;}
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
          s.turn=2;s.sub=null;save();draw();
          if(state.auto){
            if(method==='confirmed'||method==='spoken')personVoice(c,2);
            else personVoice(c,1,1,()=>{if(page==='walk'&&s.active===c.key&&s.turn===2)personVoice(c,2);});
          }
        }});
    }
  }
  return {open,render:draw,arrivalHTML,finish,handle,first,second,farewell,title};
})();
