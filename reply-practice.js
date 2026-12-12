// An optional conversation in each lesson. The learner's own answer stays separate from the voiced model.
window.ReplyPractice=(()=>{
  const label=(zh,ja)=>Immersion.pair(zh,ja,2);
  const phrase=(zh,ja)=>Immersion.html(zh,ja,2);
  function open(id){
    const item=REPLY_PRACTICE[id];if(!item)return;
    const [prompt,model]=item.lines;
    let revealed=false,translated=false;
    const button=(op,zh,ja,style='btn',glyph='')=>'<button type="button" class="'+style+'" data-reply="'+op+'">'+(glyph?icon(glyph,15):'')+E(label(zh,ja))+'</button>';
    const bank=n=>({name:'talk',id,key:'reply-'+n});
    const play=n=>playText(item.lines[n][1],1,bank(n));
    const drafts=state.replyDrafts||={};
    function render(focus){
      const answer=drafts[id]||'';
      const line=(row)=>'<p class="reply-jp" lang="ja">'+E(row[1])+'</p>'+
        (Immersion.level()<2||translated?'<p class="course-reading" lang="ja">'+E(row[2])+'</p>':'')+
        (translated?'<p class="translation" data-original-zh>'+E(row[3])+'</p>':Immersion.level()===0?'<p class="translation">'+Immersion.mixed(row[3])+'</p>':'');
      openModal(label('换我来接话','自分の言葉で返す'),'<section class="reply-sheet"><h2>'+phrase('换我来接话','自分の言葉で返す')+'</h2>'+
        '<p class="journey-lead">'+phrase(item.goal,item.goalJa)+'</p><div class="reply-exchange">'+
        '<h3>'+E(label('对方','相手'))+'</h3>'+line(prompt)+
        button('listen','再听对方说一次','相手の声を聞く','audio-btn','volume')+
        button('translation',translated?'收起中文':'看中文',translated?'訳を閉じる':'中国語で確認','text-button')+'</div>'+
        '<label class="reply-field"><span>'+E(label('我的回答（可先开口，也可写下来）','私の返事（声に出すか、書いてみましょう）'))+'</span>'+
        '<textarea name="reply" autocomplete="off" lang="ja" rows="2" maxlength="240">'+E(answer)+'</textarea></label>'+
        '<div class="course-actions">'+button('record','录下我的回应','自分の返事を録音','btn','mic')+
        (!revealed?button('model','听一种答法','返事の一例を聞く','btn primary-btn','phones'):'')+'</div>'+
        (revealed?'<div class="reply-exchange reply-example"><h3>'+E(label('一种答法','返事の一例'))+'</h3>'+line(model)+
          button('repeat','重听参考回应','返事をもう一度聞く','audio-btn','volume')+
          button('shadow','跟读这句话','声に出してまねする','text-button','mic')+
          '<p class="course-note">'+phrase(item.note,item.noteJa)+'</p></div>':'')+'</section>');
      const sheet=body.querySelector('.reply-sheet'),field=sheet.querySelector('[name="reply"]');
      field.oninput=()=>{if(field.value)drafts[id]=field.value;else delete drafts[id];save();};
      sheet.onclick=e=>{
        const op=e.target.closest('[data-reply]')?.dataset.reply;
        if(op==='listen')play(0);
        if(op==='repeat')play(1);
        if(op==='translation'){translated=!translated;render('translation');}
        if(op==='model'){revealed=true;render('repeat');play(1);}
        if(op==='shadow')speakTo(model.slice(1),()=>render('shadow'),()=>play(1),()=>render('shadow'));
        if(op==='record')speakTo([field.value.trim(),'',label(item.goal,item.goalJa)],()=>render('record'),null,()=>render('record'));
      };
      if(focus)sheet.querySelector('[data-reply="'+focus+'"]')?.focus({preventScroll:true});
    }
    render();if(state.auto)play(0);
  }
  return {open};
})();
